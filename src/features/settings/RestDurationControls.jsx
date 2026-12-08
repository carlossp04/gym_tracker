import { useState } from 'react';
import { formatRestTime } from '../../lib/restTime';

const restPresets = [30, 60, 90, 120, 180];
const restOptionClasses = 'min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-1 text-xs font-bold text-slate-200 hover:bg-slate-800 aria-pressed:border-emerald-500/40 aria-pressed:bg-emerald-500/15 aria-pressed:text-emerald-200';
const restInputClasses = 'min-h-11 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 text-slate-100';

export default function RestDurationControls({ restSeconds, onRestSecondsChange }) {
  const [isCustomRest, setIsCustomRest] = useState(() => restSeconds > 0 && !restPresets.includes(restSeconds));

  function selectPreset(seconds) {
    setIsCustomRest(false);
    onRestSecondsChange(seconds);
  }

  function saveCustomRest(event) {
    event.preventDefault();
    const { minutes, seconds } = event.currentTarget.elements;
    if (!minutes.checkValidity() || !seconds.checkValidity()) return;
    onRestSecondsChange(minutes.valueAsNumber * 60 + seconds.valueAsNumber);
  }

  return (
    <>
      <div role="group" aria-label="Duración del descanso automático" className="grid grid-cols-3 gap-1.5 px-3 py-2">
        {restPresets.map((seconds) => (
          <button key={seconds} type="button" aria-pressed={!isCustomRest && restSeconds === seconds} onClick={() => selectPreset(seconds)} className={`${restOptionClasses} tabular-nums`}>{formatRestTime(seconds)}</button>
        ))}
        <button type="button" aria-pressed={!isCustomRest && restSeconds === 0} onClick={() => selectPreset(0)} className={restOptionClasses}>Apagar</button>
        <button type="button" aria-expanded={isCustomRest} onClick={() => setIsCustomRest((open) => !open)} className={`col-span-3 ${restOptionClasses}`}>Personalizado</button>
      </div>
      {isCustomRest && (
        <form onSubmit={saveCustomRest} className="grid grid-cols-2 gap-2 px-3 pb-2 text-sm text-slate-300">
          <label className="grid gap-1">
            Minutos
            <input type="number" name="minutes" inputMode="numeric" min="0" max="59" step="1" required defaultValue={Math.floor(restSeconds / 60)} className={restInputClasses} />
          </label>
          <label className="grid gap-1">
            Segundos
            <input type="number" name="seconds" inputMode="numeric" min="0" max="59" step="1" required defaultValue={restSeconds % 60} className={restInputClasses} />
          </label>
          <button type="submit" className="col-span-2 min-h-11 rounded-lg bg-slate-800 px-3 font-bold text-emerald-300">Guardar duración</button>
        </form>
      )}
    </>
  );
}
