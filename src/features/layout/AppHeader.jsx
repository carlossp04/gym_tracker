import { Dumbbell, Lock, PanelTopClose, PanelTopOpen, Settings } from 'lucide-react';
import { useId } from 'react';

export default function AppHeader({ collapsed, floating, onToggle, onReset, onToggleSettings, isSettingsOpen }) {
  const controlsId = useId();
  const toggleLabel = collapsed ? 'Expandir barra superior' : 'Colapsar barra superior';
  const ToggleIcon = collapsed ? PanelTopOpen : PanelTopClose;
  const placement = floating ? 'fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))]' : 'sticky top-0 py-1';

  return (
    <header className={`z-20 px-4 ${collapsed ? `pointer-events-none ${placement}` : 'sticky top-0 border-b border-slate-800 bg-slate-900/80 py-4 backdrop-blur-md'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-end gap-1 sm:gap-2">
        <div id={controlsId} className={collapsed ? 'hidden' : 'flex min-w-0 flex-1 items-center justify-between'}>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2">
              <Dumbbell size={24} className="text-emerald-400" />
            </div>
            <h1 className="hidden text-xl font-bold tracking-tight sm:block">
              Gym<span className="text-emerald-400">Tracker</span>
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button type="button" onClick={onToggleSettings} aria-expanded={isSettingsOpen} aria-current={isSettingsOpen ? 'page' : undefined} className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-800 aria-[current=page]:bg-slate-800 aria-[current=page]:text-emerald-300 sm:px-3">
              <Settings size={18} /> Ajustes
            </button>
            <button type="button" onClick={onReset} className="flex min-h-11 items-center gap-2 rounded-lg bg-[#E65F57] px-2 py-2 text-sm font-bold text-white shadow-lg shadow-red-900/20 transition-all hover:bg-[#d44b43] sm:px-3">
              <Lock size={18} /> Bloquear
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={controlsId}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={onToggle}
          className={`grid size-11 shrink-0 place-items-center rounded-lg text-slate-200 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 ${collapsed ? 'pointer-events-auto border border-slate-700 bg-slate-900/95 shadow-lg' : 'bg-slate-800'}`}
        >
          <ToggleIcon size={20} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
