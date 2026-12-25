import { formatDateInput, isValidTrainingDate, parseTrainingDate } from './trainingDates.js';
import { getLastRoutineSessionEntry } from './workoutFlow.js';
import { isCardio } from './cardio.js';

const volume = (entry) => entry.sets * entry.reps * entry.weight;
const sumVolume = (entries) => entries.reduce((sum, entry) => sum + volume(entry), 0);
const countSets = (entries) => entries.reduce((sum, entry) => sum + entry.sets, 0);

function groupExercises(entries, aliases) {
  const exercises = new Map();
  for (const entry of entries) {
    const name = aliases[entry.exercise] || entry.exercise;
    const key = name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
    if (!exercises.has(key)) exercises.set(key, { name, entries: [] });
    exercises.get(key).entries.push(entry);
  }
  return exercises;
}

function getPreviousEntries(workout, history, routines) {
  // History is newest date first, with entries on each date in insertion order.
  const candidates = history.filter((entry) => entry.user === workout.user &&
    isValidTrainingDate(entry.date) && formatDateInput(parseTrainingDate(entry.date)) <= workout.date);
  const latestFirst = candidates.sort((a, b) => parseTrainingDate(a.date) - parseTrainingDate(b.date)).reverse();
  const previous = workout.routineId && workout.sessionId
    ? getLastRoutineSessionEntry(latestFirst, routines, workout.routineId, { id: workout.sessionId, name: workout.sessionName })
    : latestFirst.find((entry) => !entry.routineId && !entry.sessionId && entry.dayLabel === workout.sessionName);
  if (!previous) return [];

  const previousDate = formatDateInput(parseTrainingDate(previous.date));
  return candidates.filter((entry) => previous.workoutId
    ? entry.workoutId === previous.workoutId
    : !entry.workoutId && formatDateInput(parseTrainingDate(entry.date)) === previousDate &&
      entry.dayLabel === previous.dayLabel && entry.routineId === previous.routineId && entry.sessionId === previous.sessionId);
}

function bestWeightIncrease(current, previous) {
  const previousWeights = new Map();
  for (const entry of previous) {
    previousWeights.set(entry.reps, Math.max(previousWeights.get(entry.reps) ?? 0, entry.weight));
  }
  return current.reduce((best, entry) => {
    const previousWeight = previousWeights.get(entry.reps);
    const increase = entry.weight - (previousWeight ?? entry.weight);
    return increase > (best?.increase ?? 0)
      ? { reps: entry.reps, weight: entry.weight, previousWeight, increase }
      : best;
  }, null);
}

export function buildWorkoutSummary(workout, completedEntries, history, routines, aliases) {
  const strengthEntries = completedEntries.filter((entry) => !isCardio(entry));
  const cardio = completedEntries.filter(isCardio);
  const currentExercises = groupExercises(strengthEntries, aliases);
  // History already contains the canonical exercise names.
  const previousEntries = strengthEntries.length ? getPreviousEntries(workout, history.filter((entry) => !isCardio(entry)), routines) : [];
  const previousExercises = groupExercises(previousEntries, {});
  const exercises = [];
  for (const [key, current] of currentExercises) {
    const previous = previousExercises.get(key);
    if (!previous) continue;
    exercises.push({
      name: current.name,
      currentVolume: sumVolume(current.entries),
      previousVolume: sumVolume(previous.entries),
      currentSets: countSets(current.entries),
      previousSets: countSets(previous.entries),
      weightIncrease: bestWeightIncrease(current.entries, previous.entries),
    });
  }

  const comparablePreviousVolume = exercises.reduce((sum, exercise) => sum + exercise.previousVolume, 0);
  const comparableCurrentVolume = exercises.reduce((sum, exercise) => sum + exercise.currentVolume, 0);
  const enoughOverlap = exercises.length * 2 >= Math.max(currentExercises.size, previousExercises.size);
  const volumeChange = enoughOverlap && comparablePreviousVolume > 0
    ? (comparableCurrentVolume - comparablePreviousVolume) / comparablePreviousVolume
    : null;
  const highlight = exercises.reduce((best, exercise) =>
    (exercise.weightIncrease?.increase ?? 0) > (best?.weightIncrease.increase ?? 0) ? exercise : best, null);
  const currentSetsCompared = exercises.reduce((sum, exercise) => sum + exercise.currentSets, 0);
  const previousSetsCompared = exercises.reduce((sum, exercise) => sum + exercise.previousSets, 0);

  return {
    completedSets: countSets(strengthEntries),
    plannedSets: workout.plannedSets ?? workout.exercises?.reduce((sum, exercise) => sum + exercise.sets.length, 0),
    exerciseCount: currentExercises.size,
    totalVolume: sumVolume(strengthEntries),
    cardio,
    previousDate: previousEntries[0]?.date,
    exercises,
    volumeChange,
    highlight,
    setsDifference: currentSetsCompared - previousSetsCompared,
  };
}

export function buildHistoryWorkoutSummary(entries, history, routines) {
  const first = entries[0];
  const date = formatDateInput(parseTrainingDate(first.date));
  const firstIndex = history.findIndex((entry) => entry.id === first.id);
  const previousHistory = history.filter((entry, index) => {
    if (!isValidTrainingDate(entry.date)) return false;
    const entryDate = formatDateInput(parseTrainingDate(entry.date));
    return entryDate < date || (entryDate === date && index < firstIndex);
  });
  const workout = {
    user: first.user,
    sessionName: first.dayLabel,
    date,
    routineId: first.routineId,
    sessionId: first.sessionId,
    plannedSets: first.plannedSets,
    startedAt: first.startedAt,
    endedAt: first.endedAt,
  };
  return { ...workout, summary: buildWorkoutSummary(workout, entries, previousHistory, routines, {}) };
}
