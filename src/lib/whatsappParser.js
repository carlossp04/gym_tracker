import { getWorkoutTiming } from './workoutTiming.js';
import { isValidCardio } from './cardio.js';

const systemPhrases = [
  'mensajes y las llamadas están cifrados',
  'creó el grupo',
  'te añadió',
  'añadió a',
  'cambió la imagen',
  'eliminó este mensaje',
  'fijó un mensaje',
  'código de seguridad',
  'salió del grupo',
  'Los mensajes y las llamadas',
  'cambió el ícono',
  'Cambiaste el ícono',
];

const ignoredContentPhrases = [
  'omitido',
  'imagen de este grupo',
  'eliminó este mensaje',
  'cifrados de extremo',
  '<Multimedia omitido>',
];

const manualExercisePrefix = 'GYM_TRACKER_EXERCISE:';
export const workoutSessionPrefix = 'GYM_TRACKER_SESSION:';
export const cardioEntryPrefix = 'GYM_TRACKER_CARDIO:';

export function normalizeChatText(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

/** @returns {Record<string, import('./vaultTypes.js').HistoryEntry[]>} */
export function parseWhatsAppChat(text) {
  const lines = text.split('\n');
  const users = {};
  const strengthCounts = new Map();
  const cardioCounts = new Map();
  let currentDate = null;
  let currentUser = null;
  let currentDayLabel = null;
  let lastExerciseName = null;
  let sessionLink = null;

  const headerRegex = /^\[?(\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?),?\s*(\d{1,2}:\d{2}(?::\d{2})?)?.*?[\]-]\s*(.*?):/;
  const dayRegex = /^###\s*(.+?)\s*###$/;
  const setRegex = /(\d+)\s*s?\s*x\s*(\d+)\s*r?\s*x\s*([\d.,]+)/i;

  lines.forEach((rawLine) => {
    let line = rawLine.trim();
    if (!line) return;

    const headerMatch = line.match(headerRegex);
    if (headerMatch) {
      const nextDate = normalizeChatDate(headerMatch[1]);
      const rawUser = headerMatch[3]
        ? headerMatch[3].trim().replace(/[\u200E\u200F]/g, '')
        : null;
      const content = line.substring(headerMatch[0].length).trim();
      const isSystemMessage = !content.startsWith(cardioEntryPrefix) && systemPhrases.some((phrase) => content.includes(phrase));

      if (rawUser && !isSystemMessage) {
        if (!users[rawUser]) users[rawUser] = [];
        if (currentUser !== rawUser || currentDate !== nextDate) {
          currentDayLabel = null;
          sessionLink = null;
          lastExerciseName = null;
        }
        currentUser = rawUser;
        currentDate = nextDate;
      } else {
        currentUser = null;
      }

      if (content) line = content;
      else return;
    }

    if (!currentUser || !currentDate) return;

    const dayMatch = line.match(dayRegex);
    if (dayMatch) {
      currentDayLabel = dayMatch[1];
      sessionLink = null;
      lastExerciseName = null;
      return;
    }

    if (line.startsWith(workoutSessionPrefix)) {
      sessionLink = null;
      try {
        const link = JSON.parse(line.slice(workoutSessionPrefix.length));
        sessionLink = {};
        if (typeof link?.routineId === 'string' && link.routineId && typeof link.sessionId === 'string' && link.sessionId) {
          sessionLink.routineId = link.routineId;
          sessionLink.sessionId = link.sessionId;
        }
        if (typeof link?.workoutId === 'string' && link.workoutId) sessionLink.workoutId = link.workoutId;
        if (Number.isSafeInteger(link?.plannedSets) && link.plannedSets > 0) sessionLink.plannedSets = link.plannedSets;
        const timing = getWorkoutTiming(link?.startedAt, link?.endedAt);
        if (timing) {
          sessionLink.startedAt = timing.startedAt;
          sessionLink.endedAt = timing.endedAt;
        }
      } catch { /* Ignore malformed session metadata. */ }
      return;
    }

    if (line.startsWith(manualExercisePrefix)) {
      lastExerciseName = line.slice(manualExercisePrefix.length).trim();
      return;
    }

    if (line.startsWith(cardioEntryPrefix)) {
      lastExerciseName = null;
      try {
        const cardio = JSON.parse(line.slice(cardioEntryPrefix.length));
        if (!cardio || !isValidCardio(cardio)) return;
        const exercise = cardio.exercise.trim();
        const index = cardioCounts.get(currentUser) ?? 0;
        cardioCounts.set(currentUser, index + 1);
        users[currentUser].push({
          id: `cardio:${buildEntryId(currentUser, currentDate, exercise, index)}`,
          date: currentDate,
          ...sessionLink,
          dayLabel: currentDayLabel || 'Entrenamiento',
          type: 'cardio',
          exercise,
          durationMinutes: cardio.durationMinutes,
          distanceKm: cardio.distanceKm ?? null,
        });
      } catch { /* Ignore malformed cardio records. */ }
      return;
    }

    const setMatch = line.match(setRegex);
    if (setMatch) {
      const sets = parseInt(setMatch[1], 10);
      const reps = parseInt(setMatch[2], 10);
      const weight = parseFloat(setMatch[3].replace(',', '.'));

      if (!Number.isNaN(weight) && lastExerciseName) {
        const entryIndex = strengthCounts.get(currentUser) ?? 0;
        strengthCounts.set(currentUser, entryIndex + 1);
        const exerciseName = lastExerciseName;
        users[currentUser].push({
          id: buildEntryId(currentUser, currentDate, exerciseName, entryIndex),
          date: currentDate,
          ...sessionLink,
          dayLabel: currentDayLabel || 'Entrenamiento',
          exercise: exerciseName,
          sets,
          reps,
          weight,
          volumen: sets * reps * weight,
        });
      }
      return;
    }

    const isSystemMessage = ignoredContentPhrases.some((phrase) => line.includes(phrase));
    const isUrl = line.includes('http');
    const isShortGarbage = line.length < 3;

    if (!isShortGarbage && !line.includes('###') && !isUrl && !line.match(/^\d/) && !isSystemMessage) {
      lastExerciseName = line.replace(/🟢|🔴|🔵|🟠|\u200E|\u200F/g, '').trim();
    }
  });

  return users;
}

function normalizeChatDate(date) {
  const parts = date.split(/[/.-]/);
  if (parts.length === 3) return date;
  return `${date}/${String(new Date().getFullYear()).slice(-2)}`;
}

function buildEntryId(user, date, exercise, entryIndex) {
  return `${user}__${date}__${exercise}__${entryIndex}`
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9/_\-.]+/g, '');
}

export function validateParsedData(parsedData) {
  const detectedUsers = Object.keys(parsedData);
  const hasData = detectedUsers.some((user) => parsedData[user].length > 0);

  return {
    isValid: detectedUsers.length > 0 && hasData,
    detectedUsers,
  };
}
