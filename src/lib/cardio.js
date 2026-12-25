const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

export function isCardio(entry) {
  return entry.type === 'cardio';
}

export function isPositiveCardioValue(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function readCardioValues(duration, distance) {
  return {
    durationMinutes: duration === '' || duration == null ? null : Number(duration),
    distanceKm: distance === '' || distance == null ? null : Number(distance),
  };
}

export function isValidCardio({ exercise, durationMinutes, distanceKm }, { planned = false } = {}) {
  return typeof exercise === 'string' && Boolean(exercise.trim())
    && (isPositiveCardioValue(durationMinutes) || (planned && durationMinutes == null))
    && (distanceKm == null || isPositiveCardioValue(distanceKm));
}

export function getCardioPaceSeconds(durationMinutes, distanceKm) {
  if (!isPositiveCardioValue(durationMinutes) || !isPositiveCardioValue(distanceKm)) return null;
  const seconds = Math.round(durationMinutes * 60 / distanceKm);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null;
}

export function formatCardioPace(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatCardioMetrics({ durationMinutes, distanceKm }, { pace = false } = {}) {
  const metrics = [];
  if (durationMinutes != null) metrics.push(`${number.format(durationMinutes)} min`);
  if (distanceKm != null) metrics.push(`${number.format(distanceKm)} km`);
  if (pace) {
    const seconds = getCardioPaceSeconds(durationMinutes, distanceKm);
    if (seconds != null) metrics.push(`${formatCardioPace(seconds)} min/km`);
  }
  return metrics.join(' · ');
}
