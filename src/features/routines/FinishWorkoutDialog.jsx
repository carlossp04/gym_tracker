import { useEffect, useRef, useState } from 'react';
import { formatWorkoutDuration, formatWorkoutTimeInput, getWorkoutTiming } from '../../lib/workoutTiming';
import { formatCardioMetrics } from '../../lib/cardio';

const timeInputClass = 'mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 text-base text-slate-100 [color-scheme:dark]';

export default function FinishWorkoutDialog({ workout, completedSets, totalSets, saving, saveError, onFinish, onDismiss }) {
  const dialog = useRef(null);
  const [endedAt] = useState(() => new Date().toISOString());
  const initialStart = formatWorkoutTimeInput(workout.startedAt);
  const initialEnd = formatWorkoutTimeInput(endedAt);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const timing = getWorkoutTiming(start && start === initialStart ? workout.startedAt : start, end && end === initialEnd ? endedAt : end);
  const cardio = workout.cardio || [];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!saving && timing && await onFinish(timing)) onDismiss();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="finish-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onDismiss();
      }}
      className="dialog-enter m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-2xl backdrop:bg-black/80 sm:p-6"
    >
      <form className="space-y-4" onSubmit={submit}>
        <h2 id="finish-title" className="text-xl font-black">Resumen de la sesión</h2>
        {totalSets > 0 && <p className="text-slate-300">Se guardarán {completedSets} series completadas de {totalSets}.</p>}
        {totalSets > completedSets && <p className="text-sm text-amber-300">Quedan {totalSets - completedSets} series pendientes. Puedes volver para completarlas o finalizar solo con las marcadas.</p>}
        {workout.exercises.length > 0 && <ul className="max-h-28 space-y-2 overflow-auto text-sm">
          {workout.exercises.map((exercise) => (
            <li key={exercise.id} className="flex justify-between gap-3">
              <span>{exercise.exercise}</span>
              <span className="whitespace-nowrap">{exercise.sets.filter((set) => set.completed).length}/{exercise.sets.length}</span>
            </li>
          ))}
        </ul>}
        {cardio.length > 0 && <div className="space-y-2 text-sm">
          <h3 className="font-bold text-cyan-300">Cardio</h3>
          <ul className="max-h-24 space-y-2 overflow-auto">
            {cardio.map((activity) => <li key={activity.id} className="flex justify-between gap-3"><span>{activity.exercise}</span><span>{activity.completed ? formatCardioMetrics(activity) : 'Pendiente · no se guardará'}</span></li>)}
          </ul>
        </div>}
        <fieldset disabled={saving} className="grid gap-3 rounded-xl border border-slate-800 p-3">
          <label className="min-w-0 text-sm font-bold text-slate-200">
            Hora de inicio
            <input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required className={timeInputClass} />
          </label>
          <label className="min-w-0 text-sm font-bold text-slate-200">
            Hora de finalización
            <input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} required className={timeInputClass} />
          </label>
          {timing
            ? <p className="text-sm text-slate-300">Duración <strong className="ml-1 text-white">{formatWorkoutDuration(timing.durationMs)}</strong></p>
            : <p role="status" className="text-sm text-amber-300">{start && end ? 'La hora de finalización debe ser igual o posterior a la de inicio.' : 'Introduce ambas horas para calcular la duración.'}</p>}
        </fieldset>
        {saveError && <p role="alert" className="text-sm text-red-300">{saveError}</p>}
        <div className="flex gap-3">
          <button autoFocus type="button" disabled={saving} onClick={onDismiss} className="min-h-11 flex-1 rounded-xl bg-slate-800 px-2 py-2 font-bold">Seguir entrenando</button>
          <button type="submit" disabled={saving || !timing} className="min-h-11 flex-1 rounded-xl bg-emerald-500 px-2 py-2 font-bold text-slate-950 disabled:bg-slate-800 disabled:text-slate-400">Guardar y finalizar</button>
        </div>
      </form>
    </dialog>
  );
}
