import { todayInputValue } from '../../lib/trainingDates.js';
import { useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, ClipboardPaste, Copy, Dumbbell, LayoutTemplate, Play, Plus, Save, Trash2, XCircle } from 'lucide-react';
import TrainingProfilePicker from './TrainingProfilePicker';
import useDraftField from '../../lib/useDraftField';
import CardioForm from './CardioForm';
import { formatCardioMetrics, isCardio } from '../../lib/cardio';

const MANUAL_MODE = 'manual';
const PASTE_MODE = 'paste';
const TEMPLATE_MODE = 'template';

export default function TrainingInputPanel({
  newTrainingText,
  availableUsers,
  exerciseOptions,
  routines,
  saveStatus,
  saveMessage,
  onNewTrainingTextChange,
  onAppendTraining,
  onAddManualWorkout,
  onStartTemplateWorkout,
  onBack,
  drafts, onDraftChange, profile: user, importPreview, onCreateRoutine, onUserChange, onCreateProfile,
}) {
  const [inputMode, setInputMode] = useDraftField(drafts, onDraftChange, 'inputMode', () => routines.length > 0 ? TEMPLATE_MODE : MANUAL_MODE);
  const [date, setDate] = useDraftField(drafts, onDraftChange, 'manualDate', todayInputValue);
  const [dayLabel, setDayLabel] = useDraftField(drafts, onDraftChange, 'manualName', 'Entrenamiento manual');
  const [exercise, setExercise] = useDraftField(drafts, onDraftChange, 'manualExercise', '');
  const [sets, setSets] = useDraftField(drafts, onDraftChange, 'manualSets', '3');
  const [reps, setReps] = useDraftField(drafts, onDraftChange, 'manualReps', '10');
  const [weight, setWeight] = useDraftField(drafts, onDraftChange, 'manualWeight', '');
  const [draftEntries, setDraftEntries] = useDraftField(drafts, onDraftChange, 'manualEntries', []);
  const [manualError, setManualError] = useState('');
  const [selectedRoutineId, setSelectedRoutineId] = useDraftField(drafts, onDraftChange, 'launcherRoutine', () => routines[0]?.id || '');
  const [selectedSessionId, setSelectedSessionId] = useDraftField(drafts, onDraftChange, 'launcherSession', '');

  const selectedRoutine = routines.find((routine) => routine.id === selectedRoutineId) || routines[0] || null;
  const selectedSession = selectedRoutine?.sessions.find((session) => session.id === selectedSessionId)
    || selectedRoutine?.sessions[0]
    || null;

  const addDraftExercise = (event) => {
    event.preventDefault();
    const numericSets = Number(sets);
    const numericReps = Number(reps);
    const numericWeight = Number(weight);

    if (!exercise.trim() || !Number.isInteger(numericSets) || numericSets <= 0 || !Number.isInteger(numericReps) || numericReps <= 0 || !Number.isFinite(numericWeight) || numericWeight <= 0) {
      setManualError('Completa ejercicio, series, repeticiones y un peso mayor que cero.');
      return;
    }

    setDraftEntries((current) => [...current, {
      id: crypto.randomUUID(),
      exercise: exercise.trim(),
      sets: numericSets,
      reps: numericReps,
      weight: numericWeight,
    }]);
    setExercise('');
    setWeight('');
    setManualError('');
  };

  const saveManualWorkout = async () => {
    if (!user.trim() || user.includes(':') || !date || !dayLabel.trim() || draftEntries.length === 0) {
      setManualError(user.includes(':')
        ? 'El nombre del usuario no puede contener dos puntos.'
        : 'Completa usuario, fecha, nombre del entrenamiento y al menos un ejercicio.');
      return;
    }

    const wasSaved = await onAddManualWorkout({
      user: user.trim(),
      date,
      dayLabel: dayLabel.trim(),
      entries: draftEntries,
    });

    if (wasSaved) {
      setDraftEntries([]);
      setExercise('');
      setWeight('');
      setManualError('');
      onDraftChange('manualDate', undefined);
    }
  };

  return (
    <div className="space-y-6">
      <section className="view-enter bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        <div className="space-y-3 border-b border-slate-800 p-5">
          <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-sm font-bold text-emerald-300 hover:text-emerald-200">
            <ArrowLeft size={17} /> Volver
          </button>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2"><Plus className="text-emerald-400" /> Añadir entrenamiento</h2>
            <p className="text-sm text-slate-400 mt-1">Crea el entrenamiento con el formulario o pega un bloque exportado de WhatsApp.</p>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-3 bg-slate-950 border border-slate-800 rounded-xl p-1 max-w-2xl">
            <ModeButton active={inputMode === TEMPLATE_MODE} icon={LayoutTemplate} label="Plantilla" onClick={() => setInputMode(TEMPLATE_MODE)} />
            <ModeButton active={inputMode === MANUAL_MODE} icon={Dumbbell} label="Formulario" onClick={() => setInputMode(MANUAL_MODE)} />
            <ModeButton active={inputMode === PASTE_MODE} icon={ClipboardPaste} label="Copiar y pegar" onClick={() => setInputMode(PASTE_MODE)} />
          </div>

          {inputMode === TEMPLATE_MODE ? (
            <RoutineLauncher
              routines={routines} selectedRoutine={selectedRoutine} selectedSession={selectedSession}
              user={user} date={date} availableUsers={availableUsers} isSaving={saveStatus === 'saving'}
              onRoutineChange={(routineId) => {
                setSelectedRoutineId(routineId);
                setSelectedSessionId('');
              }}
              onSessionChange={setSelectedSessionId} onUserChange={onUserChange} onCreateProfile={onCreateProfile} onDateChange={setDate}
              onStart={() => onStartTemplateWorkout({
                routineId: selectedRoutine?.id,
                sessionId: selectedSession?.id,
                user,
                date,
              })}
              onCreateRoutine={onCreateRoutine}
            />
          ) : inputMode === MANUAL_MODE ? (
            <ManualWorkoutBuilder
              user={user} date={date} dayLabel={dayLabel} exercise={exercise}
              sets={sets} reps={reps} weight={weight} draftEntries={draftEntries}
              availableUsers={availableUsers} exerciseOptions={exerciseOptions}
              manualError={manualError} isSaving={saveStatus === 'saving'}
              onUserChange={onUserChange} onCreateProfile={onCreateProfile} onDateChange={setDate} onDayLabelChange={setDayLabel}
              onExerciseChange={setExercise} onSetsChange={setSets} onRepsChange={setReps} onWeightChange={setWeight}
               onAddDraftExercise={addDraftExercise}
               onAddCardio={(activity) => {
                 setDraftEntries((current) => [...current, { ...activity, id: crypto.randomUUID() }]);
                 setManualError('');
               }}
              onRemoveDraftExercise={(id) => setDraftEntries((current) => current.filter((entry) => entry.id !== id))}
              onClearDraft={() => setDraftEntries([])} onSave={saveManualWorkout}
            />
          ) : (
            <PasteTrainingForm
              preview={importPreview}
              value={newTrainingText} isSaving={saveStatus === 'saving'}
              onChange={onNewTrainingTextChange} onSave={onAppendTraining}
            />
          )}

          <SaveFeedback status={saveStatus} message={saveMessage} />
        </div>
      </section>
    </div>
  );
}

