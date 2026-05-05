import { formatDuration } from '@/lib/format';
import type { ArretParCircuit } from '@/lib/kpi';

export function CircuitBars({ data }: { data: ArretParCircuit[] }) {
  const max = Math.max(...data.map((d) => d.dureeMin), 1);
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.circuitId ?? 'null'} className="grid grid-cols-[80px_1fr_auto] gap-3 items-center">
          <div className="font-mono text-[12px] text-bone-700">{d.code ?? '—'}</div>
          <div className="relative h-6 bg-bone-100 hairline border">
            <div
              className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-ocp-700 to-ocp-500"
              style={{ width: `${(d.dureeMin / max) * 100}%` }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[10.5px] font-mono text-white drop-shadow-sm">
                {d.nbArrets} arrêt{d.nbArrets > 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <div className="font-mono text-[12px] tabular text-ink min-w-[60px] text-right">
            {formatDuration(d.dureeMin)}
          </div>
        </div>
      ))}
      {data.length === 0 && (
        <div className="text-bone-400 text-sm italic">Aucun arrêt sur la période.</div>
      )}
    </div>
  );
}
