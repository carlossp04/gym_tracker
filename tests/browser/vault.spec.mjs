import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import { deriveKey, encryptRecord } from '../../src/lib/vaultCrypto.js';

const fixture = await readFile(new URL('../fixtures/vault-v1.json', import.meta.url), 'utf8');
const storageKey = 'gym-tracker.encrypted-vault.v1';

async function unlock(page, password) {
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Entrar a mis entrenamientos' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
}

test('a remembered device shows only the loading screen before opening the vault', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=password]').fill('fixture-password');
  await page.getByRole('checkbox', { name: /Recordar este dispositivo/ }).check();
  await page.getByRole('button', { name: 'Crear y empezar' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();

  await page.addInitScript(() => {
    const decrypt = SubtleCrypto.prototype.decrypt;
    const waitForTest = new Promise((resolve) => { window.resumeRememberedUnlock = resolve; });
    SubtleCrypto.prototype.decrypt = async function (...args) {
      await waitForTest;
      return decrypt.apply(this, args);
    };

    window.loginFormAppeared = false;
    new MutationObserver(() => {
      if (document.querySelector('input[type="email"], input[type="password"]')) window.loginFormAppeared = true;
    }).observe(document, { childList: true, subtree: true });
  });
  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();

  const loading = page.getByRole('status').filter({ hasText: 'Cargando tus entrenamientos…' });
  await expect(loading).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
  await page.evaluate(() => window.resumeRememberedUnlock());
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  await expect(loading).toHaveCount(0);
  expect(await page.evaluate(() => window.loginFormAppeared)).toBe(false);

  await page.getByRole('button', { name: 'Bloquear' }).click();
  await expect(page.getByRole('button', { name: 'Entrar a mis entrenamientos' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Entrar a mis entrenamientos' })).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test('immediate lock retains a set edit and finishing survives reopening', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(([key, record]) => localStorage.setItem(key, record), [storageKey, fixture]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Repetir hoy' }).click();
  const weight = page.getByLabel('Peso serie 1 de Sentadilla');
  await weight.fill('72.5');
  await page.getByRole('button', { name: 'Bloquear' }).click();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await expect(weight).toHaveValue('72.5');
  await page.getByLabel('Marcar serie 1 de Sentadilla').click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar y finalizar' }).click();
  await expect(page.getByText('Entrenamiento guardado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bloquear' }).click();
  await unlock(page, 'fixture-password');
  await expect(page.getByRole('button', { name: 'Continuar entrenamiento' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Repetir hoy' }).click();
  await expect(weight).toHaveValue('72.5');
  await expect(page.getByLabel(/Peso serie/)).toHaveCount(1);
});

test('changing an active exercise loads the latest weight for the training profile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    uiDrafts: { profile: 'Ana' },
    trainingText: [
      '[01/10/25, 12:00] Ana: Press Inclinado\n2 x 10 x 35',
      '[02/10/25, 12:00] Ana: Press Inclinado\n2 x 8 x 40',
      '[03/10/25, 12:00] Luis: Press Inclinado\n2 x 10 x 75',
      '[04/10/25, 12:00] Ana: Press Banca\n2 x 10 x 60',
    ].join('\n'),
  }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Repetir hoy' }).click();

  const nameInput = page.getByRole('textbox', { name: 'Nombre del ejercicio' });
  const editName = (name) => page.getByRole('button', { name: `Editar nombre de ${name}`, exact: true });
  const weight = (number, name) => page.getByLabel(`Peso serie ${number} de ${name}`);
  const lastWeight = page.getByText('Último peso registrado:', { exact: false });
  const suggestions = page.getByRole('list', { name: 'Ejercicios registrados' });

  await expect(weight(1, 'Press Banca')).toHaveValue('60');
  await editName('Press Banca').click();
  await nameInput.fill('préss');
  await expect(suggestions.getByRole('button')).toHaveText(['Press Banca', 'Press Inclinado']);
  await suggestions.getByRole('button', { name: 'Press Inclinado' }).click();
  await expect(lastWeight).toHaveText('Último peso registrado: 40 kg');
  await expect(weight(1, 'Press Inclinado')).toHaveValue('40');
  await expect(weight(2, 'Press Inclinado')).toHaveValue('40');
  await expect(page.getByLabel('Repeticiones serie 1 de Press Inclinado')).toHaveValue('10');

  await page.getByRole('button', { name: 'Bloquear' }).click();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await expect(lastWeight).toHaveText('Último peso registrado: 40 kg');

  await editName('Press Inclinado').click();
  await nameInput.fill('Press Declinado');
  await expect(suggestions).toHaveCount(0);
  await nameInput.press('Enter');
  await expect(lastWeight).toHaveCount(0);
  await expect(weight(1, 'Press Declinado')).toHaveValue('');
  await expect(weight(2, 'Press Declinado')).toHaveValue('');
});

test('collapsing the workout controls hides mobile navigation and keeps the rest timer running', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.clock.install();
  await page.goto('/');
  await page.evaluate(([key, record]) => localStorage.setItem(key, record), [storageKey, fixture]);
  await page.reload();
  await unlock(page, 'fixture-password');

  const settings = page.getByRole('button', { name: 'Ajustes', exact: true });
  const lock = page.getByRole('button', { name: 'Bloquear', exact: true });
  const discard = page.getByRole('button', { name: 'Descartar sesión', exact: true });
  const navigation = page.getByRole('navigation', { name: 'Navegación principal' });
  await settings.click();
  await expect(page.getByRole('group', { name: 'Duración del descanso automático' }).getByRole('button', { name: /^\d{2}:\d{2}$/ })).toHaveText(['00:30', '01:00', '01:30', '02:00', '03:00']);
  await page.getByRole('button', { name: '00:30', exact: true }).click();
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await settings.click();
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  await page.getByRole('button', { name: 'Repetir hoy' }).click();
  await page.getByRole('button', { name: 'Marcar serie 1 de Sentadilla' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^00:\d{2}$/);

  const collapseTop = page.getByRole('button', { name: 'Colapsar barra superior' });
  const expandTop = page.getByRole('button', { name: 'Expandir barra superior' });
  const collapseWorkout = page.getByRole('button', { name: 'Colapsar barra de entrenamiento' });
  const expandWorkout = page.getByRole('button', { name: 'Expandir barra de entrenamiento' });
  const finish = page.getByRole('button', { name: 'Finalizar', exact: true });

  await collapseTop.focus();
  await collapseTop.press('Enter');
  await expect(expandTop).toBeFocused();
  await expect(expandTop).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('banner')).toHaveCSS('position', 'fixed');
  await expect(page.getByRole('main')).toHaveCSS('margin-top', '0px');
  await page.evaluate(() => window.scrollTo(0, 0));
  const workoutCard = await page.locator('main section').first().boundingBox();
  const sessionTitle = await page.getByRole('main').getByRole('heading', { level: 2 }).first().boundingBox();
  const headerButton = await expandTop.boundingBox();
  expect(workoutCard.y).toBe(16);
  expect(sessionTitle.x + sessionTitle.width).toBeLessThanOrEqual(headerButton.x);
  await expect(settings).toBeHidden();
  await expect(lock).toBeHidden();
  await expect(finish).toBeVisible();
  await expect(discard).toBeVisible();
  await expect(navigation).toBeVisible();

  await collapseWorkout.focus();
  await collapseWorkout.press('Enter');
  await expect(expandWorkout).toBeFocused();
  await expect(expandWorkout).toHaveAttribute('aria-expanded', 'false');
  await expect(finish).toBeHidden();
  await expect(discard).toBeHidden();
  await expect(navigation).toBeHidden();
  await expect(page.getByRole('timer')).toBeHidden();
  await expect(expandTop).toBeInViewport();
  await expect(expandWorkout).toBeInViewport();
  const workoutButton = await expandWorkout.boundingBox();
  expect(workoutButton.y + workoutButton.height).toBeGreaterThan(560);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.clock.fastForward(31_000);
  await expect(page.getByRole('status').filter({ hasText: 'Descanso terminado' })).toHaveCount(1);

  await expandTop.click();
  await settings.click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await expect(navigation).toBeVisible();
  await settings.click();
  await expect(expandWorkout).toBeVisible();
  await expect(navigation).toBeHidden();

  await expandWorkout.press('Enter');
  await expect(collapseWorkout).toBeFocused();
  await expect(page.getByText('Descanso terminado', { exact: true })).toBeVisible();
  await expect(finish).toBeEnabled();
  await expect(discard).toBeVisible();
  await expect(navigation).toBeVisible();
  await expect(settings).toBeVisible();
  await expect(lock).toBeVisible();

  await page.setViewportSize({ width: 768, height: 840 });
  await collapseTop.click();
  const desktopNav = await navigation.boundingBox();
  const desktopHeaderButton = await expandTop.boundingBox();
  expect(desktopNav.x + desktopNav.width).toBeLessThanOrEqual(desktopHeaderButton.x);
  await expandTop.click();
  await expect(page.getByRole('banner')).toHaveCSS('position', 'sticky');
});

test('exercise cards collapse independently and highlight when all sets are complete', async ({ page }) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    trainingText: '[04/10/26, 12:00] Ana: Sentadilla\n2 x 8 x 60\nRemo\n2 x 10 x 40',
  }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Repetir hoy' }).click();

  const toggle = page.getByRole('heading', { name: /Sentadilla/ }).getByRole('button');
  const weight = page.getByLabel('Peso serie 1 de Sentadilla');
  const completion = page.getByRole('button', { name: 'Marcar serie 1 de Sentadilla' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('0/4 series completadas (0%)', { exact: true })).toBeVisible();
  await weight.fill('72.5');
  await completion.click();
  await expect(page.getByText('1/4 series completadas (25%)', { exact: true })).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText('1/2 series');
  await expect(weight).toBeHidden();
  await expect(page.getByLabel('Peso serie 1 de Remo')).toBeVisible();

  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(weight).toBeVisible();
  await expect(weight).toHaveValue('72.5');
  await expect(completion).toHaveAttribute('aria-pressed', 'true');

  const card = page.locator('article').filter({ has: toggle });
  const header = card.locator(':scope > div').first();
  const details = card.locator(':scope > div').nth(1);
  const markedRow = weight.locator('..');
  const completedRowColor = 'rgba(16, 185, 129, 0.06)';
  const completedExerciseColor = 'rgba(16, 185, 129, 0.12)';
  const transparent = 'rgba(0, 0, 0, 0)';
  await expect(markedRow).toHaveCSS('background-color', completedRowColor);
  await expect(header).toHaveCSS('background-color', transparent);

  const lastSet = page.getByRole('button', { name: 'Marcar serie 2 de Sentadilla' });
  await lastSet.click();
  await expect(header).toHaveCSS('background-color', completedExerciseColor);
  await expect(details).toHaveCSS('background-color', completedExerciseColor);
  await expect(markedRow).toHaveCSS('background-color', transparent);
  await toggle.click();
  await expect(details).toBeHidden();
  await expect(header).toHaveCSS('background-color', completedExerciseColor);

  await toggle.click();
  await lastSet.click();
  await expect(header).toHaveCSS('background-color', transparent);
  await expect(details).toHaveCSS('background-color', transparent);
  await expect(markedRow).toHaveCSS('background-color', completedRowColor);
});

