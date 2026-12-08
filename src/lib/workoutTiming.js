import { formatDateInput } from './trainingDates.js';

export function getWorkoutTiming(startedAt, endedAt) {
  const start = typeof startedAt === 'string' ? Date.parse(startedAt) : NaN;
  const end = typeof endedAt === 'string' ? Date.parse(endedAt) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;

  return {
    startedAt: new Date(start).toISOString(),
    endedAt: new Date(end).toISOString(),
    durationMs: end - start,
  };
}

export function formatWorkoutTimeInput(timestamp) {
  const date = new Date(timestamp);
  if (!timestamp || Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDateInput(date)}T${hours}:${minutes}`;
}

export function formatWorkoutDuration(durationMs) {
  const totalSeconds = Math.floor(durationMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}
