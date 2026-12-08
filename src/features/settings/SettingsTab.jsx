import { Bell, Bot, Download, Dumbbell, Timer, Upload } from 'lucide-react';
import { useState } from 'react';
import { getNotificationPermission, requestNotificationPermission } from '../../lib/useRestNotifications';
import RestDurationControls from './RestDurationControls';

const actionClasses = 'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-slate-800 px-4 py-3 text-left text-sm font-bold text-slate-100 hover:bg-slate-700 focus-within:ring-2 focus-within:ring-emerald-400';

export default function SettingsTab({ restSeconds, onRestSecondsChange, notificationsEnabled, onNotificationsChange, onNavigate, onExport, onImport }) {
  const [permission, setPermission] = useState(getNotificationPermission);

  async function askForPermission() {
    setPermission(await requestNotificationPermission());
  }

  return (
    <div className="view-enter mx-auto max-w-3xl space-y-5">
      <h2 className="text-2xl font-black text-white">Ajustes</h2>

      <section aria-labelledby="rest-settings-title" className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <h3 id="rest-settings-title" className="flex items-center gap-2 text-lg font-bold">
          <Timer size={20} className="text-emerald-300" /> Descanso entre series
        </h3>
        <div>
          <p className="text-sm text-slate-400">La duración se aplica al marcar la próxima serie.</p>
          <RestDurationControls restSeconds={restSeconds} onRestSecondsChange={onRestSecondsChange} />
        </div>
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold">
            <Bell size={18} className="shrink-0 text-emerald-300" />
            <span className="flex-1">Notificación al terminar el descanso</span>
            <input
              type="checkbox"
              role="switch"
              checked={notificationsEnabled}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                onNotificationsChange(enabled);
                if (enabled) void askForPermission();
              }}
              className="peer sr-only"
            />
            <span aria-hidden="true" className="relative h-6 w-11 rounded-full bg-slate-700 after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-emerald-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-300" />
          </label>
          <p className="text-sm text-slate-400">Este ajuste se guarda en este navegador. Mantén GymTracker abierto durante el descanso.</p>
          {notificationsEnabled && permission !== 'granted' && (
            <div className="space-y-2 text-sm text-slate-300" role="status">
              <p>{permission === 'denied'
                ? 'El navegador ha bloqueado las notificaciones. Puedes permitirlas en los ajustes del sitio. El aviso aparece dentro de GymTracker.'
                : 'El aviso aparece dentro de GymTracker. Las notificaciones del sistema requieren permiso del navegador.'}</p>
              {permission === 'default' && <button type="button" onClick={askForPermission} className="min-h-11 font-bold text-emerald-300">Permitir notificaciones del navegador</button>}
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="data-settings-title" className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <h3 id="data-settings-title" className="text-lg font-bold">Datos y herramientas</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => onNavigate('exercises')} className={actionClasses}><Dumbbell size={18} className="shrink-0 text-emerald-300" /> Gestionar ejercicios</button>
          <button type="button" onClick={() => onNavigate('aiResume')} className={actionClasses}><Bot size={18} className="shrink-0 text-emerald-300" /> Exportar resumen para IA</button>
          <button type="button" onClick={onExport} className={actionClasses}><Download size={18} className="shrink-0 text-emerald-300" /> Descargar copia de seguridad</button>
          <label className={actionClasses}>
            <Upload size={18} className="shrink-0 text-emerald-300" /> Restaurar copia de seguridad
            <input type="file" accept=".txt,.json" className="sr-only" onChange={onImport} />
          </label>
        </div>
      </section>
    </div>
  );
}
