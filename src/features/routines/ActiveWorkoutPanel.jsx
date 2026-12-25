import { inputToDisplayDate } from '../../lib/trainingDates.js';
import { Check, ChevronDown, CircleStop, Dumbbell, PanelBottomClose, PanelBottomOpen, Pause, Pencil, Play, Plus, Save, Settings2, SkipForward, Timer, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import useDismissibleDetails from '../../lib/useDismissibleDetails';
import ConfirmationDialog from '../../components/ConfirmationDialog';
import FinishWorkoutDialog from './FinishWorkoutDialog';
import ActiveCardioSection from './ActiveCardioSection';
import RestDurationControls from '../settings/RestDurationControls';
import { formatRestTime } from '../../lib/restTime';
import { normalizeSearchText } from '../../lib/textSearch';
import { canCompleteSet, isValidSetReps, moreWeightReminderKey } from '../../lib/workoutFlow';

export default function ActiveWorkoutPanel({ workout, resumeRequested, floatingHeader, toolbarCollapsed, onToggleToolbar, exerciseOptions, getPreviousWeight, moreWeightReminders, restSeconds, onRestSecondsChange, saveStatus, saveMessage, saveLabel, onWorkoutChange, onSaveProgress, onFinish, onCancel, confirmDeletion }) {
  const [showFinish, setShowFinish] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const exercisesRef = useRef(null);
  useLayoutEffect(() => {
    if (!resumeRequested.current) return;
    resumeRequested.current = false;
    const target = exercisesRef.current.querySelector('[data-pending-set="true"]');
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [resumeRequested]);

  const toolbarId = useId();
  const toolbarToggleLabel = toolbarCollapsed ? 'Expandir barra de entrenamiento' : 'Colapsar barra de entrenamiento';
  const ToolbarToggleIcon = toolbarCollapsed ? PanelBottomOpen : PanelBottomClose;
  const allSets = workout.exercises.flatMap((exercise) => exercise.sets);
  const completedSets = allSets.filter((set) => set.completed).length;
  const completion = allSets.length > 0 ? Math.round((completedSets / allSets.length) * 100) : 0;
  const cardio = workout.cardio ?? [];
  const completedCardio = cardio.filter((activity) => activity.completed).length;
  const rest = workout.restTimer;
  const showRestRow = restSeconds > 0 || Boolean(rest);
  const changeRest = (restTimer) => onWorkoutChange({ ...workout, restTimer });

  const updateSet = (exerciseId, setId, patch, completedAt) => {
    const current = allSets.find((set) => set.id === setId);
    const next = { ...current, ...patch };
    next.completed = next.completed && canCompleteSet(next);
    let restTimer = rest;
    if (completedAt && restSeconds > 0 && !current.completed && next.completed) {
      restTimer = { setId, endsAt: completedAt + restSeconds * 1000 };
    } else if (rest?.setId === setId && !next.completed) {
      restTimer = null;
    }

    onWorkoutChange({
      ...workout,
      restTimer,
      exercises: workout.exercises.map((exercise) => exercise.id === exerciseId
        ? { ...exercise, sets: exercise.sets.map((set) => set.id === setId ? next : set) }
        : exercise),
    });
  };

  const replaceExercises = (exercises) => {
    const keepRest = rest && exercises.some((exercise) => exercise.sets.some((set) => set.id === rest.setId));
    return onWorkoutChange({ ...workout, exercises, restTimer: keepRest ? rest : null });
  };

  const updateExercise = (exerciseId, updater) => replaceExercises(
    workout.exercises.map((exercise) => exercise.id === exerciseId ? updater(exercise) : exercise),
  );

  const removeExercise = async (exercise) => {
    if (!await confirmDeletion({ title: `¿Omitir «${exercise.exercise}»?`, description: 'Se quitará el ejercicio y sus series de esta sesión.', confirmLabel: 'Omitir ejercicio' })) return;
    replaceExercises(workout.exercises.filter((item) => item.id !== exercise.id));
  };

  const confirmDiscard = async () => {
    if (isDiscarding || saveStatus === 'saving') return;
    setIsDiscarding(true);
    try {
      if (await onCancel()) setShowDiscard(false);
    } finally {
      setIsDiscarding(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="view-enter bg-slate-900 border border-slate-800 rounded-3xl shadow-xl">
        <div className={`space-y-4 border-b border-slate-800 p-5 ${floatingHeader ? 'pr-16 md:pr-5' : ''}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 break-words">
              <p className="text-xs font-black uppercase tracking-wider text-fuchsia-400">{workout.routineName}</p>
              <h2 className="text-2xl font-black text-white mt-1">{workout.sessionName}</h2>
              <p className="text-sm text-slate-400 mt-1">{workout.user} · {inputToDisplayDate(workout.date)}</p>
            </div>
          </div>
        </div>

        <div ref={exercisesRef} className="space-y-4 px-2 py-4 min-[400px]:px-4 sm:p-5">
          {workout.exercises.map((exercise, index) => {
            const reminderKey = moreWeightReminderKey(workout.user, exercise.exercise);
            return (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                index={index}
                exerciseOptions={exerciseOptions}
                getPreviousWeight={getPreviousWeight}
                reminderKey={reminderKey}
                reminderWeight={moreWeightReminders[reminderKey]}
                onUpdateSet={(setId, patch, completedAt) => updateSet(exercise.id, setId, patch, completedAt)}
                onUpdateExercise={(updater) => updateExercise(exercise.id, updater)}
                onRemove={() => removeExercise(exercise)}
              />
            );
          })}
        </div>
        <ActiveCardioSection activities={cardio} onChange={(activities) => onWorkoutChange({ ...workout, cardio: activities })} confirmDeletion={confirmDeletion} />
      </section>

      {!toolbarCollapsed && (
        <button type="button" onClick={() => setShowDiscard(true)} disabled={saveStatus === 'saving'} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 font-bold text-white hover:bg-red-600 disabled:opacity-50">
          <Trash2 size={18} /> Descartar sesión
        </button>
      )}

      {showDiscard && (
        <ConfirmationDialog
          title="¿Descartar esta sesión?"
          description="Se eliminará la sesión en curso y se perderá todo lo registrado en ella."
          cancelLabel="Seguir entrenando"
          confirmLabel={isDiscarding ? 'Descartando…' : 'Descartar sesión'}
          onDismiss={() => setShowDiscard(false)}
          onConfirm={confirmDiscard}
          busy={isDiscarding}
          confirmDisabled={saveStatus === 'saving'}
          error={saveStatus === 'error' ? saveMessage : undefined}
        />
      )}

      <div className={`z-20 border border-slate-700 bg-slate-900/95 shadow-2xl backdrop-blur md:bottom-4 ${toolbarCollapsed ? 'fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 rounded-full' : 'sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-1 rounded-2xl px-2 py-2 sm:gap-2 sm:px-3'}`}>
        <div id={toolbarId} className="contents">
          {!toolbarCollapsed && (
            <div className="col-start-1 row-start-1 min-w-0">
              {allSets.length > 0 && <>
                <p className="text-sm text-slate-300"><strong className="text-emerald-300">{completedSets}/{allSets.length}</strong> series completadas ({completion}%)</p>
                <div className="mt-1 h-1.5 max-w-64 overflow-hidden rounded-full bg-slate-950"><div className="h-full origin-left bg-emerald-500 motion-safe:transition-transform" style={{ transform: `scaleX(${completion / 100})` }} /></div>
              </>}
              {(cardio.length > 0 || allSets.length === 0) && <p className="text-sm text-slate-300"><strong className="text-cyan-300">{completedCardio}/{cardio.length}</strong> actividades de cardio</p>}
              {saveStatus !== 'error' && <p role="status" className="mt-1 text-xs text-slate-400">{saveLabel}</p>}
            </div>
          )}
          <div className={toolbarCollapsed ? 'contents' : showRestRow ? 'col-span-4 row-start-2 flex min-w-0 items-center gap-2 border-t border-slate-800 pt-2' : 'col-start-2 row-start-1'}>
            {rest && <RestTimer key={rest.endsAt ?? `paused-${rest.setId}`} rest={rest} onChange={changeRest} compact={toolbarCollapsed} />}
            {!toolbarCollapsed && <RestSettings restSeconds={restSeconds} onRestSecondsChange={onRestSecondsChange} hasTimer={Boolean(rest)} iconOnly={!showRestRow} />}
          </div>
          {!toolbarCollapsed && (
            <>
              <button type="button" onClick={() => setShowFinish(true)} disabled={completedSets === 0 && completedCardio === 0} className="col-start-3 row-start-1 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-2 py-2 text-sm font-black text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 sm:px-3"><CircleStop size={17} /> Finalizar</button>
              {saveStatus === 'error' && (
                <div className="col-span-4 flex items-center justify-between gap-2 border-t border-red-500/25 pt-1">
                  <p role="alert" className="min-w-0 break-words text-xs text-red-300">{saveMessage || 'No se pudo guardar.'}</p>
                  <button type="button" onClick={onSaveProgress} className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-bold text-red-200 hover:bg-red-500/10"><Save size={16} /> Reintentar</button>
                </div>
              )}
            </>
          )}
        </div>
        <button
          type="button"
          aria-expanded={!toolbarCollapsed}
          aria-controls={toolbarId}
          aria-label={toolbarToggleLabel}
          title={toolbarCollapsed && saveStatus === 'error' ? 'Error al guardar. Expande la barra para reintentar.' : toolbarToggleLabel}
          onClick={onToggleToolbar}
          className={`col-start-4 row-start-1 grid size-11 place-items-center text-emerald-300 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 ${toolbarCollapsed ? 'rounded-full' : 'rounded-lg bg-slate-800'}`}
        >
          <ToolbarToggleIcon size={20} aria-hidden="true" className={toolbarCollapsed && saveStatus === 'error' ? 'text-red-300' : undefined} />
        </button>
      </div>
      {showFinish && (
        <FinishWorkoutDialog
          workout={workout}
          completedSets={completedSets}
          totalSets={allSets.length}
          saving={saveStatus === 'saving'}
          saveError={saveStatus === 'error' ? saveMessage : ''}
          onFinish={onFinish}
          onDismiss={() => setShowFinish(false)}
        />
      )}
    </div>
  );
}

function RestSettings({ restSeconds, onRestSecondsChange, hasTimer, iconOnly }) {
  const settingsRef = useDismissibleDetails();
  const compact = hasTimer || iconOnly;
  const RestIcon = hasTimer ? Settings2 : Timer;

  return (
    <details ref={settingsRef} className={`${iconOnly ? '' : 'relative'} ${compact ? 'shrink-0' : 'min-w-0 flex-1'}`}>
      <summary aria-label={compact ? 'Configurar descanso' : undefined} title="Configurar descanso" className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700 ${compact ? 'w-11 justify-center' : 'px-3'}`}>
        <RestIcon size={17} className={compact ? 'shrink-0' : 'shrink-0 text-emerald-300'} />
        {!compact && <>
          Descanso · {formatRestTime(restSeconds)}
          <ChevronDown size={16} className="ml-auto shrink-0" />
        </>}
      </summary>
      <div className="absolute bottom-full right-0 z-10 mb-2 max-h-[45dvh] w-56 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-lg">
        <p className="px-3 pt-2 text-xs text-slate-400">Se aplica al marcar la próxima serie.</p>
        <RestDurationControls
          restSeconds={restSeconds}
          onRestSecondsChange={(seconds) => {
            onRestSecondsChange(seconds);
            settingsRef.current.open = false;
          }}
        />
      </div>
    </details>
  );
}

function RestTimer({ rest, onChange, compact }) {
  const { endsAt, remainingMs, setId } = rest;
  const [now, setNow] = useState(Date.now);
  const seconds = Math.ceil(Math.max(0, endsAt ? endsAt - now : remainingMs) / 1000);
  const finished = seconds === 0;
  const paused = !endsAt;

  useEffect(() => {
    if (paused || finished) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [paused, finished]);

  function togglePause() {
    if (paused) {
      onChange({ setId, endsAt: Date.now() + remainingMs });
    } else {
      onChange({ setId, remainingMs: Math.max(0, endsAt - Date.now()) });
    }
  }

  if (compact) {
    return (
      <>
        <span role="status" className="sr-only">{finished ? 'Descanso terminado' : ''}</span>
        {finished && <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 size-3 rounded-full border-2 border-slate-900 bg-emerald-400" />}
      </>
    );
  }

  return (
    <>
      <Timer size={17} className="shrink-0 text-emerald-300" />
      <div className="min-w-0 flex-1 text-sm text-slate-300">
        {finished ? <span role="status">Descanso terminado</span> : (
          <span>Descanso <strong role="timer" className="ml-1 tabular-nums text-emerald-300">{formatRestTime(seconds)}</strong>{paused && <span className="ml-1 text-xs">En pausa</span>}</span>
        )}
      </div>
      {!finished && (
        <button type="button" onClick={togglePause} aria-label={paused ? 'Reanudar descanso' : 'Pausar descanso'} title={paused ? 'Reanudar descanso' : 'Pausar descanso'} className="grid size-11 shrink-0 place-items-center rounded-lg bg-slate-800 text-slate-200">
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
      <button type="button" onClick={() => onChange(null)} aria-label={finished ? 'Cerrar aviso de descanso' : 'Saltar descanso'} title={finished ? 'Cerrar aviso de descanso' : 'Saltar descanso'} className="grid size-11 shrink-0 place-items-center rounded-lg bg-slate-800 text-slate-200">
        {finished ? <X size={17} /> : <SkipForward size={17} />}
      </button>
    </>
  );
}

const undoWindowMs = 30_000;

function useUndoAvailable(expiresAt) {
  const subscribe = useCallback((notify) => {
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) return () => {};
    const timeout = window.setTimeout(notify, remaining);
    document.addEventListener('visibilitychange', notify);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', notify);
    };
  }, [expiresAt]);

  return useSyncExternalStore(subscribe, () => Date.now() < expiresAt);
}

function ExerciseCard({ exercise, index, exerciseOptions, getPreviousWeight, reminderKey, reminderWeight, onUpdateSet, onUpdateExercise, onRemove }) {
  const [draftName, setDraftName] = useState(null);
  const searchTerm = draftName !== exercise.exercise ? normalizeSearchText(draftName) : '';
  const suggestions = searchTerm
    ? exerciseOptions.filter((option) => normalizeSearchText(option).includes(searchTerm))
    : [];
  const exerciseHeading = useRef(null);
  const collapseKey = `gym-tracker.collapsed-exercise.${exercise.id}`;
  const [expanded, setExpanded] = useState(() => sessionStorage.getItem(collapseKey) !== '1');

  function toggleExpanded() {
    if (expanded) sessionStorage.setItem(collapseKey, '1');
    else sessionStorage.removeItem(collapseKey);
    setExpanded(!expanded);
  }

  const { deletedSet } = exercise;
  const canUndo = useUndoAvailable(deletedSet?.expiresAt ?? 0);
  const undoButton = useRef(null);
  const detailsId = useId();
  const dismissedReminderKeys = exercise.dismissMoreWeightReminder === true
    ? [reminderKey]
    : exercise.dismissMoreWeightReminder || [];
  const showReminder = reminderWeight != null && !dismissedReminderKeys.includes(reminderKey);
  const completed = exercise.sets.filter((set) => set.completed).length;
  const allSetsCompleted = completed > 0 && completed === exercise.sets.length;
  const closeNameEditor = () => {
    setDraftName(null);
    exerciseHeading.current.focus({ preventScroll: true });
  };
  const saveName = (name) => {
    if (!name) return;
    if (name !== exercise.exercise) {
      const previousWeight = getPreviousWeight(name);
      const weight = previousWeight == null ? '' : String(previousWeight);
      const updatePendingWeight = (set) => set.completed ? set : { ...set, weight };
      const updated = onUpdateExercise((current) => ({
        ...current,
        exercise: name,
        previousWeight,
        notes: '',
        sets: current.sets.map(updatePendingWeight),
        deletedSet: current.deletedSet && {
          ...current.deletedSet,
          set: updatePendingWeight(current.deletedSet.set),
        },
        moreWeightNextTime: false,
        dismissMoreWeightReminder: dismissedReminderKeys,
      }));
      if (!updated) return;
    }
    closeNameEditor();
  };
  const submitName = (event) => {
    event.preventDefault();
    const name = draftName.trim();
    const registeredName = exerciseOptions.includes(name)
      ? name
      : exerciseOptions.find((option) => option.localeCompare(name, 'es', { sensitivity: 'accent' }) === 0);
    saveName(registeredName ?? name);
  };

  const applyToPending = (event, field) => {
    event.preventDefault();
    const input = event.currentTarget.elements.valueToApply;
    if (!input.checkValidity()) return;
    const value = input.value;
    onUpdateExercise((current) => ({
      ...current,
      sets: current.sets.map((set) => set.completed ? set : { ...set, [field]: value }),
    }));
  };

  const addSet = () => {
    const previous = exercise.sets[exercise.sets.length - 1];
    onUpdateExercise((current) => ({
      ...current,
      sets: [...current.sets, {
        id: crypto.randomUUID(),
        number: current.sets.length + 1,
        targetReps: previous?.targetReps || 10,
        actualReps: previous?.actualReps || previous?.targetReps || 10,
        weight: previous?.weight || '',
        completed: false,
      }],
    }));
  };

  const visibleSets = [...exercise.sets];
  if (canUndo) visibleSets.splice(deletedSet.index, 0, deletedSet.set);

  const removeSet = (set) => {
    const removed = onUpdateExercise((current) => ({
      ...current,
      deletedSet: { set, index: current.sets.findIndex((item) => item.id === set.id), expiresAt: Date.now() + undoWindowMs },
      sets: current.sets.filter((item) => item.id !== set.id).map(renumberSet),
    }));
    if (removed) requestAnimationFrame(() => undoButton.current?.focus({ preventScroll: true }));
  };

  const undoRemoveSet = (event) => {
    if (Date.now() >= deletedSet.expiresAt) return;
    const restored = onUpdateExercise((current) => {
      const sets = [...current.sets];
      sets.splice(deletedSet.index, 0, deletedSet.set);
      return { ...current, deletedSet: null, sets: sets.map(renumberSet) };
    });
    if (restored) {
      event.currentTarget.parentElement.focus({ preventScroll: true });
    }
  };

  return (
    <article className={`bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden ${allSetsCompleted ? '[&>*]:bg-emerald-500/[0.12]' : ''}`}>
      <div className="flex items-center gap-1 px-3 py-2">
        <h3 className="min-w-0 flex-1">
          <button
            ref={exerciseHeading}
            type="button"
            aria-expanded={expanded}
            aria-controls={detailsId}
            data-pending-set={!expanded && completed < exercise.sets.length || undefined}
            onClick={toggleExpanded}
            className={`flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left ${allSetsCompleted ? 'hover:bg-emerald-500/15' : 'hover:bg-slate-800'}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-black text-slate-400">EJERCICIO {index + 1}</span>
              <span className="block break-words text-lg font-black text-white">{exercise.exercise}</span>
              <span className="block text-xs text-emerald-400">{completed}/{exercise.sets.length} series</span>
            </span>
            <ChevronDown size={18} aria-hidden="true" className={`motion-safe:transition-transform shrink-0 text-slate-400 ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </h3>
        {expanded && (
          <>
            {draftName === null && (
              <button type="button" aria-label={`Editar nombre de ${exercise.exercise}`} title="Editar nombre" onClick={() => setDraftName(exercise.exercise)} className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white">
                <Pencil size={15} />
              </button>
            )}
            <button type="button" onClick={onRemove} aria-label="Omitir ejercicio" title="Omitir ejercicio" className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-500/10 hover:text-red-300">
              <Trash2 size={17} />
            </button>
          </>
        )}
      </div>

      <div id={detailsId} hidden={!expanded} className="border-t border-slate-800">
        {draftName !== null && (
          <form className="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1 px-4 py-2" onSubmit={submitName} onKeyDown={(event) => {
            if (event.key === 'Escape') closeNameEditor();
          }}>
            <input autoFocus type="text" aria-label="Nombre del ejercicio" value={draftName} onChange={(event) => setDraftName(event.target.value)} className={`${setInputClasses} ${neutralInputColors}`} />
            <button type="submit" disabled={!draftName.trim()} aria-label="Guardar nombre" title="Guardar nombre" className="grid size-11 place-items-center rounded-lg bg-slate-800 text-emerald-300 disabled:opacity-40"><Check size={18} /></button>
            <button type="button" onClick={closeNameEditor} aria-label="Cancelar edición del nombre" title="Cancelar" className="grid size-11 place-items-center rounded-lg text-slate-400 hover:bg-slate-800"><X size={18} /></button>
            {suggestions.length > 0 && (
              <ul aria-label="Ejercicios registrados" className="col-span-full max-h-44 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 p-1">
                {suggestions.map((name) => (
                  <li key={name}>
                    <button type="button" onClick={() => saveName(name)} className="min-h-11 w-full break-words rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 focus-visible:bg-slate-800">
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        )}
        {(exercise.notes || exercise.previousWeight != null || showReminder) && (
          <div className="space-y-1 border-b border-slate-800 px-4 py-2">
            {exercise.notes && <p className="text-xs text-amber-300">{exercise.notes}</p>}
            {exercise.previousWeight != null && <p className="text-xs text-slate-400">Último peso registrado: {exercise.previousWeight} kg</p>}
            {showReminder && (
              <div className="flex flex-wrap items-center gap-x-2 text-xs">
                <p className="text-emerald-300">Pendiente: probar más peso que {reminderWeight} kg</p>
                <button type="button" onClick={() => onUpdateExercise((current) => ({ ...current, dismissMoreWeightReminder: [...dismissedReminderKeys, reminderKey] }))} className="py-2 text-slate-400 underline hover:text-white">Quitar aviso</button>
              </div>
            )}
          </div>
        )}
        <div>
          <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1.5fr)_2.75rem_2.75rem] sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_4rem_2.75rem] gap-x-1 px-2 py-2 text-xs font-semibold text-slate-300 sm:gap-x-2 sm:px-3"><span className="text-center">Serie</span><span className="text-center">Reps</span><span className="text-center">Peso kg</span><span className="text-center">Hecha</span></div>
          {visibleSets.map((set) => {
            if (set === deletedSet?.set) {
              return (
                <div key={set.id} tabIndex={-1} className="flex items-center justify-between gap-2 border-t border-slate-800 px-3 py-2 text-sm">
                  <span role="status" className="text-slate-300">Serie {set.number} eliminada</span>
                  <button type="button" ref={undoButton} onClick={undoRemoveSet} className="min-h-11 rounded-lg px-3 font-bold text-emerald-300 hover:bg-slate-800">Deshacer</button>
                </div>
              );
            }
            const canComplete = canCompleteSet(set);
            const invalidReps = String(set.actualReps ?? '') !== '' && !isValidSetReps(set.actualReps);
            return (
              <div key={set.id} role="group" aria-label={`Serie ${set.number} de ${exercise.exercise}`} tabIndex={-1} data-pending-set={!set.completed} className={`focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-emerald-400 grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1.5fr)_2.75rem_2.75rem] sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_4rem_2.75rem] gap-x-1 gap-y-1 items-center px-2 py-3 sm:gap-x-2 sm:px-3 border-t border-slate-800/70 ${set.completed && !allSetsCompleted ? 'bg-emerald-500/[0.06]' : ''}`}>
                <span className="text-center font-black tabular-nums text-white">{set.number}</span>
                <input aria-invalid={invalidReps} aria-describedby={`set-target-${set.id}`} aria-label={`Repeticiones serie ${set.number} de ${exercise.exercise}`} inputMode="numeric" type="number" min="1" step="1" value={set.actualReps} onChange={(event) => onUpdateSet(set.id, { actualReps: event.target.value })} className={`${numericSetInputClasses} ${neutralInputColors}`} />
                <input aria-label={`Peso serie ${set.number} de ${exercise.exercise}`} inputMode="decimal" type="number" min="0.1" step="0.1" value={set.weight} onChange={(event) => onUpdateSet(set.id, { weight: event.target.value })} className={`${numericSetInputClasses} ${weightInputColors}`} />
                <div className="flex justify-center"><button type="button" onClick={() => onUpdateSet(set.id, { completed: !set.completed }, Date.now())} disabled={!canComplete && !set.completed} aria-pressed={set.completed} className={`w-11 h-11 rounded-xl border flex items-center justify-center motion-safe:transition-colors ${set.completed ? 'bg-emerald-500 border-emerald-400 text-slate-950' : canComplete ? 'bg-slate-900 border-slate-700 text-slate-500 hover:border-emerald-500' : 'bg-slate-900 border-slate-800 text-slate-700 opacity-40'}`} aria-label={`Marcar serie ${set.number} de ${exercise.exercise}`}><Check size={20} strokeWidth={3} className={`set-check ${set.completed ? 'scale-100' : 'scale-75'}`} /></button></div>
                <button type="button" onClick={() => removeSet(set)} disabled={exercise.sets.length <= 1} aria-label={`Eliminar serie ${set.number} de ${exercise.exercise}`} className="grid size-11 place-items-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-300 disabled:invisible"><Trash2 size={16} /></button>
                <span id={`set-target-${set.id}`} className={`col-span-2 col-start-2 row-start-2 text-xs tabular-nums ${invalidReps ? 'text-red-300' : 'text-slate-400'}`}>{invalidReps ? 'Reps sin decimales, mínimo 1' : `Objetivo: ${set.targetReps}`}</span>
              </div>
            );
          })}
        </div>
        <button type="button" onClick={addSet} className="w-full border-t border-slate-800 py-3 text-sm font-bold text-slate-500 hover:text-emerald-400 hover:bg-slate-900 flex items-center justify-center gap-2"><Plus size={15} /> Añadir serie</button>
        <details className="group border-t border-slate-800">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-bold text-slate-300">
            Ajustar pendientes <ChevronDown size={16} className="motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div key={exercise.exercise} className="grid gap-2 px-3 pb-3 sm:grid-cols-2">
            <PendingSetsField label="Reps" buttonLabel="Aplicar repeticiones a pendientes" min="1" step="1" inputMode="numeric" defaultValue={exercise.sets.find((set) => isValidSetReps(set.actualReps))?.actualReps ?? ''} onSubmit={(event) => applyToPending(event, 'actualReps')} />
            <PendingSetsField label="Peso kg" inputColors={weightInputColors} buttonLabel="Aplicar peso a pendientes" min="0.1" step="0.1" inputMode="decimal" defaultValue={exercise.sets.find((set) => set.weight)?.weight || ''} onSubmit={(event) => applyToPending(event, 'weight')} />
          </div>
        </details>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 border-t border-slate-800 px-3 py-2 text-sm text-slate-300">
          <input type="checkbox" checked={Boolean(exercise.moreWeightNextTime)} onChange={(event) => {
            const moreWeightNextTime = event.target.checked;
            onUpdateExercise((current) => ({ ...current, moreWeightNextTime }));
          }} className="size-4 shrink-0 accent-emerald-500" />
          Más peso la siguiente vez
        </label>
      </div>
    </article>
  );
}

function renumberSet(set, index) {
  return { ...set, number: index + 1 };
}

function PendingSetsField({ label, inputColors = neutralInputColors, buttonLabel, min, step, inputMode, defaultValue, onSubmit }) {
  return (
    <form className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-end gap-2" onSubmit={onSubmit}>
      <label className="grid gap-1 text-xs font-bold text-slate-300">
        {label}
        <input name="valueToApply" type="number" required min={min} step={step} inputMode={inputMode} defaultValue={defaultValue} className={`w-full min-w-0 min-h-11 border rounded-lg px-3 text-sm font-normal text-white ${inputColors}`} />
      </label>
      <button type="submit" aria-label={buttonLabel} className="min-h-11 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-black text-slate-200">Aplicar a pendientes</button>
    </form>
  );
}

const setInputClasses = 'w-full min-w-0 h-11 border rounded-lg px-2 text-white focus:outline-none focus:border-emerald-500';

const numericSetInputClasses = `${setInputClasses} text-center tabular-nums max-sm:px-1 max-sm:[appearance:textfield] max-sm:[&::-webkit-inner-spin-button]:appearance-none`;

const neutralInputColors = 'bg-slate-900 border-slate-700';
const weightInputColors = 'bg-emerald-500/10 border-emerald-500/25';
