import { isValidTrainingDate, parseTrainingDate, inputToDisplayDate } from './lib/trainingDates.js';
import { useVaultPersistence } from './lib/useVaultPersistence';
import useRestNotifications from './lib/useRestNotifications';
import { validateVaultPayload } from './lib/vaultPayload';
import ConfirmationDialog from './components/ConfirmationDialog';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initialTrainingText, userColors } from './constants/appConstants';
import AuthScreen, { LoadingAuthScreen } from './features/auth/AuthScreen';
import AppHeader from './features/layout/AppHeader';
import TabNav from './features/layout/TabNav';
import ProgressTab from './features/progress/ProgressTab';
import CardioProgressTab from './features/progress/CardioProgressTab';
import CalendarTab from './features/calendar/CalendarTab';
import ExercisesTab from './features/exercises/ExercisesTab';
import AiResumeTab from './features/ai/AiResumeTab';
import GeneralComparisonTab from './features/general/GeneralComparisonTab';
import MergeExerciseModal from './features/exercises/MergeExerciseModal';
import RenameExerciseModal from './features/exercises/RenameExerciseModal';
import TrainingEditModal from './features/training/TrainingEditModal';
import TrainingInputPanel from './features/training/TrainingInputPanel';
import TrainingRecordsTab from './features/training/TrainingRecordsTab';
import TodayTab from './features/training/TodayTab';
import WorkoutSummary, { HistoryWorkoutSummaryDialog } from './features/training/WorkoutSummary';
import { canCompleteSet, inspectTrainingImport, routineFromEntries, todayInputValue, updateMoreWeightReminders, workoutFromEntries } from './lib/workoutFlow';
import { buildHistoryWorkoutSummary, buildWorkoutSummary } from './lib/workoutSummary';
import { isCardio, isValidCardio, readCardioValues } from './lib/cardio';
import ActiveWorkoutPanel from './features/routines/ActiveWorkoutPanel';
import RoutinesTab from './features/routines/RoutinesTab';
import SettingsTab from './features/settings/SettingsTab';
import {
  applyEntryEdits,
  applyExerciseAliases,
  getAllUniqueExercises,
  getAvailableUsers,
  getComparisonChartData,
  getGeneralComparisonChartData,
  getGeneralUserSummaries,
  getProgressChartData,
  getStats,
  getUserExercises,
  getWeeklyVolumeChartData,
} from './lib/gymMetrics';
import {
  createEncryptedVault,
  deleteEncryptedVault,
  discardPendingVault,
  exportEncryptedVault,
  forgetRememberedVaultKey,
  getRemoteSession,
  getRememberedVaultKey,
  getSavedVaultId,
  hasEncryptedVault,
  isRemoteStorageEnabled,
  listRemoteVaults,
  onRemoteAuthStateChange,
  rememberVaultKey,
  replaceEncryptedVault,
  remoteVaultExists,
  saveVaultId,
  signInRemoteAccount,
  signOutRemoteAccount,
  signUpRemoteAccount,
  unlockEncryptedVault,
  unlockEncryptedVaultWithKey,
} from './lib/secureStorage';
import { cardioEntryPrefix, workoutSessionPrefix, normalizeChatText, parseWhatsAppChat, validateParsedData } from './lib/whatsappParser';

const ALL_USERS_OPTION = 'Todos los usuarios';
const historyViews = [['records', 'Sesiones'], ['calendar', 'Calendario']];
const progressViews = [
  ['progress', 'Por ejercicio', 'Fuerza'],
  ['cardioProgress', 'Cardio'],
  ['general', 'Resumen y comparativas', 'Resumen'],
];