test('reload confirmation preserves exercise folds and new workouts start expanded', async ({ page }) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    trainingText: '[04/10/26, 12:00] Ana: Sentadilla\n2 x 8 x 60\nRemo\n2 x 10 x 40\nPress\n2 x 10 x 30',
  }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Repetir hoy' }).click();

  const toggle = (name) => page.getByRole('heading', { name }).getByRole('button');
  await toggle(/Sentadilla/).click();
  await toggle(/Remo/).click();
  await toggle(/Press/).click();
  await toggle(/Remo/).click();

  const warning = page.waitForEvent('dialog');
  await page.evaluate(() => { setTimeout(() => location.reload(), 0); });
  const dialog = await warning;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await expect(toggle(/Press/)).toHaveAttribute('aria-expanded', 'false');

  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await expect(toggle(/Sentadilla/)).toBeFocused();
  await expect(toggle(/Sentadilla/)).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle(/Remo/)).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle(/Press/)).toHaveAttribute('aria-expanded', 'false');

  await page.getByRole('button', { name: 'Descartar sesión', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar sesión' }).click();
  await page.getByRole('button', { name: 'Repetir hoy' }).click();
  await expect(toggle(/Sentadilla/)).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle(/Press/)).toHaveAttribute('aria-expanded', 'true');
});

