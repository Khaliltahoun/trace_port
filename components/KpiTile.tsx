import clsx from 'clsx';

export function KpiTile({
  label,
  value,
  unit,
  hint,
  delta,
  tone = 'default',
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  delta?: { value: string; positive?: boolean };
  tone?: 'default' | 'success' | 'warning' | 'danger';
}) {
  const toneCls = {
    default: '',
    success: 'before:bg-ocp-500',
    warning: 'before:bg-signal-amber',
    danger: 'before:bg-signal-red',
  }[tone];

  return (
    <div
      className={clsx(
        'kpi-tile relative before:absolute before:inset-x-0 before:top-0 before:h-[3px]',
        toneCls,
      )}
    >
      <div className="eyebrow mb-3 flex items-center justify-between">
        <span>{label}</span>
        {delta && (
          <span
            className={clsx(
              'tabular',
              delta.positive ? 'text-ocp-700' : 'text-signal-red',
            )}
          >
            {delta.positive ? '▲' : '▼'} {delta.value}
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="kpi-num tabular">{value}</span>
        {unit && (
          <span className="font-mono text-[12px] text-bone-500 tracking-wider">
            {unit}
          </span>
        )}
      </div>
      {hint && (
        <div className="mt-2 text-[12px] text-bone-500 font-mono">{hint}</div>
      )}
    </div>
  );
}
