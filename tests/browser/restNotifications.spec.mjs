import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ channel: 'chromium' });

const fixture = await readFile(new URL('../fixtures/vault-v1.json', import.meta.url), 'utf8');

async function openSettings(page) {
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
}

async function unlock(page) {
  await page.locator('input[type=password]').fill('fixture-password');
  await page.getByRole('button', { name: 'Entrar a mis entrenamientos' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
}

test('rest alerts follow the timer across tabs and respect the browser preference', async ({ context, page }) => {
  await context.grantPermissions(['notifications']);
  await page.clock.install();
  await page.goto('/');
  await page.evaluate((record) => localStorage.setItem('gym-tracker.encrypted-vault.v1', record), fixture);
  await page.reload();
  await unlock(page);
  await openSettings(page);

  const notificationSwitch = page.getByRole('switch', { name: 'Notificación al terminar el descanso' });
  const notificationLabel = page.getByText('Notificación al terminar el descanso', { exact: true });
  const notice = page.getByText('Descanso terminado. Ya puedes empezar la siguiente serie.');
  const readSystemAlerts = () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const alerts = await registration?.getNotifications({ tag: 'gym-tracker-rest' });
    return alerts?.map(({ title }) => title) ?? [];
  });
  await expect(notificationSwitch).not.toBeChecked();
  await notificationLabel.click();
  await expect(notificationSwitch).toBeChecked();
  await page.getByRole('button', { name: '00:30', exact: true }).click();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Repetir hoy' }).click();

  const markSet = page.getByRole('button', { name: 'Marcar serie 1 de Sentadilla', exact: true, pressed: false });
  const unmarkSet = page.getByRole('button', { name: 'Marcar serie 1 de Sentadilla', exact: true, pressed: true });
  await markSet.click();
  await page.getByRole('button', { name: 'Pausar descanso' }).click();
  await page.clock.fastForward(31_000);
  await expect(page.getByText('En pausa')).toBeVisible();
  expect(await readSystemAlerts()).toEqual([]);
  await page.getByRole('button', { name: 'Reanudar descanso' }).click();
  await openSettings(page);
  await page.clock.fastForward(31_000);
  await expect(notice).toBeVisible();
  await expect.poll(readSystemAlerts).toEqual(['Descanso terminado']);
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const alerts = await registration.getNotifications({ tag: 'gym-tracker-rest' });
    alerts.forEach((alert) => alert.close());
  });

  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await unmarkSet.click();
  await markSet.click();
  await page.getByRole('button', { name: 'Saltar descanso' }).click();
  await openSettings(page);
  await page.clock.fastForward(31_000);
  await expect(notice).toBeHidden();
  expect(await readSystemAlerts()).toEqual([]);

  await page.getByRole('button', { name: 'Bloquear' }).click();
  await page.reload();
  await unlock(page);
  await openSettings(page);
  await expect(notificationSwitch).toBeChecked();
  await expect(page.getByRole('button', { name: '00:30', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar entrenamiento' }).click();
  await unmarkSet.click();
  await markSet.click();
  await openSettings(page);
  await notificationLabel.click();
  await expect(notificationSwitch).not.toBeChecked();
  await page.clock.fastForward(31_000);
  await expect(notice).toBeHidden();
  expect(await readSystemAlerts()).toEqual([]);
});