test('undo restores the original set and continuing focuses the first pending row on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    uiDrafts: { restSeconds: 180 },
    trainingText: '[04/10/26, 12:00] Ana: Sentadilla\n3 x 8 x 60\nRemo\n2 x 10 x 40',
  }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Repetir hoy' }).click();

  const squatWeight = (number) => page.getByLabel(`Peso serie ${number} de Sentadilla`);
  const squatReps = page.getByLabel('Repeticiones serie 2 de Sentadilla');
  const markSquat = (number) => page.getByRole('button', { name: `Marcar serie ${number} de Sentadilla` });
  await squatWeight(2).fill('72.5');
  await squatReps.fill('7');
  await markSquat(2).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar serie 2 de Sentadilla' }).click();
  await expect(squatWeight(3)).toHaveCount(0);
  await expect(page.getByRole('timer')).toHaveCount(0);
  await squatWeight(2).fill('65');
  await page.getByRole('button', { name: 'Bloquear' }).click();
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await expect(page.getByRole('group', { name: 'Serie 1 de Sentadilla', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Marcar serie 1 de Remo' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(squatWeight(2)).toHaveValue('72.5');
  await expect(squatReps).toHaveValue('7');
  await expect(markSquat(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(squatWeight(3)).toHaveValue('65');
  await expect(page.getByRole('timer')).toBeVisible();

  await markSquat(1).click();
  await markSquat(3).click();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  const pending = page.getByRole('group', { name: 'Serie 2 de Remo', exact: true });
  await expect(pending).toBeFocused();
  await expect(pending).toBeInViewport({ ratio: 1 });
  expect(await pending.evaluate((row) => {
    const rect = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
  await pending.getByRole('spinbutton').first().fill('9');
  await expect(pending.getByRole('spinbutton').first()).toBeFocused();
  await pending.getByRole('button', { name: /Marcar/ }).click();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await expect(page.getByRole('button', { name: 'Finalizar', exact: true })).toBeEnabled();
  await expect(page.locator('[data-pending-set="true"]')).toHaveCount(0);
});

test('undo expires at the original deadline across navigation and reload', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.evaluate(([key, record]) => localStorage.setItem(key, record), [storageKey, fixture]);
  await page.reload();
  await unlock(page, 'fixture-password');
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Repetir hoy').click();
  const sets = page.getByRole('button', { name: /^Marcar serie/ });
  await expect(sets.first()).toBeVisible();
  const originalCount = await sets.count();
  await button('Eliminar serie 2 de Sentadilla').click();
  await expect(button('Deshacer')).toBeVisible();

  await button('Bloquear').click();
  await page.clock.fastForward(18_000);
  await page.reload();
  await unlock(page, 'fixture-password');
  await button('Continuar entrenamiento').click();
  await expect(button('Deshacer')).toBeVisible();
  await button('Hoy').click();
  await page.clock.fastForward(8_000);
  await button('Continuar entrenamiento').click();
  await expect(button('Deshacer')).toBeVisible();
  await page.clock.fastForward(4_000);
  await expect(button('Deshacer')).toHaveCount(0);
  await expect(sets).toHaveCount(originalCount - 1);

  await button('Bloquear').click();
  await page.reload();
  await unlock(page, 'fixture-password');
  await button('Continuar entrenamiento').click();
  await expect(button('Deshacer')).toHaveCount(0);
});

test('the summary compares with the immediately preceding workout on the same day', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T10:00:00'));
  await page.goto('/');
  await page.evaluate(([key, record]) => localStorage.setItem(key, record), [storageKey, fixture]);
  await page.reload();
  await unlock(page, 'fixture-password');

  const finish = async (weight, adjustTimes) => {
    await page.getByRole('button', { name: 'Repetir hoy' }).click();
    await page.getByLabel('Peso serie 1 de Sentadilla', { exact: true }).fill(String(weight));
    await page.getByRole('button', { name: 'Marcar serie 1 de Sentadilla', exact: true }).click();
    await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
    if (adjustTimes) await adjustTimes();
    await page.getByRole('button', { name: 'Guardar y finalizar' }).click();
    await expect(page.getByText('Entrenamiento guardado', { exact: true })).toBeVisible();
  };

  await finish(60);
  await page.getByRole('button', { name: 'Volver a Hoy' }).click();
  await finish(80);
  await expect(page.getByText('Mejora', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a Hoy' }).click();
  await finish(100, async () => {
    const dialog = page.getByRole('dialog', { name: 'Resumen de la sesión' });
    const start = dialog.getByLabel('Hora de inicio');
    const end = dialog.getByLabel('Hora de finalización');
    await expect(start).toHaveValue('2027-01-15T10:00');
    await expect(end).toHaveValue('2027-01-15T10:00');
    await end.fill('2027-01-15T00:45');
    await expect(dialog.getByRole('button', { name: 'Guardar y finalizar' })).toBeDisabled();
    await start.fill('2027-01-14T23:30');
    await expect(dialog.getByText('1 h 15 min')).toBeVisible();
  });

  await expect(page.getByText('1 h 15 min')).toBeVisible();
  await expect(page.getByText(/\+25.*de volumen en 1 ejercicio comparable/)).toBeVisible();
  await expect(page.getByText(/100 kg, frente a 80 kg la última vez/)).toBeVisible();
  await expect(page.getByText(/mismo día/)).toBeVisible();
  await page.getByText('Ver comparación por ejercicio', { exact: true }).click();
  await expect(page.getByText(/Volumen de \d+ a \d+ kg · 1 → 1 series/)).toBeVisible();
  await page.getByRole('button', { name: 'Volver a Hoy' }).click();
  await finish(100);
  await expect(page.getByText('Mantenimiento', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a Hoy' }).click();
  await finish(70);
  await expect(page.getByText('Peor rendimiento', { exact: true })).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Historial' }).click();
  await page.getByRole('button', { name: /^15\/01\/2027 ·/ }).click();
  await page.getByRole('button', { name: 'Ver resumen 2', exact: true }).click();
  const summary = page.getByRole('dialog', { name: 'Resumen del entrenamiento' });
  await expect(summary.getByText(/80 kg, frente a 60 kg la última vez/)).toBeVisible();
  await expect(summary.getByText('1/1', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(summary).toBeHidden();

  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole('button', { name: 'Ver resumen 3', exact: true }).click();
  await expect(summary.getByText(/100 kg, frente a 80 kg la última vez/)).toBeVisible();
  await expect(summary.getByText('1 h 15 min')).toBeVisible();
  await expect(summary.getByText(/23:30/)).toBeVisible();
  await expect(summary.getByText(/00:45/)).toBeVisible();
  await summary.getByRole('button', { name: 'Volver al historial' }).click();
  await expect(summary).toBeHidden();
});

test('chart details stay below the plot while selecting a different point', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 840 }, hasTouch: true });
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey('fixture-password', salt);
    const record = await encryptRecord(key, salt, {
      trainingText: '[04/10/26, 12:00] Ana: Sentadilla\n2 x 8 x 60\n[03/10/26, 12:00] Ana: Sentadilla\n2 x 8 x 55',
    }, 1);
    await page.goto('/');
    await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
    await page.reload();
    await unlock(page, 'fixture-password');
    await page.getByRole('button', { name: 'Progreso', exact: true }).click();

    const bars = page.getByRole('region', { name: 'Detalle del gráfico' });
    const plots = page.locator('.recharts-wrapper');
    await expect(bars).toContainText('60 kg');
    await plots.first().locator('.recharts-line-dot').first().tap();
    await expect(bars).toContainText('55 kg');
    const progressPlot = await plots.boundingBox();
    expect((await bars.boundingBox()).y).toBeGreaterThanOrEqual(progressPlot.y + progressPlot.height);

    const progressViews = page.getByRole('navigation', { name: 'Vistas de progreso' });
    await page.setViewportSize({ width: 320, height: 640 });
    const buttons = progressViews.getByRole('button');
    await expect(buttons.nth(0)).toHaveAccessibleName('Fuerza');
    await expect(buttons.nth(1)).toHaveAccessibleName('Cardio');
    await expect(buttons.nth(2)).toHaveAccessibleName('Resumen');
    const viewButtons = await buttons.evaluateAll((elements) => elements.map((element) => {
      const { top, width } = element.getBoundingClientRect();
      return { top, width: Math.round(width) };
    }));
    expect(new Set(viewButtons.map(({ top }) => top)).size).toBe(1);
    expect(new Set(viewButtons.map(({ width }) => width)).size).toBe(1);
    await progressViews.getByRole('button', { name: 'Resumen', exact: true }).click();
    await expect(bars).toHaveCount(2);
    for (let index = 0; index < 2; index++) {
      await expect(bars.nth(index)).toContainText('kg');
      const plot = await plots.nth(index).boundingBox();
      expect((await bars.nth(index).boundingBox()).y).toBeGreaterThanOrEqual(plot.y + plot.height);
    }
  } finally {
    await page.close();
  }
});

test('a workout checkbox selects the whole dated session on desktop and mobile', async ({ page }) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    trainingText: '[04/10/26, 12:00] Ana: ### Fuerza ###\nSentadilla\n2 x 8 x 60\nRemo\n2 x 10 x 40\n[03/10/26, 12:00] Ana: ### Fuerza ###\nSentadilla\n2 x 8 x 55',
  }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Historial' }).click();

  const current = page.getByRole('checkbox', { name: 'Seleccionar entrenamiento Fuerza del 04/10/2026 (Ana)' });
  const other = page.getByRole('checkbox', { name: 'Seleccionar entrenamiento Fuerza del 03/10/2026 (Ana)' });
  const sessionTable = page.locator('table');
  const sessionCards = page.getByRole('heading', { name: /^Fuerza/ });
  const dateToggle = (date) => page.getByRole('button', { name: new RegExp(`${date}.*Fuerza|Fuerza.*${date}`) });
  const currentToggle = dateToggle('04/10/26');
  const otherToggle = dateToggle('03/10/26');
  const rowCheckbox = page.getByRole('checkbox', { name: 'Seleccionar Remo', exact: true });
  await expect(sessionTable).toHaveCount(1);
  await expect(sessionCards).toHaveCount(0);
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(otherToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(rowCheckbox).toHaveCount(0);
  await currentToggle.press('Enter');
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(otherToggle).toHaveAttribute('aria-expanded', 'false');
  await rowCheckbox.check();
  await expect(current).toHaveJSProperty('indeterminate', true);
  const search = page.getByRole('searchbox', { name: 'Buscar registros' });
  await search.fill('Sentadilla');
  await page.getByRole('row').filter({ has: current }).getByRole('button', { name: 'Ver resumen', exact: true }).click();
  const summary = page.getByRole('dialog', { name: 'Resumen del entrenamiento' });
  await expect(summary.getByText('4', { exact: true })).toBeVisible();
  await expect(summary.getByText('Comparación con la última vez')).toBeVisible();
  await summary.getByRole('button', { name: 'Volver al historial' }).click();
  await expect(search).toHaveValue('Sentadilla');
  await current.check();
  await expect(other).not.toBeChecked();
  await expect(page.getByText('2 seleccionados · 1 fuera de los filtros')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 840 });
  await expect(sessionTable).toHaveCount(0);
  await expect(sessionCards).toHaveCount(2);
  await expect(current).toBeChecked();
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'true');
  await currentToggle.click();
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'false');
  await current.uncheck();
  await search.clear();
  await expect(rowCheckbox).toHaveCount(0);
  await currentToggle.click();
  await expect(rowCheckbox).toBeVisible();
  await expect(rowCheckbox).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Editar selección' })).toBeHidden();

  await page.setViewportSize({ width: 768, height: 840 });
  await expect(sessionTable).toHaveCount(1);
  await expect(sessionCards).toHaveCount(0);

  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Ver detalle', exact: true }).click();
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(rowCheckbox).toBeVisible();
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(currentToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(otherToggle).toHaveAttribute('aria-expanded', 'false');
});

test('history loads workouts in batches while filtering and selecting the full list', async ({ page }) => {
  const trainingText = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 9, index + 1)).toISOString().slice(0, 10);
    const [year, month, day] = date.split('-');
    const exercise = index === 0 ? 'Remo' : 'Sentadilla';
    return `[${day}/${month}/${year.slice(-2)}, 12:00] Ana: ### Fuerza ###\n${exercise}\n2 x 8 x 60`;
  }).join('\n');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, { trainingText }, 1);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await page.getByRole('button', { name: 'Historial' }).click();

  const workouts = page.getByRole('checkbox', { name: /^Seleccionar entrenamiento Fuerza/ });
  const loadMore = page.getByRole('button', { name: 'Cargar más' });
  const search = page.getByRole('searchbox', { name: 'Buscar registros' });
  await expect(page.getByText('42 sesiones · 84 series')).toBeVisible();
  await expect(workouts).toHaveCount(20);
  await expect(workouts.first()).toHaveAccessibleName('Seleccionar entrenamiento Fuerza del 11/11/2026 (Ana)');
  const oldestExercise = page.getByRole('cell', { name: 'Remo', exact: true });
  await expect(oldestExercise).toHaveCount(0);

  const selectAll = page.getByRole('checkbox', { name: 'Seleccionar todos los resultados filtrados' });
  await selectAll.check();
  await expect(page.getByText('42 seleccionados')).toBeVisible();
  await loadMore.click();
  await expect(workouts).toHaveCount(40);
  await expect(workouts.last()).toBeChecked();
  await selectAll.uncheck();

  await search.fill('Remo');
  await expect(page.getByText('1 sesión · 2 series')).toBeVisible();
  const oldestToggle = page.getByRole('button', { name: '01/10/26 · Ana · Fuerza', exact: true });
  await expect(oldestToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(oldestExercise).toHaveCount(0);
  await oldestToggle.click();
  await expect(oldestExercise).toBeVisible();
  await expect(loadMore).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 840 });
  await search.clear();
  await expect(workouts).toHaveCount(20);
  await loadMore.click();
  await expect(workouts).toHaveCount(40);
  await loadMore.click();
  await expect(workouts).toHaveCount(42);
  await expect(loadMore).toHaveCount(0);
});

