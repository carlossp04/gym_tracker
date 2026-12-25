import { useMemo, useState } from 'react';
import { Activity, Eye } from 'lucide-react';
import { CartesianGrid, Line, XAxis, YAxis } from 'recharts';
import ChartWithDetails from '../../components/ChartWithDetails';
import { formatCardioMetrics, formatCardioPace, isCardio } from '../../lib/cardio';
import { getCardioProgress } from '../../lib/cardioProgress';

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
const metrics = {
  durationMinutes: { label: 'Duración', unit: 'min', format: (value) => number.format(value) },
  distanceKm: { label: 'Distancia', unit: 'km', format: (value) => number.format(value) },
  paceSeconds: { label: 'Ritmo', unit: 'min/km', format: (value) => formatCardioPace(Math.round(value)) },
};
const selectClass = 'min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-white focus:border-cyan-400 focus:outline-none';

export default function CardioProgressTab({ entries, filters, onFiltersChange, onOpenRecordsWorkout }) {
  const [selectedMetric, setSelectedMetric] = useState('durationMinutes');
  const cardio = useMemo(() => entries.filter(isCardio), [entries]);
  const users = useMemo(() => [...new Set(cardio.map((entry) => entry.user))].sort(), [cardio]);
  const user = users.includes(filters.user) ? filters.user : '';
  const userEntries = useMemo(() => user ? cardio.filter((entry) => entry.user === user) : cardio, [cardio, user]);
  const activities = useMemo(() => [...new Set(userEntries.map((entry) => entry.exercise))].sort(), [userEntries]);
  const activity = activities.includes(filters.activity) ? filters.activity : '';
  const selectedEntries = useMemo(() => activity ? userEntries.filter((entry) => entry.exercise === activity) : userEntries, [activity, userEntries]);
  const { totals, days } = useMemo(() => getCardioProgress(selectedEntries), [selectedEntries]);
  const showPace = Boolean(activity) || activities.length === 1;
  const availableMetrics = ['durationMinutes'];
  if (totals.distanceKm != null) availableMetrics.push('distanceKm');
  if (showPace && totals.paceSeconds != null) availableMetrics.push('paceSeconds');
  const metric = availableMetrics.includes(selectedMetric) ? selectedMetric : 'durationMinutes';
  const metricInfo = metrics[metric];
  const points = days.filter((day) => day[metric] != null);

  return (
    <div className="view-enter space-y-5">
      <header>
        <h2 className="flex items-center gap-2 text-2xl font-black text-white"><Activity className="text-cyan-300" aria-hidden="true" /> Progreso de cardio</h2>
        <p className="mt-1 text-sm text-slate-400">Consulta la evolución de tus actividades registradas.</p>
      </header>

      {cardio.length === 0 ? (
        <p className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-300">Aún no hay actividades de cardio registradas. Añade una desde Hoy o durante un entrenamiento.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-300">
              Perfil
              <select value={user} onChange={(event) => onFiltersChange({ user: event.target.value, activity })} className={selectClass}>
                <option value="">Todos los perfiles</option>
                {users.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-300">
              Actividad
              <select value={activity} onChange={(event) => onFiltersChange({ user, activity: event.target.value })} className={selectClass}>
                <option value="">Todas las actividades</option>
                {activities.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          </div>

          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <CardioStat label="Actividades registradas" value={number.format(totals.activityCount)} />
            <CardioStat label="Tiempo total" value={`${number.format(totals.durationMinutes)} min`} />
            <CardioStat label="Distancia registrada" value={totals.distanceKm == null ? '—' : `${number.format(totals.distanceKm)} km`} />
            <CardioStat label="Ritmo medio" value={showPace && totals.paceSeconds != null ? `${formatCardioPace(totals.paceSeconds)} min/km` : '—'} />
          </dl>

          <section className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-white">Evolución diaria</h3>
              <div role="group" aria-label="Métrica del gráfico" className="flex flex-wrap gap-1 rounded-xl bg-slate-950 p-1">
                {availableMetrics.map((key) => (
                  <button key={key} type="button" aria-pressed={metric === key} onClick={() => setSelectedMetric(key)} className={`min-h-10 rounded-lg px-3 text-sm font-bold ${metric === key ? 'bg-cyan-300 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}>
                    {metrics[key].label}
                  </button>
                ))}
              </div>
            </div>
            {points.length > 0 && (
              <ChartWithDetails
                key={JSON.stringify([user, activity, metric])}
                data={points}
                heightClass="h-64"
                detail={<CardioChartDetail metric={metricInfo} />}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(date) => date.slice(0, 5)} minTickGap={24} stroke="#94a3b8" fontSize={12} />
                <YAxis tickFormatter={metricInfo.format} domain={metric === 'paceSeconds' ? ['dataMin', 'auto'] : [0, 'auto']} stroke="#94a3b8" fontSize={12} width={44} />
                <Line type="linear" dataKey={metric} stroke="#67e8f9" strokeWidth={3} dot={points.length <= 30} isAnimationActive={false} />
              </ChartWithDetails>
            )}
            {points.length === 0 && <p className="text-sm text-slate-400">No hay fechas válidas para graficar.</p>}
            {!showPace && totals.distanceKm != null && <p className="text-sm text-slate-400">Selecciona una actividad para ver su ritmo sin mezclar deportes.</p>}
            {metric !== 'durationMinutes' && <p className="text-sm text-slate-400">Solo se incluyen actividades con distancia registrada.</p>}
          </section>

          <section className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            <h3 className="font-bold text-white">Últimas actividades</h3>
            <ul className="mt-2 divide-y divide-slate-800">
              {selectedEntries.slice(0, 10).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 break-words">
                    <p className="font-bold text-white">{entry.exercise}</p>
                    <p className="text-sm text-slate-400">{entry.date} · {entry.user}</p>
                    <p className="text-sm text-cyan-200">{formatCardioMetrics(entry, { pace: true })}</p>
                  </div>
                  <button type="button" onClick={() => onOpenRecordsWorkout(entry)} aria-label={`Ver sesión de ${entry.exercise} del ${entry.date}`} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-slate-800 px-3 text-sm font-bold text-slate-200 hover:bg-slate-700"><Eye size={16} aria-hidden="true" /> Ver sesión</button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function CardioStat({ label, value }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-3 sm:p-4">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-xl font-black text-cyan-200">{value}</dd>
    </div>
  );
}

function CardioChartDetail({ active, label, payload, metric }) {
  const point = payload?.[0];
  if (!active || point?.value == null) return null;
  return <p className="text-sm text-slate-300">{label} · <strong className="text-cyan-200">{metric.format(point.value)} {metric.unit}</strong></p>;
}
