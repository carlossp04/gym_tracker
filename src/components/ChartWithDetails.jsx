import { useState } from 'react';
import { LineChart, ResponsiveContainer, Tooltip } from 'recharts';

export default function ChartWithDetails({ data, heightClass, detail, children }) {
  const [detailBar, setDetailBar] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);

  function selectPoint({ activeTooltipIndex }) {
    if (activeTooltipIndex != null) setSelectedIndex(Number(activeTooltipIndex));
  }

  const latestIndex = data.length - 1;
  const defaultIndex = selectedIndex !== null && selectedIndex <= latestIndex ? selectedIndex : latestIndex;

  return (
    <>
      <div className={`w-full ${heightClass}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 30, bottom: 10, left: 0 }} onClick={selectPoint}>
            {children}
            {detailBar && <Tooltip portal={detailBar} defaultIndex={defaultIndex} content={detail} isAnimationActive={false} />}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div ref={setDetailBar} role="region" aria-label="Detalle del gráfico" className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3" />
    </>
  );
}
