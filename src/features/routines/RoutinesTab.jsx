import { useState } from 'react';
import { ArrowDown, ArrowUp, LayoutTemplate, Pencil, Play, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import RoutineImportModal from './RoutineImportModal';
import useDraftField from '../../lib/useDraftField';
import CardioForm from '../training/CardioForm';
import { formatCardioMetrics, isCardio, isValidCardio, readCardioValues } from '../../lib/cardio';

export default function RoutinesTab({ canEdit, routines, exerciseOptions, saveStatus, saveMessage, onSaveRoutines, drafts, onDraftChange, onStartSession, profile, onChooseProfile, confirmDeletion }) {
  const [selectedRoutineId, setSelectedRoutineId] = useDraftField(drafts, onDraftChange, 'routineSelection', () => routines[0]?.id || '');
  const [selectedSessionId, setSelectedSessionId] = useDraftField(drafts, onDraftChange, 'sessionSelection', '');
  const [newRoutineName, setNewRoutineName] = useDraftField(drafts, onDraftChange, 'newRoutineName', '');
  const [newSessionName, setNewSessionName] = useDraftField(drafts, onDraftChange, 'newSessionName', '');
  const [showImportModal, setShowImportModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showCreateRoutine, setShowCreateRoutine] = useState(false);
  const selectedRoutine = routines.find((routine) => routine.id === selectedRoutineId) || routines[0] || null;
  const selectedSession = selectedRoutine?.sessions.find((session) => session.id === selectedSessionId)
    || selectedRoutine?.sessions[0]
    || null;

  const createRoutine = async (event) => {
    event.preventDefault();
    if (!newRoutineName.trim()) return;
    const routine = { id: crypto.randomUUID(), name: newRoutineName.trim(), sessions: [] };
    if (await onSaveRoutines([...routines, routine])) {
      setSelectedRoutineId(routine.id);
      setSelectedSessionId('');
      setNewRoutineName('');
      setShowCreateRoutine(false);
      setIsEditing(true);
    }
  };

  const createSession = async (event) => {
    event.preventDefault();
    if (!selectedRoutine || !newSessionName.trim()) return;
    const session = { id: crypto.randomUUID(), name: newSessionName.trim(), exercises: [] };
    const nextRoutines = updateRoutine(routines, selectedRoutine.id, (routine) => ({
      ...routine,
      sessions: [...routine.sessions, session],
    }));
    if (await onSaveRoutines(nextRoutines)) {
      setSelectedSessionId(session.id);
      setNewSessionName('');
    }
  };

  const deleteRoutine = async () => {
    if (!selectedRoutine || !await confirmDeletion({ title: `¿Eliminar «${selectedRoutine.name}»?`, description: 'Se eliminará la rutina con todas sus sesiones. Los entrenamientos guardados seguirán en el historial.', confirmLabel: 'Eliminar rutina' })) return;
    const nextRoutines = routines.filter((routine) => routine.id !== selectedRoutine.id);
    if (await onSaveRoutines(nextRoutines)) {
      setSelectedRoutineId(nextRoutines[0]?.id || '');
      setSelectedSessionId('');
    }
  };

  const deleteSession = async () => {
    if (!selectedRoutine || !selectedSession || !await confirmDeletion({ title: `¿Eliminar «${selectedSession.name}»?`, description: 'Se quitará esta sesión de la rutina. Los entrenamientos guardados seguirán en el historial.', confirmLabel: 'Eliminar sesión' })) return;
    const nextRoutines = updateRoutine(routines, selectedRoutine.id, (routine) => ({
      ...routine,
      sessions: routine.sessions.filter((session) => session.id !== selectedSession.id),
    }));
    if (await onSaveRoutines(nextRoutines)) setSelectedSessionId('');
  };

  const importRoutine = async (routine) => {
    if (await onSaveRoutines([...routines, routine])) {
      setSelectedRoutineId(routine.id);
      setSelectedSessionId(routine.sessions[0]?.id || '');
      return true;
    }
    return false;
  };

  if (!canEdit) return <RoutineReadView routines={routines} />;

  return (
    <div className="space-y-6 view-enter">
      <h2 className="text-2xl font-black text-white">Rutinas</h2>
      {saveStatus === 'success' && saveMessage && <p className="text-sm text-emerald-300">{saveMessage}</p>}

      {routines.length === 0 ? (
        <div className="border border-dashed border-slate-700 rounded-3xl p-10 text-center text-slate-500"><LayoutTemplate size={42} className="mx-auto mb-3 opacity-40" /><p className="font-bold">Crea o importa una rutina para empezar.</p></div>
      ) : (
        <div className="grid lg:grid-cols-[18rem_1fr] gap-5 items-start">
          <aside className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
            <p className="px-2 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-500">Rutinas</p>
            {routines.map((routine) => (
              <button key={routine.id} type="button" onClick={() => { setSelectedRoutineId(routine.id); setSelectedSessionId(''); setIsEditing(false); }} className={`w-full text-left rounded-xl px-3 py-3 ${routine.id === selectedRoutine?.id ? 'bg-fuchsia-500 text-white' : 'bg-slate-950 text-slate-300 hover:bg-slate-800'}`}>
                <span className="block font-black truncate">{routine.name}</span><span className={`text-xs ${routine.id === selectedRoutine?.id ? 'text-fuchsia-100' : 'text-slate-600'}`}>{routine.sessions.length} sesiones</span>
              </button>
            ))}
          </aside>

          {selectedRoutine && (
            <section className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
              <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
                <h3 className="min-w-0 break-words text-lg font-black text-white">{selectedRoutine.name}</h3>
                <button type="button" onClick={() => setIsEditing((editing) => !editing)} className={secondaryButtonClasses}>
                  {isEditing ? 'Cerrar edición' : <><Pencil size={16} /> Editar rutina</>}
                </button>
              </header>
              {isEditing && <RoutineHeader key={selectedRoutine.id} drafts={drafts} onDraftChange={onDraftChange} routine={selectedRoutine} routines={routines} isSaving={saveStatus === 'saving'} onSaveRoutines={onSaveRoutines} onDelete={deleteRoutine} />}

              <div className="p-5 border-b border-slate-800 space-y-3">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {selectedRoutine.sessions.map((session) => (
                    <button key={session.id} type="button" onClick={() => setSelectedSessionId(session.id)} aria-pressed={session.id === selectedSession?.id} className={`min-h-11 shrink-0 px-4 py-2 rounded-xl text-sm font-bold ${session.id === selectedSession?.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-400'}`}>{session.name}</button>
                  ))}
                </div>
                {isEditing && (
                  <form onSubmit={createSession} className="flex flex-col sm:flex-row gap-2">
                    <input value={newSessionName} onChange={(event) => setNewSessionName(event.target.value)} placeholder="Nueva sesión, por ejemplo Tren superior A" className={`${inputClasses} flex-1`} />
                    <button disabled={!newSessionName.trim() || saveStatus === 'saving'} className={secondaryButtonClasses}><Plus size={17} /> Añadir sesión</button>
                  </form>
                )}
              </div>

              {!selectedSession ? (
                <p className="p-5 text-sm text-slate-400">{isEditing ? 'Añade una sesión a esta rutina.' : 'Edita la rutina para añadir su primera sesión.'}</p>
              ) : isEditing ? (
                <SessionEditor key={selectedSession.id} drafts={drafts} onDraftChange={onDraftChange} profile={profile} onStartSession={onStartSession} routine={selectedRoutine} session={selectedSession} routines={routines} exerciseOptions={exerciseOptions} isSaving={saveStatus === 'saving'} onSaveRoutines={onSaveRoutines} onDelete={deleteSession} />
              ) : (
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" disabled={saveStatus === 'saving' || !profile?.trim() || selectedSession.exercises.length === 0} onClick={() => onStartSession(selectedRoutine.id, selectedSession.id)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 font-black text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400">
                      <Play size={16} /> Empezar sesión
                    </button>
                    {!profile?.trim() && <button type="button" onClick={onChooseProfile} className="min-h-11 text-sm font-bold text-emerald-300">Elegir perfil en Hoy</button>}
                  </div>
                  <SessionExerciseList exercises={selectedSession.exercises} />
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-expanded={showCreateRoutine} onClick={() => setShowCreateRoutine((open) => !open)} className={secondaryButtonClasses}><Plus size={17} /> Nueva rutina</button>
          <button type="button" onClick={() => setShowImportModal(true)} className={secondaryButtonClasses}><Sparkles size={17} /> Importar con IA</button>
        </div>
        {showCreateRoutine && (
          <form onSubmit={createRoutine} className="flex flex-col gap-2 rounded-2xl bg-slate-900 p-4 sm:flex-row">
            <input aria-label="Nombre de la nueva rutina" value={newRoutineName} onChange={(event) => setNewRoutineName(event.target.value)} placeholder="Ej. Torso/Pierna" className={`${inputClasses} flex-1`} />
            <button disabled={!newRoutineName.trim() || saveStatus === 'saving'} className={primaryButtonClasses}>Crear rutina</button>
          </form>
        )}
      </div>

      {showImportModal && (
        <RoutineImportModal
          drafts={drafts}
          onDraftChange={onDraftChange}
          existingRoutines={routines}
          isSaving={saveStatus === 'saving'}
          onImport={importRoutine}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
}

function RoutineHeader({ routine, routines, isSaving, onSaveRoutines, onDelete, drafts, onDraftChange }) {
  const [name, setName] = useDraftField(drafts, onDraftChange, `routineName:${routine.id}`, routine.name);

  const saveName = async () => {
    if (!name.trim()) return;
    await onSaveRoutines(updateRoutine(routines, routine.id, (item) => ({ ...item, name: name.trim() })));
  };

  return (
    <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-end gap-3">
      <label className="block flex-1"><span className={labelClasses}>Nombre de la rutina</span><input value={name} onChange={(event) => setName(event.target.value)} className={inputClasses} /></label>
      <button type="button" onClick={saveName} disabled={isSaving || !name.trim() || name.trim() === routine.name} className={secondaryButtonClasses}><Save size={16} /> Guardar nombre</button>
      <button type="button" onClick={onDelete} disabled={isSaving} className={dangerButtonClasses}><Trash2 size={16} /> Eliminar</button>
    </div>
  );
}

function SessionEditor({ routine, session, routines, exerciseOptions, isSaving, onSaveRoutines, onDelete, drafts, onDraftChange, onStartSession, profile }) {
  const [name, setName] = useDraftField(drafts, onDraftChange, `sessionName:${session.id}`, session.name);
  const [exercises, setExercises] = useDraftField(drafts, onDraftChange, `sessionExercises:${session.id}`, () => session.exercises.map((item) => ({ ...item })));
  const [exercise, setExercise] = useDraftField(drafts, onDraftChange, `sessionExercise:${session.id}`, '');
  const [sets, setSets] = useDraftField(drafts, onDraftChange, `sessionSets:${session.id}`, '3');
  const [reps, setReps] = useDraftField(drafts, onDraftChange, `sessionReps:${session.id}`, '10');
  const [notes, setNotes] = useDraftField(drafts, onDraftChange, `sessionNotes:${session.id}`, '');
  const [exerciseType, setExerciseType] = useState('strength');
  const [error, setError] = useState('');

  const addExercise = (event) => {
    event.preventDefault();
    const targetSets = Number(sets);
    const targetReps = Number(reps);
    if (!exercise.trim() || !Number.isInteger(targetSets) || targetSets <= 0 || !Number.isInteger(targetReps) || targetReps <= 0) {
      setError('Completa un ejercicio, series y repeticiones válidas.');
      return false;
    }
    setExercises((current) => [...current, { id: crypto.randomUUID(), exercise: exercise.trim(), targetSets, targetReps, notes: notes.trim() }]);
    setExercise('');
    setNotes('');
    setError('');
  };

  const saveSession = async () => {
    const hasInvalidExercise = exercises.some((item) => isCardio(item)
      ? !isValidCardio(item, { planned: true })
      : !item.exercise.trim()
      || !Number.isInteger(Number(item.targetSets))
      || Number(item.targetSets) <= 0
      || !Number.isInteger(Number(item.targetReps))
      || Number(item.targetReps) <= 0,
    );
    if (!name.trim() || exercises.length === 0 || hasInvalidExercise) {
      setError('Completa el nombre de la sesión y revisa los ejercicios y sus objetivos.');
      return;
    }
    const nextRoutines = updateRoutine(routines, routine.id, (item) => ({
      ...item,
      sessions: item.sessions.map((entry) => entry.id === session.id ? { ...entry, name: name.trim(), exercises } : entry),
    }));
    if (await onSaveRoutines(nextRoutines)) { setError(''); return true; }
    return false;
  };

  const moveExercise = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    setExercises((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateExercise = (exerciseId, patch) => {
    setExercises((current) => current.map((item) => item.id === exerciseId ? { ...item, ...patch } : item));
  };

  return (
    <div className="p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <label className="block flex-1"><span className={labelClasses}>Nombre de la sesión</span><input value={name} onChange={(event) => setName(event.target.value)} className={inputClasses} /></label>
        <button type="button" onClick={onDelete} disabled={isSaving} className={dangerButtonClasses}><Trash2 size={16} /> Eliminar sesión</button>
      </div>

      <label className="block max-w-56">
        <span className={labelClasses}>Tipo de ejercicio</span>
        <select value={exerciseType} onChange={(event) => setExerciseType(event.target.value)} className={inputClasses}>
          <option value="strength">Fuerza</option>
          <option value="cardio">Cardio</option>
        </select>
      </label>
      <datalist id="routine-exercises">{exerciseOptions.map((option) => <option key={option} value={option} />)}</datalist>
      {exerciseType === 'cardio' ? <CardioForm planned disabled={isSaving} onSave={(activity) => {
        setExercises((current) => [...current, { ...activity, id: crypto.randomUUID() }]);
        setError('');
      }} /> : <form onSubmit={addExercise} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 grid sm:grid-cols-[1fr_7rem_7rem_auto] gap-3 items-end">
        <label className="block"><span className={labelClasses}>Ejercicio</span><input list="routine-exercises" value={exercise} onChange={(event) => setExercise(event.target.value)} placeholder="Press banca" className={inputClasses} /></label>
        <label className="block"><span className={labelClasses}>Series</span><input type="number" min="1" value={sets} onChange={(event) => setSets(event.target.value)} className={inputClasses} /></label>
        <label className="block"><span className={labelClasses}>Reps</span><input type="number" min="1" value={reps} onChange={(event) => setReps(event.target.value)} className={inputClasses} /></label>
        <button className={primaryButtonClasses}><Plus size={17} /> Añadir</button>
        <label className="block sm:col-span-4"><span className={labelClasses}>Notas opcionales</span><input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Por pierna, agarre neutro..." maxLength={250} className={inputClasses} /></label>
      </form>}

      <div className="border border-slate-800 rounded-2xl overflow-hidden">
        {exercises.length === 0 ? <p className="p-6 text-center text-slate-600">Añade el primer ejercicio.</p> : exercises.map((item, index) => (
          <div key={item.id} className="px-4 py-3 border-b last:border-b-0 border-slate-800 grid sm:grid-cols-[2rem_1fr_6rem_6rem_auto] items-center gap-3">
            <span className="hidden sm:block text-slate-600 font-black">{index + 1}.</span>
            <div className="space-y-1"><input list={isCardio(item) ? undefined : 'routine-exercises'} value={item.exercise} onChange={(event) => updateExercise(item.id, { exercise: event.target.value })} aria-label={`Ejercicio ${index + 1}`} className={compactInputClasses} /><input value={item.notes || ''} onChange={(event) => updateExercise(item.id, { notes: event.target.value })} maxLength={250} placeholder="Notas opcionales" aria-label={`Notas de ${item.exercise}`} className={`${compactInputClasses} text-xs text-amber-200`} /></div>
            {isCardio(item) ? <>
              <label><span className="text-[10px] text-cyan-300">Min objetivo</span><input type="number" min="0.01" step="any" value={item.durationMinutes ?? ''} onChange={(event) => updateExercise(item.id, readCardioValues(event.target.value, item.distanceKm))} aria-label={`Minutos de ${item.exercise}`} className={compactInputClasses} /></label>
              <label><span className="text-[10px] text-cyan-300">Km objetivo</span><input type="number" min="0.01" step="any" value={item.distanceKm ?? ''} onChange={(event) => updateExercise(item.id, readCardioValues(item.durationMinutes, event.target.value))} aria-label={`Kilómetros de ${item.exercise}`} className={compactInputClasses} /></label>
            </> : <>
              <label><span className="sm:hidden text-[10px] text-slate-500">Series</span><input type="number" min="1" step="1" value={item.targetSets} onChange={(event) => updateExercise(item.id, { targetSets: Number(event.target.value) })} aria-label={`Series de ${item.exercise}`} className={compactInputClasses} /></label>
              <label><span className="sm:hidden text-[10px] text-slate-500">Reps</span><input type="number" min="1" step="1" value={item.targetReps} onChange={(event) => updateExercise(item.id, { targetReps: Number(event.target.value) })} aria-label={`Repeticiones de ${item.exercise}`} className={compactInputClasses} /></label>
            </>}
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => moveExercise(index, -1)} disabled={index === 0} className={iconButtonClasses}><ArrowUp size={15} /></button>
              <button type="button" onClick={() => moveExercise(index, 1)} disabled={index === exercises.length - 1} className={iconButtonClasses}><ArrowDown size={15} /></button>
              <button type="button" onClick={() => setExercises((current) => current.filter((entry) => entry.id !== item.id))} className={`${iconButtonClasses} hover:text-red-300`}><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">{error}</p>}
      <div className="grid gap-3 sm:flex sm:justify-end"><button type="button" onClick={saveSession} disabled={isSaving || exercises.length === 0} className={secondaryButtonClasses}><Save size={17} /> Guardar sesión</button><button type="button" onClick={async () => { if (await saveSession()) await onStartSession(routine.id, session.id, { ...session, name: name.trim(), exercises }); }} disabled={isSaving || exercises.length === 0 || !profile?.trim()} className={primaryButtonClasses}>Guardar y entrenar ahora →</button></div>
      {!profile?.trim() && <p className="text-sm text-amber-300">Indica tu nombre en Hoy para empezar esta sesión.</p>}
    </div>
  );
}

function RoutineReadView({ routines }) {
  return (
    <div className="space-y-5">
      <header className="text-center"><h2 className="text-2xl font-black text-white flex items-center justify-center gap-3"><LayoutTemplate className="text-fuchsia-400" /> Rutinas</h2><p className="text-sm text-slate-500 mt-2">Activa el modo edición para modificar plantillas.</p></header>
      {routines.length === 0 ? <p className="text-center text-slate-500 p-10">No hay rutinas configuradas.</p> : routines.map((routine) => (
        <section key={routine.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-5"><h3 className="text-xl font-black text-white mb-4">{routine.name}</h3><div className="grid md:grid-cols-2 gap-3">{routine.sessions.map((session) => <div key={session.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4"><h4 className="font-black text-emerald-400">{session.name}</h4><div className="mt-3"><SessionExerciseList exercises={session.exercises} /></div></div>)}</div></section>
      ))}
    </div>
  );
}

function SessionExerciseList({ exercises }) {
  if (exercises.length === 0) return <p className="text-sm text-slate-400">Esta sesión aún no tiene ejercicios.</p>;

  return (
    <ul className="divide-y divide-slate-800 rounded-xl bg-slate-950 px-3">
      {exercises.map((item) => (
        <li key={item.id} className="flex justify-between gap-3 py-3 text-sm">
          <div className="min-w-0 break-words text-slate-200">
            {item.exercise}
            {item.notes && <p className="text-xs text-amber-300">{item.notes}</p>}
          </div>
          <span className="text-right font-mono text-slate-400">{isCardio(item) ? `Cardio · ${formatCardioMetrics(item) || 'sin objetivo'}` : `${item.targetSets} × ${item.targetReps}`}</span>
        </li>
      ))}
    </ul>
  );
}

function updateRoutine(routines, routineId, updater) {
  return routines.map((routine) => routine.id === routineId ? updater(routine) : routine);
}

const inputClasses = 'h-[44px] w-full bg-slate-950 border border-slate-700 rounded-xl px-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-fuchsia-400/60';
const labelClasses = 'block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2';
const primaryButtonClasses = 'min-h-11 px-4 py-2 bg-fuchsia-500 hover:bg-fuchsia-400 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl font-black flex items-center justify-center gap-2 whitespace-nowrap';
const secondaryButtonClasses = 'min-h-11 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:text-slate-600 text-slate-200 rounded-xl font-bold flex items-center justify-center gap-2 whitespace-nowrap';
const dangerButtonClasses = 'min-h-11 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-300 rounded-xl font-bold flex items-center justify-center gap-2 whitespace-nowrap';
const iconButtonClasses = 'p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30';
const compactInputClasses = 'h-10 w-full min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-3 text-sm text-white focus:outline-none focus:border-fuchsia-400/60';
