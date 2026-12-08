import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { inputToDisplayDate, parseTrainingDate } from '../../lib/trainingDates.js';

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 });
const signedPercent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const relativeDate = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' });

function previousDateLabel(date, workoutDate) {
  const previous = parseTrainingDate(date);
  const days = (Date.parse(workoutDate) - Date.UTC(previous.getFullYear(), previous.getMonth(), previous.getDate())) / 86_400_000;
  return days === 0 ? `${date} · mismo día` : `${date} · ${relativeDate.format(-days, 'day')}`;
}

function summaryNote(summary) {
  const { highlight, setsDifference, exercises } = summary;
  const notes = [];
  if (highlight) {
    const { reps, weight, previousWeight } = highlight.weightIncrease;
    notes.push(`${highlight.name}: ${reps} ${reps === 1 ? 'repetición' : 'repeticiones'} con ${number.format(weight)} kg, frente a ${number.format(previousWeight)} kg la última vez.`);
  }
  if (setsDifference) {
    const count = Math.abs(setsDifference);
    notes.push(`En los ejercicios comparables hiciste ${count} ${count === 1 ? 'serie' : 'series'} ${setsDifference > 0 ? 'más' : 'menos'}.`);
  }
  if (!notes.length) {
    return exercises.length ? 'Hiciste el mismo número de series en los ejercicios comparables.' : 'Este registro servirá de referencia para la próxima sesión.';
  }
  return notes.join(' ');
}

export function HistoryWorkoutSummaryDialog({ workout, onDismiss, onOpenProgress }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Resumen del entrenamiento"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl bg-slate-900 text-slate-100 shadow-2xl backdrop:bg-black/80"
    >
      <WorkoutSummary workout={workout} onBack={onDismiss} onOpenProgress={onOpenProgress} historical />
    </dialog>
  );
}

export default function WorkoutSummary({ workout, onOpenDetails, onOpenProgress, onBack, historical = false }) {
  const { sessionName, date, summary } = workout;
  const { completedSets, plannedSets, exerciseCount, totalVolume, previousDate, exercises, volumeChange } = summary;
  const titleId = useId();

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-emerald-500/30 bg-slate-900 p-4 sm:p-6" aria-labelledby={titleId}>
      <header>
        <p className="text-sm font-bold text-emerald-300">{historical ? 'Resumen del entrenamiento' : 'Entrenamiento guardado'}</p>
        <h2 id={titleId} className="mt-1 break-words text-2xl font-black text-white">{sessionName}</h2>
        <p className="mt-1 text-sm text-slate-400">{inputToDisplayDate(date)}</p>
      </header>

      <dl className="grid grid-cols-3 gap-2">
        <SummaryStat label="Series completadas" value={plannedSets ? `${completedSets}/${plannedSets}` : completedSets} />
        <SummaryStat label={exerciseCount === 1 ? 'Ejercicio' : 'Ejercicios'} value={exerciseCount} />
        <SummaryStat label="Volumen total" value={`${number.format(totalVolume)} kg`} />
      </dl>
      {plannedSets > 0 && <p className="text-sm text-slate-300"><strong className="text-white">{percent.format(completedSets / plannedSets)}</strong> del plan completado</p>}

      <div className="space-y-2 rounded-2xl bg-slate-950/70 p-4">
        <h3 className="font-bold text-white">{previousDate ? 'Comparación con la última vez' : 'Primera sesión registrada'}</h3>
        {previousDate && <>
          <p className="text-sm text-slate-400">{previousDateLabel(previousDate, date)}</p>
          {volumeChange !== null
            ? <p className="text-sm text-slate-300"><strong className={volumeChange > 0 ? 'text-emerald-300' : 'text-white'}>{signedPercent.format(volumeChange)}</strong> de volumen en {exercises.length} {exercises.length === 1 ? 'ejercicio comparable' : 'ejercicios comparables'}</p>
            : <p className="text-sm text-slate-300">{exercises.length ? 'Coinciden pocos ejercicios para comparar el volumen general.' : 'Las dos sesiones tienen ejercicios distintos.'}</p>}
        </>}
        <p className="text-sm text-slate-300">{summaryNote(summary)}</p>
        {exercises.length > 0 && (
          <details className="group mt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-emerald-300">
              Ver comparación por ejercicio <ChevronDown size={16} className="shrink-0 motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="divide-y divide-slate-800">
              {exercises.map((exercise) => (
                <li key={exercise.name} className="py-2 text-sm">
                  <p className="break-words font-bold text-white">{exercise.name}</p>
                  <p className="text-slate-400">Volumen de {number.format(exercise.previousVolume)} a {number.format(exercise.currentVolume)} kg · {exercise.previousSets} → {exercise.currentSets} series</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" autoFocus={historical} onClick={onBack} className="min-h-11 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">{historical ? 'Volver al historial' : 'Volver a Hoy'}</button>
        {onOpenDetails && <button type="button" onClick={onOpenDetails} className="min-h-11 rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white">Ver detalle</button>}
        <button type="button" onClick={onOpenProgress} className="min-h-11 rounded-xl px-4 py-2 text-sm text-slate-300">Ver progreso</button>
      </div>
    </section>
  );
}

function SummaryStat({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl bg-slate-800/60 p-2 sm:p-3">
      <dt className="order-2 mt-1 text-xs text-slate-300">{label}</dt>
      <dd className="break-words text-base font-black text-white sm:text-xl">{value}</dd>
    </div>
  );
}
