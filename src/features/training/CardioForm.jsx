import { useState } from 'react';
import { isValidCardio, readCardioValues } from '../../lib/cardio';

const labelClass = 'grid min-w-0 content-start gap-1 text-sm font-bold text-slate-300';
const inputClass = 'min-h-11 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base font-normal text-white focus:border-cyan-400 focus:outline-none';

export default function CardioForm({ activity, onSave, onCancel, disabled, planned = false, submitLabel = 'Añadir cardio' }) {
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const entry = {
      type: 'cardio',
      exercise: fields.get('activity').trim(),
      ...readCardioValues(fields.get('duration'), fields.get('distance')),
    };
    if (!isValidCardio(entry, { planned })) {
      setError('Introduce una actividad y usa valores mayores que cero para la duración y la distancia.');
      return;
    }
    if (onSave(entry) === false) return;
    form.reset();
    setError('');
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-cyan-500/25 bg-slate-950/70 p-3 sm:p-4">
      <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          Actividad
          <input name="activity" required maxLength={150} defaultValue={activity?.exercise} placeholder="Correr, bicicleta, fútbol…" className={inputClass} />
        </label>
        <label className={labelClass}>
          {planned ? 'Duración objetivo (min, opcional)' : 'Duración (min)'}
          <input name="duration" type="number" inputMode="decimal" min="0.01" step="any" required={!planned} defaultValue={activity?.durationMinutes ?? ''} className={inputClass} />
        </label>
        <label className={labelClass}>
          Distancia (km, opcional)
          <input name="distance" type="number" inputMode="decimal" min="0.01" step="any" defaultValue={activity?.distanceKm ?? ''} className={inputClass} />
        </label>
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={disabled} className="min-h-11 rounded-xl bg-cyan-300 px-4 font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-40">{submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} className="min-h-11 rounded-xl bg-slate-800 px-4 font-bold text-slate-200">Cancelar</button>}
      </div>
    </form>
  );
}
