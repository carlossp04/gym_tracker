import { Activity, BarChart3, Dumbbell, Layers, TrendingUp } from 'lucide-react';
import { CartesianGrid, Legend, Line, XAxis, YAxis } from 'recharts';
import ChartWithDetails from '../../components/ChartWithDetails';

export default function GeneralComparisonTab({
  generalComparisonData,
  weeklyVolumeData,
  generalUserSummaries,
  availableUsers,
  userColors,
}) {
  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 space-y-6">
      <div className="text-center space-y-2 mb-8">
        <h2 className="text-2xl font-black text-white flex items-center justify-center gap-3">
          <BarChart3 className="text-cyan-400" size={32} /> Comparativa General
        </h2>
        <p className="text-slate-400 text-sm">Progreso global por volumen acumulado y consistencia.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {generalUserSummaries.map((summary, index) => (
          <div key={summary.user} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-xl font-black text-white">{summary.user}</h3>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Resumen total</p>
              </div>
              <div className="w-10 h-10 rounded-full flex items-center justify-center border border-slate-700" style={{ color: userColors[index % userColors.length] }}>
                <Dumbbell size={20} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SummaryMetric icon={TrendingUp} label="Volumen" value={`${Math.round(summary.totalVolume).toLocaleString()} kg`} />
              <SummaryMetric icon={Activity} label="Sesiones" value={summary.sessions} />
              <SummaryMetric icon={Layers} label="Sets" value={summary.totalSets} />
              <SummaryMetric icon={Dumbbell} label="Ejercicios" value={summary.uniqueExercises} />
            </div>
            <div className="mt-4 bg-slate-950 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Ejercicios Mejorados</p>
                <p className="text-white font-black text-2xl">
                  {summary.improvedExercises}
                  <span className="text-sm text-slate-500 font-medium">/{summary.comparableExercises}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Mejora Media</p>
                <p className={`font-black text-2xl ${summary.avgImprovement >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {summary.formattedAvgImprovement}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <VolumeChart title="Kilos Movidos por Semana" icon={BarChart3} data={weeklyVolumeData} periodKey="week" users={availableUsers} userColors={userColors} />
      <VolumeChart title="Volumen Acumulado" icon={TrendingUp} data={generalComparisonData} periodKey="date" users={availableUsers} userColors={userColors} />
    </div>
  );
}

function VolumeChart({ title, icon, data, periodKey, users, userColors }) {
  const Icon = icon;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
      <h2 className="mb-8 flex items-center gap-2 text-lg font-bold text-white">
        <Icon className="text-cyan-400" /> {title}
      </h2>
      {data.length > 0 ? (
        <ChartWithDetails data={data} heightClass="h-[420px]" detail={<VolumeChartDetail />}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis dataKey={periodKey} stroke="#64748b" fontSize={12} tickMargin={15} axisLine={false} tickLine={false} />
          <YAxis stroke="#64748b" fontSize={12} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
          <Legend wrapperStyle={{ paddingTop: '20px' }} />
          {users.map((user, index) => {
            const color = userColors[index % userColors.length];
            return (
              <Line key={user} type="monotone" dataKey={user} name={user} stroke={color} strokeWidth={3} dot={data.length < 30 ? { r: 4, fill: '#0f172a', stroke: color, strokeWidth: 2 } : false} activeDot={{ r: 6 }} />
            );
          })}
        </ChartWithDetails>
      ) : (
        <div className="flex h-[420px] flex-col items-center justify-center space-y-4 text-slate-600">
          <Dumbbell size={48} className="opacity-20" />
          <p className="font-medium">No hay datos suficientes para comparar</p>
        </div>
      )}
    </div>
  );
}

function VolumeChartDetail({ active, label, payload }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="space-y-2 text-sm">
      <p className="font-bold text-slate-300">{label}</p>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {payload.map(({ dataKey, name, value, color, payload: point }) => (
          <li key={dataKey} className="min-w-0 break-words text-slate-300">
            <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full" style={{ backgroundColor: color }} />
            <strong className="text-white">{name}</strong> · {Number(value).toLocaleString('es-ES')} kg
            {point?.[`${name}__reps`] ? ` · ${point[`${name}__reps`]} reps` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SummaryMetric({ icon, label, value }) {
  const MetricIcon = icon;

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
      <div className="flex items-center gap-2 text-slate-500 mb-2">
        <MetricIcon size={14} />
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-white font-black text-lg truncate">{value}</p>
    </div>
  );
}
