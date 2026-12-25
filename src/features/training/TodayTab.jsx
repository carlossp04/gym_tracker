import { Activity, ArrowRight, ChevronDown, Play, Plus } from 'lucide-react';
import { getLastRoutineSessionEntry } from '../../lib/workoutFlow';
import { formatCardioMetrics, isCardio } from '../../lib/cardio';
import TrainingProfilePicker from './TrainingProfilePicker';

export default function TodayTab({
  user, users, onUserChange, onCreateProfile, activeWorkout, routines, entries, isSaving,
  routineId, onRoutineChange, onContinue, onFreeSession, onStartCardio, onRoutineStart, onCreateRoutine, onRepeat, onOpenWorkout,
}) {
  const availableRoutines = routines.map((routine) => ({
    ...routine,
    sessions: routine.sessions.filter((session) => session.exercises.length > 0),
  })).filter((routine) => routine.sessions.length > 0);
  const routine = availableRoutines.find((item) => item.id === routineId) ?? availableRoutines[0];
  const profile = user.trim();
  const profileEntries = entries.filter((entry) => entry.user === profile);
  const latest = profileEntries[0];
  const latestEntries = latest ? profileEntries.filter((entry) => entry.workoutKey === latest.workoutKey) : [];
  const completedSets = activeWorkout?.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter((set) => set.completed).length, 0,
  );
  const completedCardio = activeWorkout?.cardio?.filter((activity) => activity.completed).length ?? 0;
  const latestStrength = latestEntries.filter((entry) => !isCardio(entry));
  const latestCardio = latestEntries.filter(isCardio);

  return (
    <div className="view-enter mx-auto max-w-xl space-y-4">
      <header className="grid items-start gap-3 sm:grid-cols-[auto_minmax(0,22rem)] sm:justify-between">
        <h2 className="text-3xl font-black text-white sm:leading-[2.75rem]">Hoy</h2>
        <TrainingProfilePicker user={user} users={users} onUserChange={onUserChange} onCreateProfile={onCreateProfile} />
      </header>

      <section className="space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 sm:p-5">
        {activeWorkout ? (
          <>
            <div>
              <p className="text-sm font-bold text-emerald-300">En curso</p>
              <h3 className="mt-1 break-words text-xl font-black text-white">{activeWorkout.sessionName}</h3>
              <p className="mt-1 text-sm text-slate-400">
                {activeWorkout.user}
                {activeWorkout.exercises.length > 0 && ` · ${completedSets} ${completedSets === 1 ? 'serie completada' : 'series completadas'}`}
                {(activeWorkout.cardio?.length > 0 || !activeWorkout.exercises.length) && ` · Cardio: ${completedCardio} ${completedCardio === 1 ? 'actividad' : 'actividades'}`}
              </p>
            </div>
            <button type="button" onClick={onContinue} className={startButtonClasses}><Play size={18} /> Continuar entrenamiento</button>
          </>
        ) : routine ? (
          <>
            {availableRoutines.length > 1 ? (
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Rutina
                <select value={routine.id} onChange={(event) => onRoutineChange(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-base font-medium text-slate-100">
                  {availableRoutines.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            ) : <h3 className="break-words text-xl font-black text-white">{routine.name}</h3>}
            {!profile && <p className="text-sm text-slate-400">Elige o crea un perfil para empezar.</p>}
            <div className="space-y-2">
              {routine.sessions.map((session) => {
                const previous = getLastRoutineSessionEntry(profileEntries, routines, routine.id, session);
                const exerciseCount = session.exercises.length;
                return (
                  <details key={JSON.stringify([routine.id, session.id])} name="today-session" className="group rounded-xl border border-slate-800 bg-slate-900">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 p-3">
                      <span className="min-w-0">
                        <span className="block break-words font-bold text-white">{session.name}</span>
                        <span className="block text-sm text-slate-400">
                          {exerciseCount} {exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}{previous && ` · Última vez: ${previous.date}`}
                        </span>
                      </span>
                      <ChevronDown size={18} className="shrink-0 text-slate-400 motion-safe:transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="space-y-3 border-t border-slate-800 p-3">
                      <ul className="divide-y divide-slate-800 text-sm text-slate-200">
                        {session.exercises.map((exercise) => (
                          <li key={exercise.id} className="flex justify-between gap-3 py-2">
                            <span className="min-w-0 break-words">{exercise.exercise}</span>
                            <span className="text-right text-slate-400">{isCardio(exercise) ? `Cardio · ${formatCardioMetrics(exercise) || 'sin objetivo'}` : `${exercise.targetSets} × ${exercise.targetReps}`}</span>
                          </li>
                        ))}
                      </ul>
                      <button type="button" disabled={!profile || isSaving} onClick={() => onRoutineStart(routine.id, session.id, profile)} className={startButtonClasses}>
                        <Play size={18} /> Empezar sesión
                      </button>
                    </div>
                  </details>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <h3 className="text-xl font-black text-white">Empieza con una sesión libre</h3>
            <button type="button" onClick={onFreeSession} className={startButtonClasses}><Play size={18} /> Sesión libre</button>
          </>
        )}
      </section>

      {!activeWorkout && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={routine ? onFreeSession : onCreateRoutine} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-emerald-300 hover:bg-emerald-500/10">
            <Plus size={16} /> {routine ? 'Sesión libre' : 'Crear una rutina'}
          </button>
          <button type="button" disabled={!profile || isSaving} onClick={onStartCardio} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40">
            <Activity size={17} /> Empezar cardio
          </button>
        </div>
      )}

      {latest && (
        <section className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <p className="text-xs font-bold text-slate-400">Último entrenamiento · {latest.date}</p>
          <h3 className="break-words font-bold text-white">{latest.dayLabel}</h3>
          {latestStrength.length > 0 && <p className="text-sm text-slate-400">{new Set(latestStrength.map((entry) => entry.exercise)).size} ejercicios · {latestStrength.reduce((sum, entry) => sum + entry.sets, 0)} series</p>}
          {latestCardio.length > 0 && <p className="text-sm text-cyan-300">Cardio · {formatCardioMetrics({ durationMinutes: latestCardio.reduce((sum, entry) => sum + entry.durationMinutes, 0) })}</p>}
          <div className="flex flex-wrap gap-x-4">
            {!activeWorkout && <button type="button" disabled={isSaving} onClick={() => onRepeat(latestEntries)} className="min-h-11 text-sm font-bold text-slate-300 hover:text-white disabled:opacity-50">Repetir hoy</button>}
            <button type="button" onClick={() => onOpenWorkout(latest)} className="flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-300 hover:text-emerald-200">Ver detalle <ArrowRight size={15} /></button>
          </div>
        </section>
      )}
    </div>
  );
}

const startButtonClasses = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-black text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400';