function RoutineLauncher({
  routines, selectedRoutine, selectedSession, user, date, availableUsers, isSaving,
  onRoutineChange, onSessionChange, onUserChange, onCreateProfile, onDateChange, onStart,
  onCreateRoutine,
}) {
  if (routines.length === 0) {
    return (
      <div className="border border-dashed border-slate-700 rounded-2xl p-8 text-center">
        <LayoutTemplate size={36} className="mx-auto text-slate-600 mb-3" />
        <h3 className="font-black text-white">Todavía no hay rutinas</h3>
        <p className="text-sm text-slate-400 mt-1">Prepara una sesión y podrás empezarla desde aquí.</p>
        <button type="button" onClick={onCreateRoutine} className="mt-4 rounded-xl bg-emerald-500 text-slate-950 px-5 py-3 font-bold">Crear mi primera rutina</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid md:grid-cols-2 gap-3">
        <Field label="Rutina" icon={LayoutTemplate}>
          <select value={selectedRoutine?.id || ''} onChange={(event) => onRoutineChange(event.target.value)} className={inputClasses}>
            {routines.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}
          </select>
        </Field>
        <Field label="Sesión" icon={Dumbbell}>
          <select value={selectedSession?.id || ''} onChange={(event) => onSessionChange(event.target.value)} className={inputClasses}>
            {(selectedRoutine?.sessions || []).map((session) => <option key={session.id} value={session.id}>{session.name}</option>)}
          </select>
        </Field>
        <TrainingProfilePicker user={user} users={availableUsers} onUserChange={onUserChange} onCreateProfile={onCreateProfile} />
        <Field label="Fecha" icon={CalendarDays}>
          <input type="date" value={date} onChange={(event) => onDateChange(event.target.value)} className={inputClasses} />
        </Field>
      </div>

      {selectedSession ? (
        <div className="border border-slate-800 rounded-2xl overflow-hidden">
          <div className="bg-slate-950 px-4 py-3"><h3 className="font-black text-white">{selectedSession.name}</h3><p className="text-xs text-slate-500">{selectedSession.exercises.length} ejercicios</p></div>
          <div className="divide-y divide-slate-800">
            {selectedSession.exercises.map((item, index) => (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-bold text-slate-200"><span className="text-slate-600 mr-2">{index + 1}.</span>{item.exercise}{item.notes && <span className="block ml-6 text-xs font-normal text-amber-300">{item.notes}</span>}</span>
                <span className="text-right text-sm font-mono text-emerald-400">{isCardio(item) ? `Cardio · ${formatCardioMetrics(item) || 'sin objetivo'}` : `${item.targetSets} × ${item.targetReps}`}</span>
              </div>
            ))}
          </div>
        </div>
      ) : <p className="text-sm text-amber-300">Esta rutina aún no tiene sesiones.</p>}

      <div className="flex justify-end">
        <button type="button" onClick={onStart} disabled={isSaving || !selectedSession || selectedSession.exercises.length === 0 || !user.trim() || !date} className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 px-6 py-3 rounded-xl font-black flex items-center justify-center gap-2"><Play size={17} /> Comenzar entrenamiento</button>
      </div>
    </div>
  );
}

function ManualWorkoutBuilder(props) {
  const {
    user, date, dayLabel, exercise, sets, reps, weight, draftEntries,
    availableUsers, exerciseOptions, manualError, isSaving,
    onUserChange, onCreateProfile, onDateChange, onDayLabelChange, onExerciseChange,
    onSetsChange, onRepsChange, onWeightChange, onAddDraftExercise, onAddCardio,
    onRemoveDraftExercise, onClearDraft, onSave,
  } = props;
  const [exerciseType, setExerciseType] = useState('strength');

  return (
    <div className="space-y-5">
      <div className="grid md:grid-cols-3 gap-3">
        <TrainingProfilePicker user={user} users={availableUsers} onUserChange={onUserChange} onCreateProfile={onCreateProfile} />
        <Field label="Fecha" icon={CalendarDays}>
          <input type="date" value={date} onChange={(event) => onDateChange(event.target.value)} className={inputClasses} />
        </Field>
        <Field label="Nombre de la sesión" icon={Dumbbell}>
          <input value={dayLabel} onChange={(event) => onDayLabelChange(event.target.value)} placeholder="Día 1, Push..." className={inputClasses} />
        </Field>
      </div>

      <Field label="Tipo de ejercicio">
        <select value={exerciseType} onChange={(event) => setExerciseType(event.target.value)} className={`${inputClasses} max-w-56`}>
          <option value="strength">Fuerza</option>
          <option value="cardio">Cardio</option>
        </select>
      </Field>
      {exerciseType === 'cardio' ? <CardioForm onSave={onAddCardio} disabled={isSaving} /> : (
        <form onSubmit={onAddDraftExercise} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-4">
          <div>
            <h3 className="font-black text-white">Nuevo ejercicio</h3>
            <p className="text-xs text-slate-500 mt-1">Añade una línea por cada combinación distinta de series, repeticiones y peso.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_7rem_7rem_8rem_auto] gap-3 items-end">
            <Field label="Ejercicio">
              <input list="manual-workout-exercises" value={exercise} onChange={(event) => onExerciseChange(event.target.value)} placeholder="Press banca" className={inputClasses} autoFocus />
              <datalist id="manual-workout-exercises">{exerciseOptions.map((option) => <option key={option} value={option} />)}</datalist>
            </Field>
            <Field label="Series"><input type="number" min="1" step="1" value={sets} onChange={(event) => onSetsChange(event.target.value)} className={inputClasses} /></Field>
            <Field label="Reps"><input type="number" min="1" step="1" value={reps} onChange={(event) => onRepsChange(event.target.value)} className={inputClasses} /></Field>
            <Field label="Peso (kg)"><input type="number" min="0.1" step="0.1" value={weight} onChange={(event) => onWeightChange(event.target.value)} placeholder="60" className={inputClasses} /></Field>
            <button disabled={isSaving} className="h-[46px] px-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-black rounded-xl flex items-center justify-center gap-2"><Plus size={17} /> Añadir</button>
          </div>
        </form>
      )}

      <div className="border border-slate-800 rounded-2xl overflow-hidden">
        <div className="bg-slate-950 px-4 py-3 flex items-center justify-between gap-3">
          <div><h3 className="font-black text-white">Ejercicios preparados</h3><p className="text-xs text-slate-500">{draftEntries.length} registro(s)</p></div>
          {draftEntries.length > 0 && <button type="button" onClick={onClearDraft} className="text-xs font-bold text-slate-500 hover:text-red-300">Vaciar</button>}
        </div>
        {draftEntries.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-600">Añade el primer ejercicio para preparar el entrenamiento.</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {draftEntries.map((entry) => (
              <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-4 bg-slate-900/40">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{entry.exercise}</p>
                  {isCardio(entry)
                    ? <p className="text-sm text-cyan-300">Cardio · {formatCardioMetrics(entry, { pace: true })}</p>
                    : <p className="text-sm text-slate-400"><strong className="text-slate-200">{entry.sets}</strong> series × <strong className="text-slate-200">{entry.reps}</strong> reps × <strong className="text-emerald-400">{entry.weight} kg</strong></p>}
                </div>
                <button type="button" onClick={() => onRemoveDraftExercise(entry.id)} className="p-2 text-slate-500 hover:text-red-300" title="Quitar ejercicio"><Trash2 size={17} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {manualError && <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">{manualError}</p>}
      <div className="flex justify-end">
        <button type="button" onClick={onSave} disabled={isSaving || draftEntries.length === 0} className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 px-6 py-3 rounded-xl font-black flex items-center justify-center gap-2"><Save size={17} /> {isSaving ? 'Guardando...' : 'Guardar entrenamiento'}</button>
      </div>
    </div>
  );
}

function PasteTrainingForm({ value, isSaving, onChange, onSave, preview }) {
  return (
    <div className="space-y-4">
      <textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder="[16/5, 14:26] Masi: ..." className="w-full min-h-48 bg-slate-950 border border-slate-800 rounded-2xl p-4 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50 font-mono" />
      {value.trim() && <div className="rounded-xl bg-slate-950 border border-slate-700 p-4 space-y-2"><p className="font-bold">{preview.entries.length} registros detectados · {preview.duplicates} posibles duplicados · {preview.unrecognized} líneas de entrenamiento no reconocidas</p>{preview.entries.length === 0 && <p className="text-amber-300 text-sm">Revisa el formato: fecha, usuario, ejercicio y series × repeticiones × peso. Para registrar cardio puedes usar el formulario.</p>}<ul className="text-sm text-slate-300 space-y-1 max-h-52 overflow-auto">{preview.entries.map((entry, index) => <li key={index}>{entry.date} · {entry.user} · {entry.exercise}: {isCardio(entry) ? `Cardio · ${formatCardioMetrics(entry)}` : `${entry.sets} × ${entry.reps} × ${entry.weight} kg`}</li>)}</ul></div>}
      <div className="flex justify-end"><button type="button" onClick={onSave} disabled={!preview.entries.length || isSaving} className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 px-5 py-3 rounded-xl font-black flex items-center justify-center gap-2"><Copy size={16} /> Importar registros</button></div>
    </div>
  );
}

function ModeButton({ active, icon, label, onClick }) {
  const Icon = icon;
  return <button type="button" onClick={onClick} className={`grid min-w-0 grid-rows-[1rem_1fr] justify-items-center gap-1 px-0.5 py-2 rounded-lg text-xs leading-tight text-center font-bold sm:flex sm:items-center sm:justify-center sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${active ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}><Icon size={16} className="shrink-0" /><span className="flex min-h-[2lh] min-w-0 items-center justify-center [overflow-wrap:anywhere] sm:min-h-0">{label}</span></button>;
}

function Field({ label, icon, children }) {
  const Icon = icon;
  return <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">{Icon && <Icon size={13} />}{label}</span>{children}</label>;
}

function SaveFeedback({ status, message }) {
  if (status === 'idle' || !message) return null;
  const config = status === 'success'
    ? { icon: CheckCircle2, className: 'text-emerald-400' }
    : status === 'error'
      ? { icon: XCircle, className: 'text-red-400' }
      : { icon: Save, className: 'text-blue-400' };
  const Icon = config.icon;
  return <p className={`text-sm flex items-center gap-2 ${config.className}`}><Icon size={16} /> {message || 'Guardando cifrado...'}</p>;
}

const inputClasses = 'w-full h-[46px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/60';
