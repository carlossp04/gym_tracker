import { expect, test } from '@playwright/test';
import { deriveKey, encryptRecord } from '../../src/lib/vaultCrypto.js';

async function createTrainingProfile(page) {
  await page.goto('/');
  await page.locator('input[type=password]').fill('cardio-test-password');
  await page.getByRole('button', { name: 'Crear y empezar' }).click();
  await page.getByRole('button', { name: 'Crear perfil' }).click();
  await page.getByLabel('Nombre del perfil').fill('Ana');
  await page.getByRole('button', { name: 'Guardar perfil' }).click();
}

test('cardio-only sessions survive reopening and can be corrected from mobile history', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await createTrainingProfile(page);
  await page.getByRole('button', { name: 'Empezar cardio' }).click();
  const finish = page.getByRole('button', { name: 'Finalizar', exact: true });
  await expect(finish).toBeDisabled();
  await page.getByRole('button', { name: 'Añadir cardio', exact: true }).click();
  await page.getByLabel('Actividad', { exact: true }).fill('Correr');
  await page.getByLabel('Duración (min)', { exact: true }).fill('25');
  await page.getByLabel('Distancia (km, opcional)').fill('5');
  await page.getByRole('button', { name: 'Registrar actividad' }).click();
  await expect(page.getByText('25 min · 5 km · 5:00 min/km')).toBeVisible();
  await finish.click();
  await page.getByRole('button', { name: 'Guardar y finalizar' }).click();
  await expect(page.getByText('Entrenamiento guardado', { exact: true })).toBeVisible();
  await expect(page.getByText('Volumen total', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver progreso de cardio' }).click();
  await expect(page.getByRole('heading', { name: 'Progreso de cardio' })).toBeVisible();
  await expect(page.getByLabel('Perfil')).toHaveValue('Ana');
  await expect(page.getByLabel('Actividad')).toHaveValue('Correr');

  await page.getByRole('button', { name: 'Bloquear' }).click();
  await page.reload();
  await page.locator('input[type=password]').fill('cardio-test-password');
  await page.getByRole('button', { name: 'Entrar a mis entrenamientos' }).click();
  await page.getByRole('button', { name: 'Historial' }).click();
  const session = page.getByRole('heading', { name: /^Cardio.*Ana/ }).getByRole('button');
  await expect(session).toHaveAttribute('aria-expanded', 'false');
  await session.click();
  await expect(page.getByText('25 min · 5 km · 5:00 min/km')).toBeVisible();
  await page.getByRole('button', { name: 'Editar cardio: Correr' }).click();
  await page.getByLabel('Duración (min)', { exact: true }).fill('26');
  await page.getByLabel('Distancia (km, opcional)').clear();
  await page.getByRole('button', { name: 'Guardar corrección' }).click();
  await expect(page.getByText('26 min', { exact: true })).toBeVisible();
  await expect(page.getByText(/min\/km/)).toHaveCount(0);
});

test('the AI routine importer starts a mixed session and saves only registered activities', async ({ page }) => {
  await createTrainingProfile(page);
  await page.getByRole('button', { name: 'Rutinas', exact: true }).click();
  await page.getByRole('button', { name: 'Importar con IA' }).click();
  await page.getByLabel('Texto original de la rutina').fill('Remo 1×10, bicicleta 25 min y fútbol sin objetivo.');
  await page.getByRole('button', { name: 'Continuar →' }).click();
  await page.getByText('Ver directrices completas').click();
  await expect(page.locator('textarea[readonly]')).toHaveValue(/"type": "cardio"/);
  await page.getByRole('button', { name: 'Ya tengo la respuesta →' }).click();
  await page.getByLabel('JSON de la rutina').fill(JSON.stringify({
    schema: 'gym_tracker_routine_v1',
    routine: {
      name: 'Mi rutina',
      sessions: [{ name: 'Mixta', exercises: [
        { exercise: 'Remo', targetSets: 1, targetReps: 10 },
        { type: 'cardio', exercise: 'Bicicleta', durationMinutes: 25, distanceKm: null },
        { type: 'cardio', exercise: 'Fútbol', durationMinutes: null, distanceKm: null },
      ] }],
    },
  }));
  await page.getByRole('button', { name: 'Revisar respuesta →' }).click();
  await expect(page.getByRole('dialog').getByText(/Cardio · Bicicleta: 25 min/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar rutina', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar sesión' }).click();
  await page.getByLabel('Peso serie 1 de Remo').fill('20');
  await page.getByRole('button', { name: 'Marcar serie 1 de Remo' }).click();
  await page.getByRole('button', { name: 'Registrar Bicicleta' }).click();
  await expect(page.getByLabel('Duración (min)', { exact: true })).toHaveValue('25');
  await page.getByRole('button', { name: 'Registrar actividad' }).click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByText('Pendiente · no se guardará')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar y finalizar' }).click();
  await expect(page.getByText('Entrenamiento guardado', { exact: true })).toBeVisible();
  await expect(page.getByText('200 kg', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Remo', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar cardio: Bicicleta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar cardio: Fútbol' })).toHaveCount(0);
});