export default function GymTracker() {
  const [trainingText, setTrainingText] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [vaultId, setVaultId] = useState(() => getSavedVaultId());
  const [initialAutoUnlockVaultId] = useState(() => getSavedVaultId());
  const [isRemoteStorage] = useState(() => isRemoteStorageEnabled());
  const [remoteSession, setRemoteSession] = useState(null);
  const [isRemoteAuthReady, setIsRemoteAuthReady] = useState(() => !isRemoteStorageEnabled());
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountMode, setAccountMode] = useState('signin');
  const [accountStatus, setAccountStatus] = useState('idle');
  const [accountMessage, setAccountMessage] = useState('');
  const [hasVault, setHasVault] = useState(() => hasEncryptedVault());
  const [password, setPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(false);
  const [checkedRememberedKeyId, setCheckedRememberedKeyId] = useState(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [authError, setAuthError] = useState('');
  const [newTrainingText, setNewTrainingText] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [confirmation, setConfirmation] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');
  const stagedBackup = useRef(null);
  const [uiDrafts, setUiDrafts] = useState({});
  const [completedWorkout, setCompletedWorkout] = useState(null);
  const [historyWorkoutSummary, setHistoryWorkoutSummary] = useState(null);
  const [remoteVaults, setRemoteVaults] = useState([]);
  const [vaultListMessage, setVaultListMessage] = useState('');
  const [includeDemo, setIncludeDemo] = useState(false);
  const [recordsOrigin, setRecordsOrigin] = useState(null);

  const [selectedUser, setSelectedUser] = useState('');
  const [selectedExercise, setSelectedExercise] = useState('');
  const [progressWeightMode, setProgressWeightMode] = useState('average');
  const [activeTab, setActiveTab] = useState('today');
  const [cardioProgressFilters, setCardioProgressFilters] = useState({ user: '', activity: '' });
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const settingsReturnTab = useRef('today');
  const resumeWorkoutRequested = useRef(false);

  const [aliases, setAliases] = useState({});
  const [selectedForMerge, setSelectedForMerge] = useState([]);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergeNameInput, setMergeNameInput] = useState('');
  const [renamingExercise, setRenamingExercise] = useState(null);
  const [renameInput, setRenameInput] = useState('');
  const [entryEdits, setEntryEdits] = useState({});
  const [deletedEntryIds, setDeletedEntryIds] = useState({});
  const [editingEntry, setEditingEntry] = useState(null);
  const [bulkEditingEntries, setBulkEditingEntries] = useState([]);
  const [editForm, setEditForm] = useState(null);
  const [bulkEditFields, setBulkEditFields] = useState(() => getEmptyBulkEditFields());
  const [recordsFocus, setRecordsFocus] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [collapsedWorkoutId, setCollapsedWorkoutId] = useState(null);
  const restNotifications = useRestNotifications(activeWorkout?.restTimer?.endsAt);
  const [moreWeightReminders, setMoreWeightReminders] = useState({});
  const canEdit = true;
  const floatingWorkoutHeader = activeTab === 'training' && Boolean(activeWorkout) && headerCollapsed;
  const workoutToolbarCollapsed = activeTab === 'training' && Boolean(activeWorkout) && collapsedWorkoutId === activeWorkout.id;
  const remoteUser = remoteSession?.user || null;
  const remoteUserId = remoteUser?.id;
  const rememberedKeyId = isRemoteAuthReady && (!isRemoteStorage || remoteUserId)
    ? getRememberedKeyId(initialAutoUnlockVaultId.trim(), remoteUserId)
    : null;
  const isCheckingRememberedDevice = !isRemoteAuthReady || (rememberedKeyId !== null && checkedRememberedKeyId !== rememberedKeyId);

  const editedData = useMemo(
    () => applyEntryEdits(parsedData, entryEdits, deletedEntryIds),
    [parsedData, entryEdits, deletedEntryIds],
  );
  const allTrainingData = useMemo(() => applyExerciseAliases(editedData, aliases), [editedData, aliases]);
  const processedData = useMemo(() => allTrainingData && Object.fromEntries(
    Object.entries(allTrainingData)
      .map(([user, entries]) => [user, entries.filter((entry) => !isCardio(entry))])
      .filter(([, entries]) => entries.length > 0),
  ), [allTrainingData]);
  const availableUsers = useMemo(() => getAvailableUsers(allTrainingData), [allTrainingData]);
  const usersWithStrength = useMemo(() => getAvailableUsers(processedData), [processedData]);
  const trainingProfile = uiDrafts.profile ?? (selectedUser === ALL_USERS_OPTION ? '' : selectedUser);
  const trainingProfiles = [...new Set([
    ...availableUsers,
    ...(uiDrafts.trainingProfiles || []),
    trainingProfile,
  ].filter((name) => name?.trim()))];
  const progressUserOptions = useMemo(() => [ALL_USERS_OPTION, ...availableUsers], [availableUsers]);
  const allUniqueExercises = useMemo(() => getAllUniqueExercises(processedData), [processedData]);
  const trainingEntries = useMemo(() => getEditableTrainingEntries(allTrainingData), [allTrainingData]);
  const uniqueUserExercises = useMemo(() => getUserExercises(processedData, selectedUser), [processedData, selectedUser]);
  const isAllUsersSelected = selectedUser === ALL_USERS_OPTION;
  const progressExerciseOptions = isAllUsersSelected ? allUniqueExercises : uniqueUserExercises;
  const userChartData = useMemo(() => getProgressChartData(processedData, selectedUser, selectedExercise, progressWeightMode), [processedData, selectedUser, selectedExercise, progressWeightMode]);
  const multiUserChartData = useMemo(() => getComparisonChartData(processedData, selectedExercise, progressWeightMode), [processedData, selectedExercise, progressWeightMode]);
  const chartData = isAllUsersSelected ? multiUserChartData : userChartData;
  const generalComparisonData = useMemo(() => getGeneralComparisonChartData(processedData), [processedData]);
  const weeklyVolumeData = useMemo(() => getWeeklyVolumeChartData(processedData), [processedData]);
  const generalUserSummaries = useMemo(() => getGeneralUserSummaries(processedData), [processedData]);
  const stats = useMemo(() => getStats(userChartData), [userChartData]);

  useEffect(() => {
    if (availableUsers.length > 0 && !selectedUser) {
      setSelectedUser(availableUsers[0]);
    }
  }, [availableUsers, selectedUser]);

  useEffect(() => {
    if (progressExerciseOptions.length > 0 && (!selectedExercise || !progressExerciseOptions.includes(selectedExercise))) {
      setSelectedExercise(progressExerciseOptions[0]);
    }
  }, [progressExerciseOptions, selectedExercise]);

  const applySavedChanges = useCallback((patch) => {
    if (Object.hasOwn(patch, 'trainingText')) {
      setTrainingText(patch.trainingText);
      setParsedData(parseWhatsAppChat(patch.trainingText));
    }
    if (patch.aliases) setAliases(patch.aliases);
    if (patch.entryEdits) setEntryEdits(patch.entryEdits);
    if (patch.deletedEntryIds) setDeletedEntryIds(patch.deletedEntryIds);
    if (patch.routines) setRoutines(patch.routines);
    if (Object.hasOwn(patch, 'activeWorkout')) setActiveWorkout(patch.activeWorkout);
    if (patch.moreWeightReminders) setMoreWeightReminders(patch.moreWeightReminders);
  }, []);

  const { session, open, close, retry } = useVaultPersistence(
    activeWorkout, uiDrafts, setSaveStatus, setSaveMessage, applySavedChanges,
  );

  const loadTrainingPayload = useCallback((payload, key, metadata, openedVaultId) => {
    const { cleanText, parsed } = validateVaultPayload(payload);
    setTrainingText(cleanText);
    setParsedData(parsed);
    setAliases(payload.aliases || {});
    setEntryEdits(payload.entryEdits || {});
    setDeletedEntryIds(payload.deletedEntryIds || {});
    setRoutines(Array.isArray(payload.routines) ? payload.routines : []);
    setActiveWorkout(payload.activeWorkout?.exercises ? payload.activeWorkout : null);
    setMoreWeightReminders(payload.moreWeightReminders || {});
    setUiDrafts(payload.uiDrafts || {});
    setNewTrainingText(payload.uiDrafts?.pasteText || '');
    setSelectedUser(payload.uiDrafts?.profile || '');
    setSelectedExercise(payload.uiDrafts?.progressExercise || '');
    setProgressWeightMode(payload.uiDrafts?.weightMode || 'average');
    open({ ...payload, trainingText: cleanText }, key, metadata, openedVaultId);
    setAuthError('');
    setSaveStatus(metadata.pending ? 'error' : 'idle');
    setSaveMessage(metadata.conflict ? 'Hay cambios pendientes y otra versión en la nube. Descarga una copia antes de volver a abrir; no se sobrescribirá la otra versión.' : metadata.pending ? 'Cambios recuperados en este dispositivo. Pendientes de sincronizar.' : '');
  }, [open]);

  const clearUnlockedState = useCallback(() => {
    close();
    stagedBackup.current = null;
    setParsedData(null);
    setTrainingText('');
    setAliases({});
    setEntryEdits({});
    setDeletedEntryIds({});
    setRoutines([]);
    setActiveWorkout(null);
    setCardioProgressFilters({ user: '', activity: '' });
    setCollapsedWorkoutId(null);
    setSelectedForMerge([]);
    setNewTrainingText('');
    setEditingEntry(null);
    setBulkEditingEntries([]);
    setEditForm(null);
    setBulkEditFields(getEmptyBulkEditFields());
    setRecordsFocus(null);
    setPassword('');
    setRememberDevice(false);
    setUiDrafts({});
    setCompletedWorkout(null);
    setHistoryWorkoutSummary(null);
    setRecordsOrigin(null);
    setHeaderCollapsed(false);
    setActiveTab('today');
  }, [close]);

  useEffect(() => {
    if (!isRemoteStorage || !remoteUserId) return;
    let cancelled = false;
    listRemoteVaults().then((items) => {
      if (!cancelled) { setRemoteVaults(items); setVaultId((current) => items.length && !items.some((item) => item.id === current) ? items[0].id : current); }
    }).catch(() => {
      if (!cancelled) setVaultListMessage('No se pudieron cargar tus espacios. Puedes introducir el nombre manualmente.');
    });
    return () => { cancelled = true; };
  }, [isRemoteStorage, remoteUserId]);

  useEffect(() => {
    if (!isRemoteStorage) return undefined;
    let isCancelled = false;

    getRemoteSession()
      .then((session) => {
        if (!isCancelled) setRemoteSession(session);
      })
      .catch(() => {
        if (!isCancelled) setAccountMessage('No se pudo comprobar la sesión de Supabase.');
      })
      .finally(() => {
        if (!isCancelled) setIsRemoteAuthReady(true);
      });

    const unsubscribe = onRemoteAuthStateChange((session, event) => {
      if (!isCancelled) {
        setRemoteSession(session);
        setIsRemoteAuthReady(true);
        if (!session && event === 'SIGNED_OUT') {
          setCheckedRememberedKeyId(null);
          clearUnlockedState();
        }
      }
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [clearUnlockedState, isRemoteStorage]);

  useEffect(() => {
    if (rememberedKeyId === null) return;
    let isCancelled = false;

    const unlockRememberedDevice = async () => {
      const cleanVaultId = initialAutoUnlockVaultId.trim();

      try {
        const rememberedKey = await getRememberedVaultKey(rememberedKeyId);
        if (!rememberedKey || isCancelled) return;

        const result = await unlockEncryptedVaultWithKey(rememberedKey, cleanVaultId);
        if (!result || isCancelled) return;

        loadTrainingPayload(result.payload, result.key, result, cleanVaultId);
        setVaultId(cleanVaultId);
        setRememberDevice(true);
      } catch {
        if (!isCancelled) await forgetRememberedVaultKey(rememberedKeyId).catch(() => {});
      } finally {
        if (!isCancelled) setCheckedRememberedKeyId(rememberedKeyId);
      }
    };

    unlockRememberedDevice();

    return () => {
      isCancelled = true;
    };
  }, [initialAutoUnlockVaultId, loadTrainingPayload, rememberedKeyId]);

  const rememberCurrentVaultKey = async (cleanVaultId, key) => {
    if (!rememberDevice) return;

    try {
      await rememberVaultKey(getRememberedKeyId(cleanVaultId, remoteUser?.id), key);
    } catch {
      // Remembering the device is optional; successful password unlock should still proceed.
    }
  };

  const handleRemoteAccountSubmit = async (event) => {
    event.preventDefault();
    if (!accountEmail.trim() || accountPassword.length < 8) return;

    setAccountStatus('loading');
    setAccountMessage('');

    try {
      if (accountMode === 'signup') {
        const result = await signUpRemoteAccount(accountEmail, accountPassword);
        if (!result.session) {
          setAccountStatus('success');
          setAccountMessage('Cuenta creada. Confirma el correo y después inicia sesión.');
          setAccountMode('signin');
          return;
        }
        setRemoteSession(result.session);
        setAccountMessage('Cuenta creada correctamente.');
      } else {
        const session = await signInRemoteAccount(accountEmail, accountPassword);
        setRemoteSession(session);
      }

      setAccountPassword('');
      setAccountStatus('success');
    } catch (error) {
      setAccountStatus('error');
      setAccountMessage(error.message || 'No se pudo autenticar la cuenta.');
    }
  };

  const handleRemoteSignOut = async () => {
    try {
      if (!(await lockApp())) return;
      await signOutRemoteAccount();
      setRemoteSession(null);
      setAccountStatus('idle');
      setAccountMessage('');
    } catch (error) {
      setAccountStatus('error');
      setAccountMessage(error.message || 'No se pudo cerrar la sesión.');
    }
  };

  const handleUnlock = async (event) => {
    event.preventDefault();
    if (password.length < 6) return;

    setIsUnlocking(true);
    setAuthError('');

    try {
      const cleanVaultId = vaultId.trim();
      saveVaultId(cleanVaultId);

      const backup = stagedBackup.current;
      if (backup && backup.vaultId === cleanVaultId && backup.owner === remoteUser?.id) {
        const result = await replaceEncryptedVault(backup.text, cleanVaultId, backup.revision, password);
        stagedBackup.current = null;
        await rememberCurrentVaultKey(cleanVaultId, result.key);
        loadTrainingPayload(result.payload, result.key, result, cleanVaultId);
      } else if (isRemoteStorage) {
        const result = await unlockEncryptedVault(password, cleanVaultId);
        if (!result) { setAuthError('No existe ningún espacio con ese nombre. Puedes crear uno nuevo.'); return; }
        const { key, payload } = result;
        await rememberCurrentVaultKey(cleanVaultId, key);
        loadTrainingPayload(payload, key, result, cleanVaultId);
      } else if (hasVault) {
        const result = await unlockEncryptedVault(password);
        const { key, payload } = result;
        await rememberCurrentVaultKey(cleanVaultId, key);
        loadTrainingPayload(payload, key, result, cleanVaultId);
      } else {
        const payload = {
          trainingText: includeDemo ? normalizeChatText(initialTrainingText) : '',
          aliases: {},
          entryEdits: {},
          deletedEntryIds: {},
          routines: [],
          activeWorkout: null,
        };
        const result = await createEncryptedVault(password, payload);
        const { key } = result;
        await rememberCurrentVaultKey(cleanVaultId, key);
        setHasVault(true);
        loadTrainingPayload(payload, key, result, cleanVaultId);
      }
    } catch (error) {
      setAuthError(stagedBackup.current
        ? `No se pudo restaurar la copia. ${error.code === 'VAULT_CONFLICT' ? 'El espacio cambió.' : 'Comprueba la contraseña de la copia.'} Recarga para volver al espacio original.`
        : 'Contraseña incorrecta o datos cifrados corruptos.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const createRemoteVault = async () => {
    if (!isRemoteStorage || !remoteUser || password.length < 6 || !vaultId.trim()) return;

    try {
      setIsUnlocking(true);
      setAuthError('');
      const cleanVaultId = vaultId.trim();
      saveVaultId(cleanVaultId);
      if (await remoteVaultExists(cleanVaultId)) {
        setAuthError('Ya existe un vault con ese ID en tu cuenta.');
        return;
      }

      const payload = {
        trainingText: includeDemo ? normalizeChatText(initialTrainingText) : '',
        aliases: {},
        entryEdits: {},
        deletedEntryIds: {},
        routines: [],
        activeWorkout: null,
      };
      const result = await createEncryptedVault(password, payload, cleanVaultId);
      setRemoteVaults((current) => [...current.filter((space) => space.id !== cleanVaultId), { id: cleanVaultId }]);
      await rememberCurrentVaultKey(cleanVaultId, result.key);
      loadTrainingPayload(payload, result.key, result, cleanVaultId);
    } catch (error) {
      setAuthError(error.message || 'No se pudo crear el vault remoto.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const resetVaultToInitialSeed = async () => {
    const shouldReset = window.confirm('Se borrarán los entrenamientos locales. Podrás empezar de nuevo con otra contraseña. ¿Continuar?');
    if (!shouldReset) return;

    try {
      await deleteEncryptedVault(vaultId.trim());
      await lockApp();
      setHasVault(false);
      setAuthError('Datos borrados. Crea una contraseña para empezar de nuevo.');
    } catch {
      setAuthError('No se pudo borrar el vault remoto.');
    }
  };

  const parseAndValidateTrainingText = (text) => {
    const cleanText = normalizeChatText(text);
    const parsed = parseWhatsAppChat(cleanText);
    const { isValid } = validateParsedData(parsed);

    if (!isValid) {
      throw new Error('El texto no contiene datos válidos.');
    }

    return { cleanText, parsed };
  };

  const changeDraft = (key, value) => {
    if (session?.conflict) return;
    setUiDrafts((current) => {
      const next = { ...current, [key]: value };
      if (value === undefined) delete next[key];
      return next;
    });
    setSaveStatus('pending');
    setSaveMessage('Cambios pendientes de guardar…');
  };

  const selectTrainingProfile = (name) => {
    if (session?.conflict) return;
    if (trainingProfile && !availableUsers.includes(trainingProfile)) {
      changeDraft('trainingProfiles', [...new Set([...(uiDrafts.trainingProfiles || []), trainingProfile])]);
    }
    changeDraft('profile', name);
    setSelectedUser(name);
  };

  const createTrainingProfile = (name) => {
    if (session?.conflict) return 'Resuelve el conflicto de guardado antes de crear un perfil.';
    if (!name) return 'Escribe un nombre para el perfil.';
    if (name.includes(':')) return 'El nombre del perfil no puede contener dos puntos.';
    const normalizedName = name.toLocaleLowerCase('es');
    if ([ALL_USERS_OPTION, ...trainingProfiles].some((profile) => profile.toLocaleLowerCase('es') === normalizedName)) {
      return 'Ese nombre ya está en uso. Elige otro o selecciona el perfil existente.';
    }

    changeDraft('trainingProfiles', [...new Set([
      ...(uiDrafts.trainingProfiles || []),
      ...(trainingProfile && !availableUsers.includes(trainingProfile) ? [trainingProfile] : []),
      name,
    ])]);
    changeDraft('profile', name);
    setSelectedUser(name);
    return '';
  };

  const changeWorkout = (workout) => {
    if (session?.conflict) return false;
    setActiveWorkout(workout);
    setSaveStatus('pending');
    setSaveMessage('Cambios pendientes de guardar…');
    return true;
  };

  const appendTraining = async () => {
    const preview = inspectTrainingImport(newTrainingText, parsedData);
    if (preview.entries.length === 0) { setSaveStatus('error'); setSaveMessage('No se ha detectado ningún registro nuevo. Revisa el formato del bloque.'); return; }
    if ((preview.duplicates || preview.unrecognized) && !window.confirm(`Se detectan ${preview.duplicates} posibles duplicados y ${preview.unrecognized} líneas de entrenamiento no reconocidas. ¿Importar los registros detectados?`)) return;
    const wasSaved = await appendTrainingBlock(newTrainingText, `${preview.entries.length} registros importados.`, preview.entries.length);
    if (wasSaved) { setNewTrainingText(''); changeDraft('pasteText', ''); }
  };

  const appendManualWorkout = async (workout) => {
    const completed = { sessionName: workout.dayLabel, user: workout.user, date: workout.date };
    const summary = buildWorkoutSummary(completed, workout.entries, trainingEntries, routines, aliases);
    const block = buildManualWorkoutText({ ...workout, workoutId: crypto.randomUUID() });
    const saved = await appendTrainingBlock(
      block,
      'Entrenamiento guardado.',
      workout.entries.length,
    );
    if (saved) setCompletedWorkout({ ...completed, summary });
    return saved;
  };

  const appendTrainingBlock = async (
    block,
    successMessage,
    expectedAddedEntries = null,
    changes = {},
  ) => {
    if (!canEdit || !block.trim() || !session) return false;

    try {
      setSaveStatus('saving');
      setSaveMessage('');

      const nextText = `${trainingText.trim()}\n${normalizeChatText(block.trim())}`;
      const { cleanText, parsed } = parseAndValidateTrainingText(nextText);

      if (expectedAddedEntries != null) {
        const previousEntryCount = countParsedEntries(parsedData);
        const nextEntryCount = countParsedEntries(parsed);
        if (nextEntryCount - previousEntryCount !== expectedAddedEntries) {
          throw new Error('Algún ejercicio no tiene un formato compatible. Revisa su nombre y los valores introducidos.');
        }
      }

      await session.save({ trainingText: cleanText, ...changes });
      setSaveStatus('success');
      setSaveMessage(successMessage);
      return true;
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error.message || 'No se pudo añadir el entreno.');
      return false;
    }
  };

  const saveRoutines = async (nextRoutines) => {
    try {
      await session.save({ routines: nextRoutines });
      setSaveMessage('Rutina guardada.');
      return true;
    } catch {
      return false;
    }
  };

  const openActiveWorkout = async (workout) => {
    if (activeWorkout) { setActiveTab('training'); return; }
    try {
      await session.save({ activeWorkout: workout });
      setCompletedWorkout(null); setActiveTab('training');
    } catch { /* Global save feedback explains the failure. */ }
  };

  const repeatWorkout = (entries) => openActiveWorkout(workoutFromEntries(entries, entries[0].user));

  const startCardioWorkout = () => {
    const user = trainingProfile.trim();
    if (!user || user.includes(':')) return;
    return openActiveWorkout({
      id: crypto.randomUUID(),
      routineName: 'Sesión libre',
      sessionName: 'Cardio',
      user,
      date: todayInputValue(),
      startedAt: new Date().toISOString(),
      exercises: [],
      cardio: [],
    });
  };

  const saveWorkoutAsRoutine = async (entries) => {
    const baseName = `${entries[0].dayLabel} (${entries[0].date})`;
    let name = baseName;
    let suffix = 2;
    while (routines.some((routine) => routine.name === name)) name = `${baseName} (${suffix++})`;
    const routine = routineFromEntries(entries, name);
    if (await saveRoutines([...routines, routine])) {
      changeDraft('routineSelection', routine.id);
      changeDraft('sessionSelection', routine.sessions[0].id);
      setActiveTab('routines');
    }
  };

  const startTemplateWorkout = async ({ routineId, sessionId, user, date, sessionOverride }) => {
    if (activeWorkout) { setActiveTab('training'); return false; }
    const routine = routines.find((item) => item.id === routineId);
    const template = sessionOverride || routine?.sessions.find((item) => item.id === sessionId);
    if (!routine || !template || !user.trim() || !date || template.exercises.length === 0) return false;
    if (user.includes(':')) {
      setSaveStatus('error');
      setSaveMessage('El nombre del usuario no puede contener dos puntos.');
      return false;
    }

    const nextWorkout = {
      id: crypto.randomUUID(),
      routineId: routine.id,
      routineName: routine.name,
      sessionId: template.id,
      sessionName: template.name,
      user: user.trim(),
      date,
      startedAt: new Date().toISOString(),
      cardio: template.exercises.filter(isCardio).map((activity) => ({
        ...activity,
        id: crypto.randomUUID(),
        completed: false,
      })),
      exercises: template.exercises.filter((item) => !isCardio(item)).map((templateExercise) => {
        const suggestedWeight = getLatestExerciseWeight(trainingEntries, user.trim(), templateExercise.exercise);
        return {
          id: crypto.randomUUID(),
          templateExerciseId: templateExercise.id,
          exercise: templateExercise.exercise,
          previousWeight: suggestedWeight,
          notes: templateExercise.notes || '',
          sets: Array.from({ length: templateExercise.targetSets }, (_, index) => ({
            id: crypto.randomUUID(),
            number: index + 1,
            targetReps: templateExercise.targetReps,
            actualReps: templateExercise.targetReps,
            weight: suggestedWeight == null ? '' : String(suggestedWeight),
            completed: false,
          })),
        };
      }),
    };

    try {
      const nextRoutines = sessionOverride ? routines.map((item) => item.id === routineId ? { ...item, sessions: item.sessions.map((current) => current.id === sessionId ? sessionOverride : current) } : item) : routines;
      await session.save(sessionOverride ? { activeWorkout: nextWorkout, routines: nextRoutines } : { activeWorkout: nextWorkout });
      setCompletedWorkout(null);
      setActiveTab('training');
      setSaveMessage('Entrenamiento iniciado y guardado.');
      return true;
    } catch {
      return false;
    }
  };

  const saveActiveWorkout = async () => {
    if (!activeWorkout) return false;
    try {
      await session.save();
      setSaveMessage('Progreso del entrenamiento guardado.');
      return true;
    } catch {
      return false;
    }
  };

  const finishActiveWorkout = async ({ startedAt, endedAt }) => {
    if (!activeWorkout) return false;
    if (activeWorkout.exercises.some((exercise) => exercise.sets.some((set) => set.completed && !canCompleteSet(set)))) {
      setSaveStatus('error');
      setSaveMessage('Corrige las repeticiones o el peso de las series marcadas antes de finalizar.');
      return false;
    }

    const completedEntries = activeWorkout.exercises.flatMap((exerciseItem) =>
      exerciseItem.sets
        .filter((set) => set.completed)
        .map((set) => ({
          exercise: exerciseItem.exercise,
          sets: 1,
          reps: Number(set.actualReps),
          weight: Number(set.weight),
        })),
    );

    const completedCardio = (activeWorkout.cardio || []).filter((activity) => activity.completed);
    if (completedCardio.some((activity) => !isValidCardio(activity))) {
      setSaveStatus('error');
      setSaveMessage('Corrige la duración o distancia de las actividades de cardio antes de finalizar.');
      return false;
    }
    completedEntries.push(...completedCardio);

    if (completedEntries.length === 0) {
      setSaveStatus('error');
      setSaveMessage('Completa al menos una serie o registra una actividad de cardio.');
      return false;
    }

    const summary = buildWorkoutSummary(activeWorkout, completedEntries, trainingEntries, routines, aliases);
    const block = buildManualWorkoutText({
      user: activeWorkout.user,
      date: activeWorkout.date,
      dayLabel: activeWorkout.sessionName,
      routineId: activeWorkout.routineId,
      sessionId: activeWorkout.sessionId,
      workoutId: activeWorkout.id,
      plannedSets: summary.plannedSets,
      startedAt,
      endedAt,
      entries: completedEntries,
    });
    const nextMoreWeightReminders = updateMoreWeightReminders(moreWeightReminders, activeWorkout, completedEntries);
    const wasSaved = await appendTrainingBlock(
      block,
      'Entrenamiento finalizado y guardado.',
      completedEntries.length,
      { activeWorkout: null, moreWeightReminders: nextMoreWeightReminders },
    );
    if (wasSaved) setCompletedWorkout({ ...activeWorkout, startedAt, endedAt, summary });
    return wasSaved;
  };

  const cancelActiveWorkout = async () => {
    if (!activeWorkout) return false;
    try {
      await session.save({ activeWorkout: null });
      setActiveTab('today');
      setSaveMessage('Entrenamiento activo descartado.');
      return true;
    } catch {
      return false;
    }
  };

  const exportVault = async () => {
    try { await session?.flush(); } catch { /* Export the encrypted recovery copy. */ }
    const vault = exportEncryptedVault();
    if (!vault) return;

    const blob = new Blob([vault], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gym-tracker-vault.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importVault = async (event) => {
    if (!canEdit) {
      event.target.value = '';
      return;
    }

    const file = event.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      if (!window.confirm('Esta copia sustituirá los datos actuales. ¿Restaurar copia de seguridad?')) return;
      const target = { text, vaultId: vaultId.trim(), owner: remoteUser?.id };
      if (!(await lockApp())) return;
      stagedBackup.current = { ...target, revision: session.revision };
      setAuthError('Introduce la contraseña de la copia para restaurarla.');
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error.message || 'No se pudo importar el backup cifrado.');
    } finally {
      event.target.value = '';
    }
  };

  const lockApp = async () => {
    try {
      await session?.flush();
    } catch (error) {
      if (!error.pendingSaved && !window.confirm('No se pudieron guardar los últimos cambios. ¿Bloquear y descartarlos de esta sesión?')) return false;
    }
    try {
      await forgetRememberedVaultKey(getRememberedKeyId(vaultId.trim(), remoteUser?.id));
    } catch {
      // Locking must still clear in-memory data even if IndexedDB is unavailable.
    }

    clearUnlockedState();
    return true;
  };

  const handleUserChange = (user) => {
    setSelectedUser(user);
    if (user !== ALL_USERS_OPTION) changeDraft('profile', user);
    const exercises = user === ALL_USERS_OPTION ? allUniqueExercises : getUserExercises(processedData, user);
    setSelectedExercise(exercises.length > 0 ? exercises[0] : '');
  };

  const openMergeModal = () => {
    if (!canEdit || selectedForMerge.length < 2) return;
    setMergeNameInput(selectedForMerge[0]);
    setShowMergeModal(true);
  };

  const performMerge = async () => {
    if (!canEdit || !mergeNameInput.trim()) return;

    const newName = mergeNameInput.trim();
    const newAliases = { ...aliases };
    const rawNamesToUpdate = new Set();

    Object.values(editedData).flat().filter((entry) => !isCardio(entry)).forEach((entry) => {
      const currentDisplayName = aliases[entry.exercise] || entry.exercise;
      if (selectedForMerge.includes(currentDisplayName)) rawNamesToUpdate.add(entry.exercise);
    });

    rawNamesToUpdate.forEach((rawName) => {
      newAliases[rawName] = newName;
    });

    try {
      await session.save({ aliases: newAliases });
      setSelectedForMerge([]);
      setShowMergeModal(false);
      if (selectedForMerge.includes(selectedExercise)) setSelectedExercise(newName);
    } catch {
      // The save handler exposes the conflict or storage error in the global banner.
    }
  };

  const toggleSelection = (exerciseName) => {
    if (!canEdit) return;

    setSelectedForMerge((current) =>
      current.includes(exerciseName)
        ? current.filter((entry) => entry !== exerciseName)
        : [...current, exerciseName],
    );
  };

  const openRenameModal = (exerciseName) => {
    if (!canEdit) return;

    setRenamingExercise(exerciseName);
    setRenameInput(exerciseName);
  };

  const performRename = async () => {
    if (!canEdit || !renameInput.trim() || !renamingExercise) return;

    const finalName = renameInput.trim();
    const newAliases = { ...aliases };
    const rawNamesToUpdate = new Set();

    Object.values(editedData).flat().filter((entry) => !isCardio(entry)).forEach((entry) => {
      const currentDisplay = aliases[entry.exercise] || entry.exercise;
      if (currentDisplay === renamingExercise) rawNamesToUpdate.add(entry.exercise);
    });

    rawNamesToUpdate.forEach((rawName) => {
      newAliases[rawName] = finalName;
    });

    try {
      await session.save({ aliases: newAliases });
      setRenamingExercise(null);
      if (selectedExercise === renamingExercise) setSelectedExercise(finalName);
    } catch {
      // The save handler exposes the conflict or storage error in the global banner.
    }
  };

  const openTrainingEditModal = (entry) => {
    if (!canEdit) return;

    setEditingEntry(entry);
    setBulkEditingEntries([]);
    setBulkEditFields(getEmptyBulkEditFields());
    setEditForm({
      user: entry.user,
      date: entry.date,
      dayLabel: entry.dayLabel,
      exercise: entry.exercise,
      ...(isCardio(entry) ? {
        type: 'cardio',
        durationMinutes: String(entry.durationMinutes),
        distanceKm: String(entry.distanceKm ?? ''),
      } : {
        sets: String(entry.sets),
        reps: String(entry.reps),
        weight: String(entry.weight),
      }),
    });
  };

  const openBulkTrainingEditModal = (entries) => {
    if (!canEdit || !entries.length) return;

    setEditingEntry(null);
    setBulkEditingEntries(entries);
    setBulkEditFields(getEmptyBulkEditFields());
    setEditForm(getBulkEditForm(entries));
  };

  const updateBulkEditField = (field, enabled) => {
    setBulkEditFields((current) => ({ ...current, [field]: enabled }));
  };

  const confirmDeletion = (options) => new Promise((resolve) => {
    setConfirmation({ ...options, resolve });
  });

  const closeConfirmation = (confirmed) => {
    confirmation.resolve(confirmed);
    setConfirmation(null);
  };

  const deleteTrainingEntries = async (entries, confirmMessage, successMessage) => {
    if (!canEdit || !entries.length) return;
    if (!await confirmDeletion({ title: entries.length === 1 ? '¿Eliminar este registro?' : '¿Eliminar estos registros?', description: confirmMessage, confirmLabel: 'Eliminar' })) return;

    try {
      setSaveStatus('saving');
      setSaveMessage('');

      const nextDeletedEntryIds = { ...deletedEntryIds };
      const nextEntryEdits = { ...entryEdits };

      entries.forEach((entry) => {
        nextDeletedEntryIds[entry.id] = true;
        delete nextEntryEdits[entry.id];
      });

      await session.save({ entryEdits: nextEntryEdits, deletedEntryIds: nextDeletedEntryIds });
      setSaveStatus('success');
      setSaveMessage(successMessage);
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error.message || 'No se pudo eliminar el registro.');
    }
  };

  const deleteTrainingEntry = (entry) => {
    deleteTrainingEntries(
      [entry],
      `Se eliminará el registro de ${entry.exercise} del ${entry.date}.`,
      'Registro eliminado y vault cifrado actualizado.',
    );
  };

  const deleteWorkoutExercise = (entries) => {
    const firstEntry = entries[0];
    if (!firstEntry) return;

    deleteTrainingEntries(
      entries,
      `Se eliminarán los registros seleccionados de ${firstEntry.exercise} del ${firstEntry.date}.`,
      'Ejercicio eliminado del día y vault cifrado actualizado.',
    );
  };

  const deleteSelectedTrainingEntries = (entries) => {
    deleteTrainingEntries(
      entries,
      `Se eliminará la selección del historial (${entries.length}).`,
      `${entries.length} registro(s) eliminado(s) y vault cifrado actualizado.`,
    );
  };

  const openRecordsWorkout = (workout) => {
    setRecordsOrigin(activeTab);
    setRecordsFocus(workout);
    setActiveTab('records');
  };

  const openRecordsDay = (day) => {
    setRecordsOrigin(activeTab);
    setRecordsFocus(day);
    setActiveTab('records');
  };

  const openCardioProgress = (workout) => {
    const activities = new Set(workout.summary.cardio.map(({ exercise }) => exercise));
    setCardioProgressFilters({
      user: workout.user,
      activity: activities.size === 1 ? activities.values().next().value : '',
    });
    setHistoryWorkoutSummary(null);
    setActiveTab('cardioProgress');
  };

  const performTrainingEdit = async () => {
    if (!canEdit || !editingEntry || !editForm) return;

    const sets = Number(editForm.sets);
    const reps = Number(editForm.reps);
    const weight = Number(editForm.weight);

    const cardio = readCardioValues(editForm.durationMinutes, editForm.distanceKm);
    const cardioEntry = isCardio(editingEntry);
    const validMetrics = cardioEntry
      ? isValidCardio({ exercise: editForm.exercise, ...cardio })
      : [sets, reps, weight].every((value) => Number.isFinite(value) && value > 0);
    if (!editForm.user.trim() || !isValidTrainingDate(editForm.date) || !editForm.exercise.trim() || !validMetrics) {
      setSaveStatus('error');
      setSaveMessage(cardioEntry
        ? 'Completa usuario, fecha, actividad y duración. Si añades distancia, debe ser mayor que cero.'
        : 'Completa usuario, fecha, ejercicio, series, reps y peso válido.');
      return;
    }

    try {
      setSaveStatus('saving');
      setSaveMessage('');

      const nextEntryEdits = {
        ...entryEdits,
        [editingEntry.id]: {
          user: editForm.user.trim(),
          date: editForm.date.trim(),
          dayLabel: editForm.dayLabel.trim() || 'Entrenamiento',
          exercise: editForm.exercise.trim(),
          ...(cardioEntry ? cardio : { sets, reps, weight }),
        },
      };

      await session.save({ entryEdits: nextEntryEdits });
      setEditingEntry(null);
      setEditForm(null);
      setSaveStatus('success');
      setSaveMessage('Corrección guardada y vault cifrado actualizado.');
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error.message || 'No se pudo guardar la corrección.');
    }
  };

  const performBulkTrainingEdit = async () => {
    if (!canEdit || !bulkEditingEntries.length || !editForm) return;

    const enabledFieldNames = Object.entries(bulkEditFields)
      .filter(([, enabled]) => enabled)
      .map(([field]) => field);

    if (enabledFieldNames.length === 0) {
      setSaveStatus('error');
      setSaveMessage('Marca al menos un campo para aplicar cambios.');
      return;
    }

    const sets = Number(editForm.sets);
    const reps = Number(editForm.reps);
    const weight = Number(editForm.weight);

    if (
      (bulkEditFields.user && !editForm.user.trim())
      || (bulkEditFields.date && !isValidTrainingDate(editForm.date))
      || (bulkEditFields.exercise && !editForm.exercise.trim())
      || (bulkEditFields.sets && (!Number.isFinite(sets) || sets <= 0))
      || (bulkEditFields.reps && (!Number.isFinite(reps) || reps <= 0))
      || (bulkEditFields.weight && (!Number.isFinite(weight) || weight <= 0))
    ) {
      setSaveStatus('error');
      setSaveMessage('Completa valores válidos para los campos marcados.');
      return;
    }

    try {
      setSaveStatus('saving');
      setSaveMessage('');

      const nextEntryEdits = { ...entryEdits };

      bulkEditingEntries.forEach((entry) => {
        const nextEdit = { ...(nextEntryEdits[entry.id] || {}) };

        if (bulkEditFields.user) nextEdit.user = editForm.user.trim();
        if (bulkEditFields.date) nextEdit.date = editForm.date.trim();
        if (bulkEditFields.dayLabel) nextEdit.dayLabel = editForm.dayLabel.trim() || 'Entrenamiento';
        if (bulkEditFields.exercise) nextEdit.exercise = editForm.exercise.trim();
        if (!isCardio(entry)) {
          if (bulkEditFields.sets) nextEdit.sets = sets;
          if (bulkEditFields.reps) nextEdit.reps = reps;
          if (bulkEditFields.weight) nextEdit.weight = weight;
        }

        nextEntryEdits[entry.id] = nextEdit;
      });

      await session.save({ entryEdits: nextEntryEdits });
      setBulkEditingEntries([]);
      setEditForm(null);
      setBulkEditFields(getEmptyBulkEditFields());
      setSaveStatus('success');
      setSaveMessage(`${bulkEditingEntries.length} registros actualizados y vault cifrado actualizado.`);
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error.message || 'No se pudieron guardar los cambios masivos.');
    }
  };

  if (!session || !parsedData) {
    if (isCheckingRememberedDevice) return <LoadingAuthScreen />;

    return (
      <AuthScreen
        hasVault={hasVault}
        includeDemo={includeDemo}
        onIncludeDemoChange={setIncludeDemo}
        remoteVaults={remoteVaults}
        vaultListMessage={vaultListMessage}
        isRemoteStorage={isRemoteStorage}
        remoteUserEmail={remoteUser?.email || ''}
        accountEmail={accountEmail}
        accountPassword={accountPassword}
        accountMode={accountMode}
        accountStatus={accountStatus}
        accountMessage={accountMessage}
        vaultId={vaultId}
        password={password}
        rememberDevice={rememberDevice}
        isUnlocking={isUnlocking}
        authError={authError}
        onAccountEmailChange={setAccountEmail}
        onAccountPasswordChange={setAccountPassword}
        onAccountModeChange={(mode) => {
          setAccountMode(mode);
          setAccountStatus('idle');
          setAccountMessage('');
        }}
        onAccountSubmit={handleRemoteAccountSubmit}
        onAccountSignOut={handleRemoteSignOut}
        onVaultIdChange={(id) => { stagedBackup.current = null; setVaultId(id); }}
        onPasswordChange={setPassword}
        onRememberDeviceChange={setRememberDevice}
        onSubmit={handleUnlock}
        onCreateRemoteVault={createRemoteVault}
        onResetVault={resetVaultToInitialSeed}
      />
    );
  }

  function toggleSettings() {
    if (activeTab === 'settings') {
      setActiveTab(settingsReturnTab.current);
      return;
    }
    settingsReturnTab.current = activeTab;
    setActiveTab('settings');
  }

  const workoutToolbarVisible = activeTab === 'training' && Boolean(activeWorkout);
  const secondaryViews = historyViews.some(([tab]) => tab === activeTab) ? historyViews : progressViews;
  const isProgressNavigation = secondaryViews === progressViews;
  const savingChanges = saveStatus === 'saving' || session?.isDirty({ activeWorkout, uiDrafts });

  return (
    <div className={`flex min-h-screen flex-col bg-slate-950 font-sans text-slate-100 selection:bg-emerald-500/30 ${workoutToolbarCollapsed ? 'pb-[calc(3rem+env(safe-area-inset-bottom))] md:pb-12' : 'pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-4'}`}>
      <AppHeader
        collapsed={headerCollapsed}
        floating={floatingWorkoutHeader}
        onToggle={() => setHeaderCollapsed((current) => !current)}
        onReset={lockApp}
        onToggleSettings={toggleSettings}
        isSettingsOpen={activeTab === 'settings'}
      />

      <main className={`relative mx-auto w-full max-w-6xl flex-1 p-4 ${floatingWorkoutHeader ? 'flex flex-col gap-6' : 'mt-4 space-y-6'}`}>
        <TabNav activeTab={activeTab} hideOnMobile={workoutToolbarCollapsed} className={floatingWorkoutHeader ? 'md:mr-14' : ''} onTabChange={(tab) => { setActiveTab(tab); if (tab === 'records') { setRecordsFocus(null); setRecordsOrigin(null); } }} />

        {session?.conflict && <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3"><p className="text-sm text-amber-200">Hay dos versiones de tus datos. Conservamos tus cambios locales cifrados y hemos detenido la edición para evitar sobrescribir la versión guardada.</p><button type="button" onClick={async () => { await exportVault(); await discardPendingVault(vaultId); await lockApp(); }} className="rounded-xl bg-slate-800 px-4 py-3 text-sm font-bold">Descargar mis cambios y volver a abrir</button></div>}

        {activeTab === 'today' && (
          <TodayTab
            user={trainingProfile}
            users={trainingProfiles}
            onUserChange={selectTrainingProfile}
            onCreateProfile={createTrainingProfile}
            activeWorkout={activeWorkout}
            routines={routines}
            entries={trainingEntries}
            isSaving={saveStatus === 'saving'}
            routineId={uiDrafts.todayRoutineId ?? uiDrafts.routineSelection}
            onRoutineChange={(routineId) => changeDraft('todayRoutineId', routineId)}
            onContinue={() => {
              resumeWorkoutRequested.current = true;
              setActiveTab('training');
            }}
            onFreeSession={() => {
              changeDraft('inputMode', 'manual');
              setCompletedWorkout(null);
              setActiveTab('training');
            }}
            onStartCardio={startCardioWorkout}
            onRoutineStart={(routineId, sessionId, user) => startTemplateWorkout({ routineId, sessionId, user, date: todayInputValue() })}
            onCreateRoutine={() => setActiveTab('routines')}
            onRepeat={repeatWorkout}
            onOpenWorkout={openRecordsWorkout}
          />
        )}

        {secondaryViews.some(([tab]) => tab === activeTab) && (
          <nav
            aria-label={isProgressNavigation ? 'Vistas de progreso' : 'Vistas del historial'}
            className={isProgressNavigation
              ? 'grid grid-cols-3 gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1 md:flex md:flex-wrap md:gap-2 md:border-0 md:bg-transparent md:p-0'
              : 'flex flex-wrap gap-2'}
          >
            {secondaryViews.map(([tab, label, mobileLabel]) => (
              <button
                key={tab}
                type="button"
                aria-current={activeTab === tab ? 'page' : undefined}
                onClick={() => setActiveTab(tab)}
                className={`rounded-xl text-sm font-bold ${isProgressNavigation ? 'min-h-11 px-2 py-2 md:px-4 md:py-3' : 'px-4 py-3'} ${activeTab === tab ? 'bg-slate-700 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
              >
                {mobileLabel ? <><span className="md:hidden">{mobileLabel}</span><span className="hidden md:inline">{label}</span></> : label}
              </button>
            ))}
          </nav>
        )}

        {activeTab === 'records' && recordsOrigin && <button type="button" onClick={() => setActiveTab(recordsOrigin)} className="text-emerald-300 font-bold text-sm">← Volver a {recordsOrigin === 'calendar' ? 'Calendario' : recordsOrigin === 'today' ? 'Hoy' : recordsOrigin === 'training' ? 'tu entrenamiento' : 'Progreso'}</button>}

        {saveStatus === 'error' && activeTab !== 'training' && (
          <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl p-3">
            {saveMessage}
          </div>
        )}

        {restNotifications.showNotice && activeTab !== 'training' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">
            <p role="status">Descanso terminado. Ya puedes empezar la siguiente serie.</p>
            <button type="button" onClick={restNotifications.dismissNotice} className="min-h-11 px-2 font-bold">Cerrar aviso</button>
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            restSeconds={uiDrafts.restSeconds ?? 0}
            onRestSecondsChange={(seconds) => changeDraft('restSeconds', seconds)}
            notificationsEnabled={restNotifications.enabled}
            onNotificationsChange={restNotifications.changeEnabled}
            onNavigate={setActiveTab}
            onExport={exportVault}
            onImport={importVault}
          />
        )}

        {activeTab === 'training' && canEdit && (
          activeWorkout ? (
            <ActiveWorkoutPanel
              workout={activeWorkout}
              resumeRequested={resumeWorkoutRequested}
              floatingHeader={floatingWorkoutHeader}
              toolbarCollapsed={workoutToolbarCollapsed}
              onToggleToolbar={() => setCollapsedWorkoutId((id) => id === activeWorkout.id ? null : activeWorkout.id)}
              exerciseOptions={allUniqueExercises}
              getPreviousWeight={(exercise) => getLatestExerciseWeight(trainingEntries, activeWorkout.user, exercise)}
              moreWeightReminders={moreWeightReminders}
              restSeconds={uiDrafts.restSeconds ?? 0}
              onRestSecondsChange={(seconds) => changeDraft('restSeconds', seconds)}
              saveStatus={saveStatus}
              saveMessage={saveMessage}
              onWorkoutChange={changeWorkout}
              saveLabel={savingChanges ? 'Guardando…' : isRemoteStorage ? 'Sincronizado' : 'Guardado'}
              onSaveProgress={saveActiveWorkout}
              onFinish={finishActiveWorkout}
              onCancel={cancelActiveWorkout}
              confirmDeletion={confirmDeletion}
            />
          ) : completedWorkout ? (
            <WorkoutSummary
              workout={completedWorkout}
              onOpenDetails={() => openRecordsWorkout({ user: completedWorkout.user, date: inputToDisplayDate(completedWorkout.date), dayLabel: completedWorkout.sessionName })}
              onOpenProgress={() => { handleUserChange(completedWorkout.user); setActiveTab('progress'); }}
              onOpenCardioProgress={() => openCardioProgress(completedWorkout)}
              onBack={() => setActiveTab('today')}
            />
          ) : (
            <TrainingInputPanel
              drafts={uiDrafts}
              onDraftChange={changeDraft}
              profile={trainingProfile}
              onUserChange={selectTrainingProfile}
              onCreateProfile={createTrainingProfile}
              importPreview={inspectTrainingImport(newTrainingText, parsedData)}
              onCreateRoutine={() => setActiveTab('routines')}
              newTrainingText={newTrainingText}
              availableUsers={trainingProfiles}
              exerciseOptions={allUniqueExercises}
              routines={routines}
              saveStatus={saveStatus}
              saveMessage={saveMessage}
              onNewTrainingTextChange={(text) => { setNewTrainingText(text); changeDraft('pasteText', text); }}
              onAppendTraining={appendTraining}
              onAddManualWorkout={appendManualWorkout}
              onStartTemplateWorkout={startTemplateWorkout}
              onBack={() => setActiveTab('today')}
              onExportEncrypted={exportVault}
              onImportEncrypted={importVault}
            />
          )
        )}

        {activeTab === 'routines' && (
          <RoutinesTab
            drafts={uiDrafts}
            onDraftChange={changeDraft}
            onStartSession={(routineId, sessionId, sessionOverride) => startTemplateWorkout({ routineId, sessionId, sessionOverride, user: uiDrafts.profile ?? (selectedUser === ALL_USERS_OPTION ? '' : selectedUser), date: todayInputValue() })}
            onChooseProfile={() => setActiveTab('today')}
            confirmDeletion={confirmDeletion}
            profile={uiDrafts.profile ?? (selectedUser === ALL_USERS_OPTION ? '' : selectedUser)}
            canEdit={canEdit}
            routines={routines}
            exerciseOptions={allUniqueExercises}
            saveStatus={saveStatus}
            saveMessage={saveMessage}
            onSaveRoutines={saveRoutines}
          />
        )}

        {activeTab === 'records' && (
          <TrainingRecordsTab
            onRepeatWorkout={repeatWorkout}
            onSaveAsRoutine={saveWorkoutAsRoutine}
            onViewSummary={(entries) => setHistoryWorkoutSummary(buildHistoryWorkoutSummary(entries, trainingEntries, routines))}
            isSaving={saveStatus === 'saving'}
            key={recordsFocus ? JSON.stringify(recordsFocus) : 'history'}
            drafts={uiDrafts}
            onDraftChange={changeDraft}
            canEdit={canEdit}
            trainingEntries={trainingEntries}
            focusedWorkout={recordsFocus}
            onOpenTrainingEdit={openTrainingEditModal}
            onOpenBulkTrainingEdit={openBulkTrainingEditModal}
            onDeleteTrainingEntry={deleteTrainingEntry}
            onDeleteWorkoutExercise={deleteWorkoutExercise}
            onDeleteSelectedTrainingEntries={deleteSelectedTrainingEntries}
          />
        )}

        {activeTab === 'records' && historyWorkoutSummary && (
          <HistoryWorkoutSummaryDialog
            workout={historyWorkoutSummary}
            onDismiss={() => setHistoryWorkoutSummary(null)}
            onOpenCardioProgress={() => openCardioProgress(historyWorkoutSummary)}
            onOpenProgress={() => {
              handleUserChange(historyWorkoutSummary.user);
              setHistoryWorkoutSummary(null);
              setActiveTab('progress');
            }}
          />
        )}

        {activeTab === 'exercises' && (
          <ExercisesTab
            canEdit={canEdit}
            allUniqueExercises={allUniqueExercises}
            processedData={processedData}
            selectedForMerge={selectedForMerge}
            onToggleSelection={toggleSelection}
            onOpenMergeModal={openMergeModal}
            onOpenRenameModal={openRenameModal}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressTab
            availableUsers={progressUserOptions}
            chartUsers={availableUsers}
            userColors={userColors}
            isAllUsers={isAllUsersSelected}
            selectedUser={selectedUser}
            selectedExercise={selectedExercise}
            exerciseOptions={progressExerciseOptions}
            stats={stats}
            chartData={chartData}
            weightMode={progressWeightMode}
            onUserChange={handleUserChange}
            onExerciseChange={(exercise) => { setSelectedExercise(exercise); changeDraft('progressExercise', exercise); }}
            onWeightModeChange={(mode) => { setProgressWeightMode(mode); changeDraft('weightMode', mode); }}
            onOpenRecordsWorkout={openRecordsWorkout}
          />
        )}

        {activeTab === 'cardioProgress' && (
          <CardioProgressTab
            entries={trainingEntries}
            filters={cardioProgressFilters}
            onFiltersChange={setCardioProgressFilters}
            onOpenRecordsWorkout={openRecordsWorkout}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            drafts={uiDrafts}
            onDraftChange={changeDraft}
            processedData={allTrainingData}
            availableUsers={availableUsers}
            userColors={userColors}
            onOpenRecordsDay={openRecordsDay}
          />
        )}

        {activeTab === 'general' && (
          <GeneralComparisonTab
            generalComparisonData={generalComparisonData}
            weeklyVolumeData={weeklyVolumeData}
            generalUserSummaries={generalUserSummaries}
            availableUsers={usersWithStrength}
            userColors={userColors}
          />
        )}

        {activeTab === 'aiResume' && (
          <AiResumeTab
            processedData={processedData}
            availableUsers={usersWithStrength}
            userColors={userColors}
          />
        )}

        {showMergeModal && canEdit && (
          <MergeExerciseModal
            mergeNameInput={mergeNameInput}
            onMergeNameChange={setMergeNameInput}
            onCancel={() => setShowMergeModal(false)}
            onConfirm={performMerge}
          />
        )}

        {renamingExercise && canEdit && (
          <RenameExerciseModal
            renameInput={renameInput}
            onRenameInputChange={setRenameInput}
            onCancel={() => setRenamingExercise(null)}
            onConfirm={performRename}
          />
        )}

        {editingEntry && editForm && canEdit && (
          <TrainingEditModal
            editForm={editForm}
            onEditFormChange={setEditForm}
            onCancel={() => {
              setEditingEntry(null);
              setEditForm(null);
            }}
            onConfirm={performTrainingEdit}
          />
        )}

        {bulkEditingEntries.length > 0 && editForm && canEdit && (
          <TrainingEditModal
            mode="bulk"
            selectedCount={bulkEditingEntries.length}
            cardioCount={bulkEditingEntries.filter(isCardio).length}
            editForm={editForm}
            enabledFields={bulkEditFields}
            onFieldEnabledChange={updateBulkEditField}
            onEditFormChange={setEditForm}
            onCancel={() => {
              setBulkEditingEntries([]);
              setEditForm(null);
              setBulkEditFields(getEmptyBulkEditFields());
            }}
            onConfirm={performBulkTrainingEdit}
          />
        )}

      </main>
      {confirmation && <ConfirmationDialog title={confirmation.title} description={confirmation.description} confirmLabel={confirmation.confirmLabel} onDismiss={() => closeConfirmation(false)} onConfirm={() => closeConfirmation(true)} />}
      {!workoutToolbarVisible && (
        <footer className="mx-auto w-full max-w-6xl px-4 pb-2">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-400" role="status" aria-live="polite"><span>{saveStatus === 'error' ? 'Pendiente de sincronizar · revisa el aviso' : savingChanges ? 'Guardando cambios…' : 'Guardado en este dispositivo' + (isRemoteStorage ? ' y sincronizado' : '')}</span>{saveStatus === 'error' && <button type="button" onClick={retry} className="text-emerald-300 font-bold">Reintentar</button>}</div>
        </footer>
      )}
    </div>
  );
}

function getEmptyBulkEditFields() {
  return {
    user: false,
    date: false,
    dayLabel: false,
    exercise: false,
    sets: false,
    reps: false,
    weight: false,
  };
}

function getBulkEditForm(entries) {
  return {
    user: getSharedEntryValue(entries, 'user'),
    date: getSharedEntryValue(entries, 'date'),
    dayLabel: getSharedEntryValue(entries, 'dayLabel'),
    exercise: getSharedEntryValue(entries, 'exercise'),
    sets: getSharedEntryValue(entries, 'sets'),
    reps: getSharedEntryValue(entries, 'reps'),
    weight: getSharedEntryValue(entries, 'weight'),
  };
}

function getSharedEntryValue(entries, field) {
  const firstValue = String(entries[0]?.[field] ?? '');
  const hasSameValue = entries.every((entry) => String(entry[field] ?? '') === firstValue);
  return hasSameValue ? firstValue : '';
}

function getEditableTrainingEntries(processedData) {
  if (!processedData) return [];

  return Object.entries(processedData)
    .flatMap(([user, entries]) => entries.map((entry) => ({ ...entry, user, workoutKey: `${entry.date}__${user}__${entry.dayLabel}` })))
    .sort((a, b) => parseTrainingDate(b.date) - parseTrainingDate(a.date));
}

function getRememberedKeyId(vaultId, remoteUserId) {
  return remoteUserId ? `${remoteUserId}:${vaultId}` : vaultId;
}

function buildManualWorkoutText({ user, date, dayLabel, entries, routineId, sessionId, workoutId, plannedSets, startedAt, endedAt }) {
  const chatDate = inputToDisplayDate(date);
  const timestamp = '12:00';
  const prefix = `[${chatDate}, ${timestamp}] ${user}:`;
  const lines = [`${prefix} ### ${dayLabel || 'Entrenamiento manual'} ###`];
  if (workoutId || (routineId && sessionId)) {
    lines.push(`${prefix} ${workoutSessionPrefix} ${JSON.stringify({ routineId, sessionId, workoutId, plannedSets, startedAt, endedAt })}`);
  }

  entries.forEach((entry) => {
    if (isCardio(entry)) {
      const { exercise, durationMinutes, distanceKm } = entry;
      lines.push(`${prefix} ${cardioEntryPrefix} ${JSON.stringify({ exercise, durationMinutes, distanceKm })}`);
      return;
    }
    lines.push(`${prefix} GYM_TRACKER_EXERCISE: ${entry.exercise}`);
    lines.push(`${prefix} ${entry.sets} x ${entry.reps} x ${entry.weight}`);
  });

  return lines.join('\n');
}

function countParsedEntries(data) {
  return Object.values(data || {}).reduce((total, entries) => total + entries.length, 0);
}

function getLatestExerciseWeight(trainingEntries, user, exercise) {
  const latestEntry = trainingEntries.find((entry) => !isCardio(entry) && entry.user === user && entry.exercise === exercise);
  return latestEntry?.weight ?? null;
}
