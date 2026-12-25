import { isValidCardio } from './cardio.js';

export const ROUTINE_IMPORT_SCHEMA = 'gym_tracker_routine_v1';

export function buildRoutineImportPrompt(routineName, sourceText) {
  const cleanName = routineName.trim() || 'Rutina importada';
  const cleanSource = sourceText.trim();

  return `Eres un conversor determinista de rutinas de gimnasio a JSON.

Devuelve EXCLUSIVAMENTE un único objeto JSON válido. No uses Markdown, bloques de código, comentarios ni texto explicativo.

El objeto debe cumplir exactamente este formato:
{
  "schema": "${ROUTINE_IMPORT_SCHEMA}",
  "routine": {
    "name": ${JSON.stringify(cleanName)},
    "sessions": [
      {
        "name": "Nombre de la sesión",
        "exercises": [
          {
            "type": "strength",
            "exercise": "Press banca",
            "targetSets": 3,
            "targetReps": 10,
            "notes": ""
          },
          {
            "type": "cardio",
            "exercise": "Bicicleta",
            "durationMinutes": 25,
            "distanceKm": null,
            "notes": ""
          }
        ]
      }
    ]
  }
}

REGLAS OBLIGATORIAS:
1. Usa exactamente el schema "${ROUTINE_IMPORT_SCHEMA}".
2. Usa exactamente el nombre de rutina ${JSON.stringify(cleanName)}.
3. Conserva el orden original de sesiones y ejercicios.
4. Elimina de los nombres de sesión únicamente decoraciones como emojis, ### y colores; conserva su texto, numeración y letras A/B/C.
5. Conserva el nombre y capitalización de cada ejercicio, quitando solo espacios sobrantes y emojis decorativos.
6. Usa type: "strength" para ejercicios de fuerza o hipertrofia. Solo estos llevan targetSets y targetReps, números enteros positivos. Convierte "4s x 10r" en targetSets: 4 y targetReps: 10.
7. Usa type: "cardio" para correr, bicicleta, elíptica, natación, deportes u otras actividades aeróbicas. No incluyas targetSets, targetReps ni peso para cardio.
8. En cardio, convierte la duración a minutos (durationMinutes) y la distancia a kilómetros (distanceKm). Usa números positivos, con decimales si hace falta, o null si el dato no figura. Por ejemplo, 30 segundos son 0.5 minutos y 800 m son 0.8 km.
9. Guarda calificadores como "por pierna", "por lado", intervalos o intensidad en notes. Si no existen, usa notes: "".
10. No inventes ejercicios, sesiones, pesos, descansos, series, repeticiones, duraciones ni distancias.
11. No incluyas IDs, fechas, pesos ni propiedades adicionales. Si una línea no se puede interpretar con seguridad, conserva la indicación en notes sin inventar valores.
12. Comprueba que el resultado es JSON válido sin comas finales. Los ejercicios y valores mostrados arriba son solo ejemplos.

TEXTO ORIGINAL DE LA RUTINA:
--- INICIO ---
${cleanSource}
--- FIN ---`;
}

