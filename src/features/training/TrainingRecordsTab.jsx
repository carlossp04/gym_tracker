import { parseTrainingDate, parseDateInput, formatDateInput, formatDisplayDate, isValidTrainingDate } from '../../lib/trainingDates.js';
import { Fragment, useMemo, useState, useSyncExternalStore } from 'react';
import { CalendarDays, ChevronDown, FilterX, ListX, Pencil, Search, SquarePen, Trash2, X } from 'lucide-react';
import { normalizeSearchText } from '../../lib/textSearch';
import useDraftField from '../../lib/useDraftField';
import { formatCardioMetrics, isCardio } from '../../lib/cardio';

const ALL_OPTIONS = 'Todos';
const WORKOUTS_PER_PAGE = 20;
const DESKTOP_MEDIA_QUERY = '(min-width: 768px)'; // Tailwind md

function subscribeToDesktopViewport(onChange) {
  const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mediaQuery.addEventListener('change', onChange);
  return () => mediaQuery.removeEventListener('change', onChange);
}

function getIsDesktopViewport() {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

export default function TrainingRecordsTab({
  canEdit = false,
  trainingEntries,
  focusedWorkout,
  onOpenTrainingEdit,
  onOpenBulkTrainingEdit,
  onDeleteTrainingEntry,
  onDeleteWorkoutExercise,
  onDeleteSelectedTrainingEntries,
  drafts, onDraftChange, onRepeatWorkout, onSaveAsRoutine, onViewSummary, isSaving,
}) {
  const [savedFilters, setSavedFilters] = useDraftField(drafts, onDraftChange, 'historyFilters', () => ({ ...getInitialFilters(null), user: drafts.profile || ALL_OPTIONS }));
  const [focusedFilters, setFocusedFilters] = useState(() => getInitialFilters(focusedWorkout));
  const filters = focusedWorkout ? focusedFilters : savedFilters;
  const setFilters = focusedWorkout ? setFocusedFilters : setSavedFilters;
  const focusedGroupKey = focusedWorkout?.workoutKey ?? (focusedWorkout?.dayLabel ? getWorkoutKey(focusedWorkout) : null);
  const [expandedWorkouts, setExpandedWorkouts] = useState(() => new Set(focusedGroupKey ? [focusedGroupKey] : []));
  const [selectedEntryIds, setSelectedEntryIds] = useState([]);
  const [workoutLimit, setWorkoutLimit] = useState(WORKOUTS_PER_PAGE);
  const isDesktop = useSyncExternalStore(subscribeToDesktopViewport, getIsDesktopViewport);

  const [showFilters, setShowFilters] = useState(false);
  const activeFilterCount = [filters.user, filters.exercise, filters.fromDate, filters.toDate].filter((value) => value && value !== ALL_OPTIONS).length;

  const users = useMemo(
    () => [ALL_OPTIONS, ...new Set(trainingEntries.map((entry) => entry.user).sort())],
    [trainingEntries],
  );

  const exercises = useMemo(
    () => [ALL_OPTIONS, ...new Set(trainingEntries.map((entry) => entry.exercise).sort())],
    [trainingEntries],
  );

  const filteredEntries = useMemo(() => {
    const searchTerm = normalizeSearchText(filters.search);
    const fromDate = filters.fromDate ? parseDateInput(filters.fromDate) : null;
    const toDate = filters.toDate ? parseDateInput(filters.toDate) : null;

    return trainingEntries.filter((entry) => {
      const entryDate = parseTrainingDate(entry.date);
      const matchesSearch = !searchTerm || [entry.user, entry.exercise, entry.dayLabel, entry.date]
        .some((value) => normalizeSearchText(value).includes(searchTerm));
      const matchesUser = filters.user === ALL_OPTIONS || entry.user === filters.user;
      const matchesExercise = filters.exercise === ALL_OPTIONS || entry.exercise === filters.exercise;
      const matchesFromDate = !fromDate || entryDate >= fromDate;
      const matchesToDate = !toDate || entryDate <= toDate;

      return matchesSearch && matchesUser && matchesExercise && matchesFromDate && matchesToDate;
    });
  }, [filters, trainingEntries]);

  const fullWorkoutEntries = useMemo(
    () => new Map(groupEntriesByWorkout(trainingEntries).map((group) => [group.key, group.entries])),
    [trainingEntries],
  );
  const groupedEntries = useMemo(() => groupEntriesByWorkout(filteredEntries), [filteredEntries]);
  const focusedGroupIndex = groupedEntries.findIndex((group) => group.key === focusedGroupKey);
  const displayedGroups = groupedEntries.slice(0, Math.max(workoutLimit, focusedGroupIndex + 1));
  const sessionCount = groupedEntries.reduce((sum, group) => sum + new Set(group.entries.map((entry) => entry.workoutId)).size, 0);
  const filteredEntryIds = useMemo(() => new Set(filteredEntries.map((entry) => entry.id)), [filteredEntries]);
  const selectedEntryIdSet = useMemo(() => new Set(selectedEntryIds), [selectedEntryIds]);
  const selectedEntries = useMemo(
    () => (canEdit ? trainingEntries.filter((entry) => selectedEntryIdSet.has(entry.id)) : []),
    [canEdit, trainingEntries, selectedEntryIdSet],
  );
  const filteredSelectedCount = selectedEntries.filter((entry) => filteredEntryIds.has(entry.id)).length;
  const hiddenSelectedCount = selectedEntries.length - filteredSelectedCount;
  const hasActiveFilters = Object.values(filters).some((value) => value && value !== ALL_OPTIONS);
  const allFilteredSelected = filteredEntries.length > 0 && filteredSelectedCount === filteredEntries.length;

  const toggleWorkout = (key) => {
    setExpandedWorkouts((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const updateFilter = (key, value) => {
    setWorkoutLimit(WORKOUTS_PER_PAGE);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const clearFilters = () => {
    setWorkoutLimit(WORKOUTS_PER_PAGE);
    setFilters({
      search: '',
      user: ALL_OPTIONS,
      exercise: ALL_OPTIONS,
      fromDate: '',
      toDate: '',
    });
  };

  const toggleEntrySelection = (entryId) => {
    if (!canEdit) return;

    setSelectedEntryIds((current) =>
      current.includes(entryId)
        ? current.filter((id) => id !== entryId)
        : [...current, entryId],
    );
  };

  const setEntriesSelected = (entries, checked) => {
    if (!canEdit) return;

    setSelectedEntryIds((current) => {
      const nextSelection = new Set(current);
      entries.forEach(({ id }) => {
        if (checked) nextSelection.add(id);
        else nextSelection.delete(id);
      });
      return [...nextSelection];
    });
  };

  const toggleAllFiltered = () => {
    setEntriesSelected(filteredEntries, !allFilteredSelected);
  };

  const clearSelection = () => {
    setSelectedEntryIds([]);
  };

  const openBulkEdit = () => {
    if (!canEdit || selectedEntries.length === 0) return;
    onOpenBulkTrainingEdit(selectedEntries);
    clearSelection();
  };

  const deleteSelected = () => {
    if (!canEdit || selectedEntries.length === 0) return;
    onDeleteSelectedTrainingEntries(selectedEntries);
  };

  return (
    <div className="view-enter space-y-6">
      <section className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="space-y-3 border-b border-slate-800 p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 lg:flex-1">
              <h2 className="text-lg font-bold text-white">Sesiones</h2>
              <p className="text-sm tabular-nums text-slate-400">
                {sessionCount} {sessionCount === 1 ? 'sesión' : 'sesiones'} · {workoutContentsLabel(filteredEntries)}
              </p>
            </div>
            {canEdit && selectedEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-3 py-1">
                  {selectedEntries.length} seleccionados
                  {hiddenSelectedCount > 0 && ` · ${hiddenSelectedCount} fuera de los filtros`}
                </span>
                <button
                  onClick={openBulkEdit}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-2"
                >
                  <SquarePen size={14} /> Editar selección
                </button>
                <button
                  onClick={deleteSelected}
                  className="bg-red-500 hover:bg-red-400 text-white px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-2"
                >
                  <Trash2 size={14} /> Eliminar selección
                </button>
                <button
                  onClick={clearSelection}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded-lg"
                  title="Limpiar selección"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_0.8fr_0.8fr_auto]">
            <label className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={filters.search}
                onChange={(event) => updateFilter('search', event.target.value)}
                aria-label="Buscar registros"
                placeholder="Buscar ejercicio, usuario, día..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50"
              />
            </label>

            <button type="button" aria-expanded={showFilters} aria-controls="record-filters" onClick={() => setShowFilters((open) => !open)} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-800 px-3 text-sm font-bold text-slate-200 md:hidden">
              Filtros{activeFilterCount > 0 && ` (${activeFilterCount})`}
              <ChevronDown size={16} className={showFilters ? 'rotate-180' : ''} />
            </button>

            <div id="record-filters" className={`col-span-2 min-w-0 grid-cols-1 gap-3 md:contents ${showFilters ? 'grid' : 'hidden'}`}>
              <select
                value={filters.user}
                onChange={(event) => updateFilter('user', event.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-emerald-500/50"
              >
                {users.map((user) => <option key={user} value={user}>{user === ALL_OPTIONS ? 'Todos los usuarios' : user}</option>)}
              </select>

              <select
                value={filters.exercise}
                onChange={(event) => updateFilter('exercise', event.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-emerald-500/50"
              >
                {exercises.map((exercise) => <option key={exercise} value={exercise}>{exercise === ALL_OPTIONS ? 'Todos los ejercicios' : exercise}</option>)}
              </select>

              <label className="relative">
                <span className="absolute left-10 top-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Desde</span>
                <CalendarDays size={16} className="absolute left-3 top-1/2 translate-y-0 text-slate-500" />
                <input
                  type="date"
                  value={filters.fromDate}
                  onChange={(event) => updateFilter('fromDate', event.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 pt-6 pb-2 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                  aria-label="Fecha desde"
                />
              </label>

              <label className="relative">
                <span className="absolute left-10 top-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Hasta</span>
                <CalendarDays size={16} className="absolute left-3 top-1/2 translate-y-0 text-slate-500" />
                <input
                  type="date"
                  value={filters.toDate}
                  onChange={(event) => updateFilter('toDate', event.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 pt-6 pb-2 text-sm text-white focus:outline-none focus:border-emerald-500/50"
                  aria-label="Fecha hasta"
                />
              </label>

              <button
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                className="bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-700 disabled:cursor-not-allowed text-slate-300 px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                title="Limpiar filtros"
              >
                <FilterX size={16} /> Limpiar
              </button>
            </div>
          </div>
        </div>

        <div className="md:max-h-[70dvh] md:overflow-auto">
          {isDesktop ? (
            <table className="w-full text-left min-w-[860px]">
              <thead className="sticky top-0 z-10 bg-slate-950 text-slate-500 uppercase text-xs tracking-wider font-bold shadow-lg shadow-slate-950/30">
                <tr>
                  {canEdit && (
                    <th className="p-4 text-center w-12">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleAllFiltered}
                        aria-label="Seleccionar todos los resultados filtrados"
                        className="h-4 w-4 accent-emerald-500"
                      />
                    </th>
                  )}
                  <th className="p-4">Fecha</th>
                  <th className="p-4">Usuario</th>
                  <th className="p-4">Ejercicio</th>
                  <th className="p-4 text-right">Series</th>
                  <th className="p-4 text-right">Reps</th>
                  <th className="p-4 text-right">Kg</th>
                  <th className="p-4 text-right">1RM</th>
                  {canEdit && <th className="p-4 text-center">Acciones</th>}
                </tr>
              </thead>
              <tbody className="text-sm">
                {displayedGroups.map((group, groupIndex) => (
                  <WorkoutGroup
                    onRepeatWorkout={onRepeatWorkout}
                    onSaveAsRoutine={onSaveAsRoutine}
                    onViewSummary={onViewSummary}
                    isSaving={isSaving}
                    key={group.key}
                    canEdit={canEdit}
                    group={group}
                    workoutEntries={fullWorkoutEntries.get(group.key)}
                    groupIndex={groupIndex}
                    isFocused={focusedGroupKey === group.key}
                    isExpanded={expandedWorkouts.has(group.key)}
                    onToggle={() => toggleWorkout(group.key)}
                    onOpenTrainingEdit={onOpenTrainingEdit}
                    onDeleteTrainingEntry={onDeleteTrainingEntry}
                    onDeleteWorkoutExercise={onDeleteWorkoutExercise}
                    selectedEntryIdSet={selectedEntryIdSet}
                    onToggleEntrySelection={toggleEntrySelection}
                    onSetEntriesSelected={setEntriesSelected}
                  />
                ))}
                {groupedEntries.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 9 : 7} className="p-10 text-center text-slate-500">
                      Sin registros con esos filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <div className="divide-y divide-slate-800">
              {displayedGroups.map((group) => (
                <section key={group.key} className="space-y-3 p-4 first:bg-emerald-500/[0.04]">
                  <div className="flex items-center gap-3">
                    {canEdit && <WorkoutCheckbox group={group} entries={fullWorkoutEntries.get(group.key)} selectedIds={selectedEntryIdSet} onChange={setEntriesSelected} />}
                    <h3 className="min-w-0 flex-1">
                      <WorkoutToggle expanded={expandedWorkouts.has(group.key)} onToggle={() => toggleWorkout(group.key)} className="w-full gap-3">
                        <span className="min-w-0">
                          <span className="block break-words text-lg font-bold text-emerald-300">{group.dayLabel}</span>
                          <span className="block text-sm font-normal text-slate-400">{group.date} · {group.user} · {workoutContentsLabel(group.entries)}</span>
                        </span>
                      </WorkoutToggle>
                    </h3>
                  </div>
                  {expandedWorkouts.has(group.key) && (
                    <div className="space-y-3">
                      <WorkoutActions entries={fullWorkoutEntries.get(group.key)} isSaving={isSaving} onRepeat={onRepeatWorkout} onSaveAsRoutine={onSaveAsRoutine} onViewSummary={onViewSummary} />
                      {[...groupEntriesByExercise(group.entries.filter((entry) => !isCardio(entry)))].map(([exercise, entries]) => {
                        const rows = entries.map((entry) => (
                          <div key={entry.id} className="rounded-xl bg-slate-950 p-3 flex items-center gap-3">
                            {canEdit && <input type="checkbox" checked={selectedEntryIdSet.has(entry.id)} onChange={() => toggleEntrySelection(entry.id)} aria-label={`Seleccionar ${entry.exercise}`} className="h-5 w-5 accent-emerald-500" />}
                            <div className="flex-1 min-w-0">
                              {entries.length === 1 && <p className="font-bold break-words">{entry.exercise}</p>}
                              <p className="text-sm text-slate-300">{entry.sets} × {entry.reps} · <span className="text-emerald-300">{entry.weight} kg</span></p>
                            </div>
                            {canEdit && (
                              <div className="flex">
                                <button type="button" aria-label={`Editar ${entry.exercise}`} onClick={() => onOpenTrainingEdit(entry)} className="p-3 text-slate-300"><Pencil size={18} /></button>
                                <button type="button" aria-label={`Eliminar ${entry.exercise}`} onClick={() => onDeleteTrainingEntry(entry)} className="p-3 text-red-300"><Trash2 size={18} /></button>
                              </div>
                            )}
                          </div>
                        ));
                        if (entries.length === 1) return rows[0];

                        return (
                          <details key={exercise} className="group rounded-xl bg-slate-950">
                            <summary className="flex cursor-pointer list-none items-center gap-2 p-3">
                              <ChevronDown size={16} className="shrink-0 text-slate-400 motion-safe:transition-transform group-open:rotate-180" />
                              <span className="min-w-0 flex-1 break-words font-bold">{exercise}</span>
                              <span className="max-w-[50%] text-right text-xs text-slate-400">{exerciseSummary(entries)}</span>
                            </summary>
                            <div className="divide-y divide-slate-800 border-t border-slate-800">{rows}</div>
                          </details>
                        );
                      })}
                      <CardioRecords entries={group.entries.filter(isCardio)} canEdit={canEdit} selectedIds={selectedEntryIdSet} onToggleSelection={toggleEntrySelection} onEdit={onOpenTrainingEdit} onDelete={onDeleteTrainingEntry} />
                    </div>
                  )}
                </section>
              ))}
              {groupedEntries.length === 0 && <p className="p-6 text-slate-400">Sin registros con esos filtros.</p>}
            </div>
          )}
          {displayedGroups.length < groupedEntries.length && (
            <div className="border-t border-slate-800 p-4 text-center">
              <button
                type="button"
                onClick={() => setWorkoutLimit(displayedGroups.length + WORKOUTS_PER_PAGE)}
                className="min-h-11 rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200 hover:bg-slate-700"
              >
                Cargar más
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function WorkoutGroup({
  canEdit,
  group,
  workoutEntries,
  groupIndex,
  isFocused,
  isExpanded,
  onToggle,
  onOpenTrainingEdit,
  onDeleteTrainingEntry,
  onDeleteWorkoutExercise,
  selectedEntryIdSet,
  onToggleEntrySelection,
  onSetEntriesSelected,
  onRepeatWorkout, onSaveAsRoutine, onViewSummary, isSaving,
}) {
  const stripeClass = groupIndex % 2 === 0 ? 'border-l-4 border-l-emerald-500/80' : 'border-l-4 border-l-cyan-500/80';
  const rowBgClass = groupIndex % 2 === 0 ? 'bg-emerald-500/[0.03]' : 'bg-cyan-500/[0.03]';
  const headerBgClass = isFocused
    ? 'bg-amber-400/15 text-amber-200 ring-2 ring-inset ring-amber-400/60'
    : groupIndex % 2 === 0 ? 'bg-emerald-500/10 text-emerald-200' : 'bg-cyan-500/10 text-cyan-200';
  const strength = group.entries.filter((entry) => !isCardio(entry));
  const cardio = group.entries.filter(isCardio);
  const totalVolume = Math.round(strength.reduce((sum, entry) => sum + entry.sets * entry.reps * entry.weight, 0));
  const entriesByExercise = isExpanded ? groupEntriesByExercise(strength) : [];
  const [expandedExercises, setExpandedExercises] = useState({});

  function toggleExercise(exercise) {
    setExpandedExercises((current) => ({ ...current, [exercise]: !Object.hasOwn(current, exercise) || !current[exercise] }));
  }

  return (
    <>
      <tr className={`${headerBgClass} ${stripeClass}`}>
        <td colSpan={canEdit ? 9 : 7} className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-bold">
              {canEdit && <WorkoutCheckbox group={group} entries={workoutEntries} selectedIds={selectedEntryIdSet} onChange={onSetEntriesSelected} />}
              <WorkoutToggle expanded={isExpanded} onToggle={onToggle} className="gap-2">
                <span>{group.date} · {group.user} · {group.dayLabel}</span>
              </WorkoutToggle>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-400">
              <span className="bg-slate-950/70 border border-slate-800 rounded-full px-2 py-1">{workoutContentsLabel(group.entries)}</span>
              {strength.length > 0 && <span className="bg-slate-950/70 border border-slate-800 rounded-full px-2 py-1">{totalVolume} kg vol</span>}
            </div>
            {isExpanded && <WorkoutActions entries={workoutEntries} isSaving={isSaving} onRepeat={onRepeatWorkout} onSaveAsRoutine={onSaveAsRoutine} onViewSummary={onViewSummary} />}
          </div>
        </td>
      </tr>
      {[...entriesByExercise].map(([exercise, entries]) => {
        const hasMultipleEntries = entries.length > 1;
        const isExerciseExpanded = Object.hasOwn(expandedExercises, exercise) && expandedExercises[exercise];
        return (
          <Fragment key={exercise}>
            {hasMultipleEntries && (
              <tr className={`${rowBgClass} ${stripeClass} border-t border-slate-800/50`}>
                <td colSpan={canEdit ? 9 : 7}>
                  <button type="button" aria-expanded={isExerciseExpanded} onClick={() => toggleExercise(exercise)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-800/40">
                    <ChevronDown size={16} className={`shrink-0 text-slate-400 ${isExerciseExpanded ? 'rotate-180' : ''}`} />
                    <span className="font-bold text-white">{exercise}</span>
                    <span className="ml-auto text-slate-400">{exerciseSummary(entries)}</span>
                  </button>
                </td>
              </tr>
            )}
            {(!hasMultipleEntries || isExerciseExpanded) && entries.map((entry) => {
              const isSelected = canEdit && selectedEntryIdSet.has(entry.id);
              return (
                <tr
                  key={entry.id}
                  className={`${isSelected ? 'bg-emerald-500/10' : rowBgClass} ${stripeClass} hover:bg-slate-800/40 transition-colors border-t border-slate-800/50`}
                >
                  {canEdit && (
                    <td className="p-4 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleEntrySelection(entry.id)}
                        aria-label={`Seleccionar ${entry.exercise}`}
                        className="h-4 w-4 accent-emerald-500"
                      />
                    </td>
                  )}
                  <td className="p-4 text-slate-400 font-mono whitespace-nowrap">{entry.date}</td>
                  <td className="p-4 text-slate-300 font-bold whitespace-nowrap">{entry.user}</td>
                  <td className="p-4 text-white font-bold max-w-[260px] truncate" title={entry.exercise}>{entry.exercise}</td>
                  <td className="p-4 text-right text-slate-300">{entry.sets}</td>
                  <td className="p-4 text-right text-slate-300">{entry.reps}</td>
                  <td className="p-4 text-right text-emerald-400 font-black">{entry.weight}</td>
                  <td className="p-4 text-right text-slate-300">{entry.oneRepMax} kg</td>
                  {canEdit && (
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onOpenTrainingEdit(entry)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-500 hover:text-white transition-colors"
                          title="Editar registro"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => onDeleteTrainingEntry(entry)}
                          className="p-2 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-300 transition-colors"
                          title="Eliminar registro"
                        >
                          <Trash2 size={16} />
                        </button>
                        <button
                          onClick={() => onDeleteWorkoutExercise(entries)}
                          className="p-2 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-300 transition-colors"
                          title="Eliminar este ejercicio del día"
                        >
                          <ListX size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </Fragment>
        );
      })}
      {isExpanded && cardio.length > 0 && (
        <tr className={`${rowBgClass} ${stripeClass} border-t border-slate-800/50`}>
          <td colSpan={canEdit ? 9 : 7} className="p-4">
            <CardioRecords entries={cardio} canEdit={canEdit} selectedIds={selectedEntryIdSet} onToggleSelection={onToggleEntrySelection} onEdit={onOpenTrainingEdit} onDelete={onDeleteTrainingEntry} />
          </td>
        </tr>
      )}
    </>
  );
}

function WorkoutToggle({ expanded, onToggle, className, children }) {
  return (
    <button type="button" aria-expanded={expanded} onClick={onToggle} className={`flex min-h-11 items-center rounded-lg px-2 text-left hover:bg-slate-800/50 ${className}`}>
      <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-slate-400 motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`} />
      {children}
    </button>
  );
}

function CardioRecords({ entries, canEdit, selectedIds, onToggleSelection, onEdit, onDelete }) {
  if (!entries.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-cyan-500/25 bg-slate-950/70 p-3">
      <h4 className="font-bold text-cyan-300">Cardio</h4>
      <ul className="divide-y divide-slate-800">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 py-2">
            {canEdit && <input type="checkbox" checked={selectedIds.has(entry.id)} onChange={() => onToggleSelection(entry.id)} aria-label={`Seleccionar cardio: ${entry.exercise}`} className="size-5 shrink-0 accent-emerald-500" />}
            <div className="min-w-0 flex-1">
              <p className="break-words font-bold text-white">{entry.exercise}</p>
              <p className="text-sm text-slate-300">{formatCardioMetrics(entry, { pace: true })}</p>
            </div>
            {canEdit && <div className="flex shrink-0">
              <button type="button" aria-label={`Editar cardio: ${entry.exercise}`} onClick={() => onEdit(entry)} className="grid size-11 place-items-center rounded-lg text-slate-300 hover:bg-slate-800"><Pencil size={17} /></button>
              <button type="button" aria-label={`Eliminar cardio: ${entry.exercise}`} onClick={() => onDelete(entry)} className="grid size-11 place-items-center rounded-lg text-red-300 hover:bg-red-500/10"><Trash2 size={17} /></button>
            </div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function workoutContentsLabel(entries) {
  let sets = 0;
  let cardioCount = 0;
  for (const entry of entries) {
    if (isCardio(entry)) cardioCount += 1;
    else sets += entry.sets;
  }
  const parts = [];
  if (sets || !cardioCount) parts.push(`${sets} ${sets === 1 ? 'serie' : 'series'}`);
  if (cardioCount) parts.push(`Cardio: ${cardioCount} ${cardioCount === 1 ? 'actividad' : 'actividades'}`);
  return parts.join(' · ');
}

function WorkoutCheckbox({ group, entries, selectedIds, onChange }) {
  const selectedCount = entries.filter(({ id }) => selectedIds.has(id)).length;
  const checked = selectedCount === entries.length;
  const date = isValidTrainingDate(group.date) ? formatDisplayDate(parseTrainingDate(group.date)) : group.date;

  return (
    <input
      type="checkbox"
      checked={checked}
      ref={(input) => { if (input) input.indeterminate = selectedCount > 0 && !checked; }}
      onChange={(event) => onChange(entries, event.target.checked)}
      aria-label={`Seleccionar entrenamiento ${group.dayLabel} del ${date} (${group.user})`}
      className="size-5 shrink-0 cursor-pointer accent-emerald-500"
    />
  );
}

function groupEntriesByExercise(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.exercise)) groups.set(entry.exercise, []);
    groups.get(entry.exercise).push(entry);
  }
  return groups;
}

function exerciseSummary(entries) {
  const series = entries.reduce((sum, entry) => sum + entry.sets, 0);
  const weights = entries.map((entry) => entry.weight);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  return `${series} series · ${min === max ? min : `${min}–${max}`} kg`;
}

function groupEntriesByWorkout(entries) {
  const groups = [];
  const groupsByKey = new Map();

  entries.forEach((entry) => {
    const key = getWorkoutKey(entry);

    if (!groupsByKey.has(key)) {
      const group = {
        key,
        date: entry.date,
        user: entry.user,
        dayLabel: entry.dayLabel,
        entries: [],
      };
      groupsByKey.set(key, group);
      groups.push(group);
    }

    groupsByKey.get(key).entries.push(entry);
  });

  return groups;
}

function getWorkoutKey({ date, user, dayLabel }) {
  return `${date}__${user}__${dayLabel}`;
}

function WorkoutActions({ entries, isSaving, onRepeat, onSaveAsRoutine, onViewSummary }) {
  // The history groups by day and name. Newer records can identify each session within that group.
  const sessions = new Map();
  for (const entry of entries) {
    if (!sessions.has(entry.workoutId)) sessions.set(entry.workoutId, []);
    sessions.get(entry.workoutId).push(entry);
  }
  const actionClass = 'rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-40';

  return (
    <div className="flex flex-wrap gap-2">
      {[...sessions].map(([id, sessionEntries], index) => (
        <button key={id ?? sessionEntries[0].id} type="button" onClick={() => onViewSummary(sessionEntries)} className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25">
          {sessions.size > 1 ? `Ver resumen ${index + 1}` : 'Ver resumen'}
        </button>
      ))}
      <button type="button" disabled={isSaving} onClick={() => onRepeat(entries)} className={actionClass}>Repetir hoy</button>
      <button type="button" disabled={isSaving} onClick={() => onSaveAsRoutine(entries)} className={actionClass}>Guardar como rutina</button>
    </div>
  );
}

function getInitialFilters(focusedWorkout) {
  if (!focusedWorkout) {
    return {
      search: '',
      user: ALL_OPTIONS,
      exercise: ALL_OPTIONS,
      fromDate: '',
      toDate: '',
    };
  }

  const inputDate = formatDateInput(parseTrainingDate(focusedWorkout.date));

  return {
    search: '',
    user: focusedWorkout.user || ALL_OPTIONS,
    exercise: ALL_OPTIONS,
    fromDate: inputDate,
    toDate: inputDate,
  };
}
