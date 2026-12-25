import { getCardioPaceSeconds, isPositiveCardioValue } from './cardio.js';
import { formatDateInput, inputToDisplayDate, isValidTrainingDate, parseTrainingDate } from './trainingDates.js';

function emptyTotals() {
  return { durationMinutes: 0, distanceKm: null, timedDistanceMinutes: 0, activityCount: 0 };
}

function addActivity(totals, entry) {
  totals.durationMinutes += entry.durationMinutes;
  totals.activityCount += 1;
  if (isPositiveCardioValue(entry.distanceKm)) {
    totals.distanceKm = (totals.distanceKm ?? 0) + entry.distanceKm;
    totals.timedDistanceMinutes += entry.durationMinutes;
  }
}

function toMetrics({ timedDistanceMinutes, ...totals }) {
  return { ...totals, paceSeconds: getCardioPaceSeconds(timedDistanceMinutes, totals.distanceKm) };
}

export function getCardioProgress(entries) {
  const totals = emptyTotals();
  const byDay = new Map();
  for (const entry of entries) {
    if (!isValidTrainingDate(entry.date)) continue;
    const date = formatDateInput(parseTrainingDate(entry.date));
    if (!byDay.has(date)) byDay.set(date, emptyTotals());
    addActivity(byDay.get(date), entry);
    addActivity(totals, entry);
  }

  const days = Array.from(byDay.keys()).sort().map((date) => ({
    date: inputToDisplayDate(date),
    ...toMetrics(byDay.get(date)),
  }));
  return { totals: toMetrics(totals), days };
}
