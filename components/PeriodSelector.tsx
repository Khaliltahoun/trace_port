'use client';
import { useRouter, useSearchParams } from 'next/navigation';

export function PeriodSelector({
  current,
  options,
}: {
  current: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const search = useSearchParams();
  return (
    <div className="flex items-center gap-3">
      <label className="eyebrow">PÉRIODE</label>
      <select
        defaultValue={current}
        onChange={(e) => {
          const params = new URLSearchParams(search?.toString() || '');
          params.set('mois', e.target.value);
          router.push(`?${params.toString()}`);
        }}
        className="select font-mono !text-[12px] !py-2 !pr-8"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
