import { useEffect, useState } from 'react';

const preferenceKey = 'gym-tracker.rest-notifications';
const appUrl = import.meta.env.BASE_URL;

export function getNotificationPermission() {
  return window.Notification?.permission ?? 'unavailable';
}

export async function requestNotificationPermission() {
  if (getNotificationPermission() !== 'default') return getNotificationPermission();
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'unavailable';
  }
}

async function prepareNotificationWorker() {
  if (!navigator.serviceWorker) return null;
  try {
    await navigator.serviceWorker.register(`${appUrl}rest-notifications-sw.js`);
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export default function useRestNotifications(endsAt) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(preferenceKey) === 'true');
  const [notice, setNotice] = useState(null);

  function changeEnabled(next) {
    localStorage.setItem(preferenceKey, String(next));
    setEnabled(next);
    if (!next) setNotice(null);
  }

  useEffect(() => {
    function syncPreference(event) {
      if (event.key === preferenceKey && event.storageArea === localStorage) {
        const next = event.newValue === 'true';
        setEnabled(next);
        if (!next) setNotice(null);
      }
    }

    window.addEventListener('storage', syncPreference);
    return () => window.removeEventListener('storage', syncPreference);
  }, []);

  useEffect(() => {
    if (!enabled || !Number.isFinite(endsAt) || endsAt <= Date.now()) return;

    let cancelled = false;
    let delivered = false;
    let timeout;
    let worker;
    if (getNotificationPermission() === 'granted') worker = prepareNotificationWorker();

    async function finishRest() {
      if (delivered) return;
      window.clearTimeout(timeout);
      const remaining = endsAt - Date.now();
      if (remaining > 0) {
        timeout = window.setTimeout(finishRest, remaining);
        return;
      }
      delivered = true;
      setNotice(endsAt);

      if (getNotificationPermission() !== 'granted') return;
      const registration = await (worker ?? prepareNotificationWorker());
      if (cancelled || getNotificationPermission() !== 'granted') return;

      const title = 'Descanso terminado';
      const options = {
        body: 'Ya puedes empezar la siguiente serie.',
        icon: `${appUrl}icono.png`,
        tag: 'gym-tracker-rest',
      };

      try {
        if (registration) await registration.showNotification(title, options);
        else new window.Notification(title, options);
      } catch {
        // The in-app notice remains available if the system notification fails.
      }
    }

    timeout = window.setTimeout(finishRest, endsAt - Date.now());
    document.addEventListener('visibilitychange', finishRest);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', finishRest);
    };
  }, [enabled, endsAt]);

  return { enabled, changeEnabled, showNotice: enabled && notice !== null && notice === endsAt, dismissNotice: () => setNotice(null) };
}
