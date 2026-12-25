import { Activity, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatCardioMetrics } from '../../lib/cardio';
import CardioForm from '../training/CardioForm';

export default function ActiveCardioSection({ activities, onChange, confirmDeletion }) {
  const [editorId, setEditorId] = useState(null);

  function saveActivity(values, activity) {
    const next = { ...activity, ...values, id: activity?.id ?? crypto.randomUUID(), completed: true };
    if (!onChange(activity ? activities.map((item) => item.id === activity.id ? next : item) : [...activities, next])) return false;
    setEditorId(null);
    return true;
  }

  async function removeActivity(activity) {
    if (!await confirmDeletion({
      title: `¿Quitar «${activity.exercise}»?`,
      description: 'Se quitará esta actividad de la sesión en curso.',
      confirmLabel: 'Quitar actividad',
    })) return;
    if (onChange(activities.filter((item) => item.id !== activity.id)) && editorId === activity.id) setEditorId(null);
  }

  return (
    <section className="space-y-3 border-t border-slate-800 px-3 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-black text-cyan-300"><Activity size={19} aria-hidden="true" /> Cardio</h3>
        {editorId === null && <button type="button" onClick={() => setEditorId('new')} className="flex min-h-11 items-center gap-2 rounded-xl bg-cyan-500/15 px-3 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25"><Plus size={16} /> Añadir cardio</button>}
      </div>
      {activities.map((activity) => (
        <div key={activity.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words font-bold text-white">{activity.exercise}</p>
              <p className="text-sm text-slate-300">{activity.completed ? formatCardioMetrics(activity, { pace: true }) : `Pendiente · ${formatCardioMetrics(activity) || 'sin objetivo de tiempo o distancia'}`}</p>
              {activity.notes && <p className="text-xs text-amber-300">{activity.notes}</p>}
            </div>
            <div className="flex items-center gap-1">
              {editorId === null && <button type="button" onClick={() => setEditorId(activity.id)} aria-label={`${activity.completed ? 'Editar' : 'Registrar'} ${activity.exercise}`} className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm font-bold text-cyan-200">{activity.completed ? 'Editar' : 'Registrar'}</button>}
              <button type="button" aria-label={`Quitar ${activity.exercise}`} onClick={() => removeActivity(activity)} className="grid size-11 place-items-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-300"><Trash2 size={16} /></button>
            </div>
          </div>
          {editorId === activity.id && <CardioForm activity={activity} onSave={(values) => saveActivity(values, activity)} onCancel={() => setEditorId(null)} submitLabel={activity.completed ? 'Guardar actividad' : 'Registrar actividad'} />}
        </div>
      ))}
      {editorId === 'new' && <CardioForm onSave={(values) => saveActivity(values)} onCancel={() => setEditorId(null)} submitLabel="Registrar actividad" />}
    </section>
  );
}