export function parseRoutineImportJson(input) {
  const cleanInput = stripMarkdownFence(String(input || '').trim());
  if (!cleanInput) throw new Error('Pega el JSON generado por la IA.');

  let parsed;
  try {
    parsed = JSON.parse(cleanInput);
  } catch {
    throw new Error('La respuesta no es un JSON válido. Pide a la IA que responda sin Markdown ni explicaciones.');
  }

  if (!isPlainObject(parsed) || parsed.schema !== ROUTINE_IMPORT_SCHEMA || !isPlainObject(parsed.routine)) {
    throw new Error(`El JSON debe usar el schema "${ROUTINE_IMPORT_SCHEMA}".`);
  }
  validateExactKeys(parsed, ['schema', 'routine'], 'objeto principal');
  validateExactKeys(parsed.routine, ['name', 'sessions'], 'rutina');

  const routineName = validateText(parsed.routine.name, 'nombre de la rutina', 100);
  const sessionsInput = parsed.routine.sessions;
  if (!Array.isArray(sessionsInput) || sessionsInput.length === 0 || sessionsInput.length > 30) {
    throw new Error('La rutina debe contener entre 1 y 30 sesiones.');
  }

  let exerciseCount = 0;
  const sessions = sessionsInput.map((session, sessionIndex) => {
    if (!isPlainObject(session)) throw new Error(`La sesión ${sessionIndex + 1} no es válida.`);
    validateExactKeys(session, ['name', 'exercises'], `sesión ${sessionIndex + 1}`);
    const name = validateText(session.name, `nombre de la sesión ${sessionIndex + 1}`, 100);
    if (!Array.isArray(session.exercises) || session.exercises.length === 0 || session.exercises.length > 100) {
      throw new Error(`La sesión "${name}" debe tener entre 1 y 100 ejercicios.`);
    }

    const exercises = session.exercises.map((item, exerciseIndex) => {
      if (!isPlainObject(item)) throw new Error(`El ejercicio ${exerciseIndex + 1} de "${name}" no es válido.`);
      const exercise = validateText(item.exercise, `ejercicio ${exerciseIndex + 1} de "${name}"`, 150);
      const notes = item.notes == null ? '' : validateOptionalText(item.notes, `notas de "${exercise}"`, 250);
      exerciseCount += 1;
      if (item.type === 'cardio') {
        validateExactKeys(item, ['type', 'exercise', 'durationMinutes', 'distanceKm', 'notes'], `actividad "${exercise}"`);
        const activity = {
          type: 'cardio',
          exercise,
          durationMinutes: item.durationMinutes ?? null,
          distanceKm: item.distanceKm ?? null,
          notes,
        };
        if (!isValidCardio(activity, { planned: true })) {
          throw new Error(`La duración y la distancia de "${exercise}" deben ser números positivos o null.`);
        }
        return activity;
      }
      if (Object.hasOwn(item, 'type') && item.type !== 'strength') throw new Error(`El tipo de "${exercise}" debe ser "strength" o "cardio".`);
      validateExactKeys(item, ['type', 'exercise', 'targetSets', 'targetReps', 'notes'], `ejercicio ${exerciseIndex + 1} de "${name}"`);
      const targetSets = validatePositiveInteger(item.targetSets, `series de "${exercise}"`);
      const targetReps = validatePositiveInteger(item.targetReps, `repeticiones de "${exercise}"`);
      return { exercise, targetSets, targetReps, notes };
    });

    return { name, exercises };
  });

  if (exerciseCount > 500) throw new Error('La rutina supera el máximo de 500 ejercicios.');
  return { name: routineName, sessions };
}

/** @returns {import('./vaultTypes.js').Routine} */
export function materializeImportedRoutine(validatedRoutine) {
  return {
    id: crypto.randomUUID(),
    name: validatedRoutine.name,
    sessions: validatedRoutine.sessions.map((session) => ({
      id: crypto.randomUUID(),
      name: session.name,
      exercises: session.exercises.map((exercise) => ({
        id: crypto.randomUUID(),
        ...exercise,
      })),
    })),
  };
}

function stripMarkdownFence(value) {
  return value
    .replace(/^```(?:json|jsonl)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function validateText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Falta ${label}.`);
  const clean = value.trim();
  if (clean.length > maxLength) throw new Error(`${label} supera ${maxLength} caracteres.`);
  return clean;
}

function validateOptionalText(value, label, maxLength) {
  if (typeof value !== 'string') throw new Error(`${label} debe ser texto.`);
  const clean = value.trim();
  if (clean.length > maxLength) throw new Error(`${label} supera ${maxLength} caracteres.`);
  return clean;
}

function validatePositiveInteger(value, label) {
  const numericValue = Number(value);
  if (!Number.isInteger(numericValue) || numericValue <= 0 || numericValue > 1000) {
    throw new Error(`${label} debe ser un entero entre 1 y 1000.`);
  }
  return numericValue;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateExactKeys(value, allowedKeys, label) {
  const unexpectedKeys = Object.keys(value).filter((key) => !allowedKeys.includes(key));
  if (unexpectedKeys.length > 0) {
    throw new Error(`${label} contiene propiedades no permitidas: ${unexpectedKeys.join(', ')}.`);
  }
}