test('restore verifies the backup on the existing password screen before committing', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=password]').fill('original-password');
  await page.getByRole('button', { name: 'Crear y empezar' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  const original = await page.evaluate((key) => localStorage.getItem(key), storageKey);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await page.getByLabel('Restaurar copia de seguridad').setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(fixture),
  });
  await page.locator('input[type=password]').fill('wrong-password');
  await page.getByRole('button', { name: 'Entrar a mis entrenamientos' }).click();
  await expect(page.getByText(/No se pudo restaurar la copia/)).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(original);
  await unlock(page, 'fixture-password');
  await expect(page.getByRole('button', { name: 'Repetir hoy' })).toBeVisible();
});

for (const useWebLocks of [true, false]) {
  test(`editing from two tabs reports a conflict (${useWebLocks ? 'Web Locks' : 'IndexedDB fallback'})`, async ({ page, context }) => {
    if (!useWebLocks) {
      await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
    }
    await page.goto('/');
    await page.evaluate(([key, record]) => localStorage.setItem(key, record), [storageKey, fixture]);
    const other = await context.newPage();
    await Promise.all([page.reload(), other.goto('/')]);
    await Promise.all([page, other].map(async (tab, index) => {
      await unlock(tab, 'fixture-password');
      await tab.getByRole('button', { name: 'Crear perfil' }).click();
      await tab.getByLabel('Nombre del perfil').fill(`Perfil ${index}`);
    }));
    await Promise.all([page, other].map((tab) => tab.getByRole('button', { name: 'Guardar perfil' }).click()));
    const conflict = (tab) => tab.getByRole('alert').filter({ hasText: 'Hay dos versiones' });
    await expect.poll(async () => (await conflict(page).count()) + (await conflict(other).count())).toBe(1);
    const records = await page.evaluate((key) => ({
      committed: JSON.parse(localStorage.getItem(key)),
      recovery: JSON.parse(localStorage.getItem(key + '.pending:local:entrenamientos')),
    }), storageKey);
    expect(records.committed.revision).toBe(2);
    expect(records.recovery.baseRevision).toBe(1);
    expect(records.recovery.ciphertext).not.toBe(records.committed.ciphertext);
  });
}

test('unlocking recovers the original workout date while keeping other saved corrections', async ({ page }) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey('fixture-password', salt);
  const record = await encryptRecord(key, salt, {
    trainingText: '[04/10/26, 12:00] Ana: Sentadilla\n3 x 8 x 60',
    entryEdits: { 'ana__04/10/26__sentadilla__0': { date: 'Monday', weight: 72.5 } },
  }, 2);
  await page.goto('/');
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [storageKey, JSON.stringify(record)]);
  await page.reload();
  await unlock(page, 'fixture-password');
  await expect(page.getByText('Último entrenamiento · 04/10/26')).toBeVisible();
  await page.getByRole('button', { name: 'Repetir hoy' }).click();
  await expect(page.getByLabel('Peso serie 1 de Sentadilla')).toHaveValue('72.5');
});