test('the manual form can save cardio without distance', async ({ page }) => {
  await createTrainingProfile(page);
  await page.getByRole('button', { name: 'Sesión libre', exact: true }).click();
  await page.getByLabel('Tipo de ejercicio').selectOption('cardio');
  await page.getByLabel('Actividad', { exact: true }).fill('Elíptica');
  await page.getByLabel('Duración (min)', { exact: true }).fill('12.5');
  await page.getByRole('button', { name: 'Añadir cardio', exact: true }).click();
  await expect(page.getByText('Cardio · 12,5 min', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar entrenamiento', exact: true }).click();
  await expect(page.getByText('Entrenamiento guardado', { exact: true })).toBeVisible();
  await expect(page.getByText('12,5 min', { exact: true })).toBeVisible();
});

test('cardio progress filters recorded activities and charts pace only from measured distances', async ({ page }) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('cardio-test-password', salt);
  const record = await encryptRecord(key, salt, {
    trainingText: [
      '[01/10/26, 12:00] Ana: GYM_TRACKER_CARDIO: {"exercise":"Correr","durationMinutes":25,"distanceKm":5}',
      '[01/10/2026, 18:00] Ana: GYM_TRACKER_CARDIO: {"exercise":"Correr","durationMinutes":10}',
      '[02/10/26, 12:00] Ana: GYM_TRACKER_CARDIO: {"exercise":"Correr","durationMinutes":40,"distanceKm":10}',
      '[03/10/26, 12:00] Ana: GYM_TRACKER_CARDIO: {"exercise":"Fútbol","durationMinutes":30}',
      '[03/10/26, 12:00] Luis: GYM_TRACKER_CARDIO: {"exercise":"Correr","durationMinutes":20,"distanceKm":4}',
    ].join('\n'),
  }, 1);
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gym-tracker.encrypted-vault.v1', JSON.stringify(value)), record);
  await page.reload();
  await page.locator('input[type=password]').fill('cardio-test-password');
  await page.getByRole('button', { name: 'Entrar a mis entrenamientos' }).click();
  await page.getByRole('button', { name: 'Progreso', exact: true }).click();
  await page.getByRole('button', { name: 'Cardio', exact: true }).click();

  const stat = (name) => page.getByText(name, { exact: true }).locator('..').locator('dd');
  const metricSwitch = page.getByRole('group', { name: 'Métrica del gráfico' });
  const chartDetail = page.getByRole('region', { name: 'Detalle del gráfico' });
  await expect(stat('Tiempo total')).toHaveText('125 min');
  await expect(stat('Distancia registrada')).toHaveText('19 km');
  await expect(metricSwitch.getByRole('button', { name: 'Ritmo' })).toHaveCount(0);

  await page.getByLabel('Perfil').selectOption('Ana');
  await page.getByLabel('Actividad').selectOption('Correr');
  await expect(stat('Actividades registradas')).toHaveText('3');
  await expect(stat('Tiempo total')).toHaveText('75 min');
  await expect(stat('Ritmo medio')).toHaveText('4:20 min/km');
  await metricSwitch.getByRole('button', { name: 'Ritmo' }).click();
  await expect(chartDetail).toContainText('02/10/2026 · 4:00 min/km');
  await metricSwitch.getByRole('button', { name: 'Distancia' }).click();
  await expect(chartDetail).toContainText('02/10/2026 · 10 km');

  await page.getByLabel('Actividad').selectOption('Fútbol');
  await expect(stat('Distancia registrada')).toHaveText('—');
  await expect(metricSwitch.getByRole('button', { name: 'Distancia' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Ver sesión de Fútbol/ }).click();
  await expect(page.getByRole('button', { name: 'Editar cardio: Fútbol' })).toBeVisible();
  await page.getByRole('button', { name: /Volver a Progreso/ }).click();
  await expect(page.getByLabel('Actividad')).toHaveValue('Fútbol');
});
