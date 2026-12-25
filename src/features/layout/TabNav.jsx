import { ClipboardList, House, LayoutTemplate, TrendingUp } from 'lucide-react';

const tabs = [
  { id: 'today', label: 'Hoy', icon: House, children: ['training'] },
  { id: 'routines', label: 'Rutinas', icon: LayoutTemplate, children: [] },
  { id: 'records', label: 'Historial', icon: ClipboardList, children: ['calendar'] },
  { id: 'progress', label: 'Progreso', icon: TrendingUp, children: ['general', 'cardioProgress'] },
];

export default function TabNav({ activeTab, hideOnMobile, onTabChange, className = '' }) {
  const activeIndex = tabs.findIndex(({ id, children }) => id === activeTab || children.includes(activeTab));

  return (
    <nav aria-label="Navegación principal" className={`fixed bottom-0 inset-x-0 z-30 border-t border-slate-700 bg-slate-900/95 backdrop-blur md:static md:rounded-2xl md:border md:mb-6 pb-[env(safe-area-inset-bottom)] ${hideOnMobile ? 'hidden md:block' : ''} ${className}`}>
      <div className="mx-auto max-w-3xl p-2">
        <div className="relative grid grid-cols-4">
          {tabs.map(({ id, label, icon }, index) => {
            const Icon = icon;
            const active = index === activeIndex;
            return (
              <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => onTabChange(id)} className={`mx-0.5 min-h-12 rounded-xl text-xs sm:text-sm font-bold flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 motion-safe:transition-colors ${active ? 'bg-emerald-500/10 text-emerald-300' : 'text-slate-300 hover:bg-slate-800'}`}>
                <Icon size={19} />{label}
              </button>
            );
          })}
          {activeIndex >= 0 && (
            <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 flex w-1/4 justify-center motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out" style={{ transform: `translateX(${activeIndex * 100}%)` }}>
              <span className="h-0.5 w-7 rounded-full bg-emerald-400" />
            </span>
          )}
        </div>
      </div>
    </nav>
  );
}
