export function formatDuration(min: number | null | undefined): string {
  if (min == null) return '—';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}min`;
  return `${h}h ${String(m).padStart(2, '0')}`;
}

export function formatDurationLong(min: number | null | undefined): string {
  if (min == null) return '—';
  const d = Math.floor(min / (60 * 24));
  const h = Math.floor((min % (60 * 24)) / 60);
  const m = Math.round(min % 60);
  const parts: string[] = [];
  if (d) parts.push(`${d}j`);
  parts.push(`${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`);
  return parts.join(' ');
}

export function formatNumber(v: number | null | undefined, opts: { fraction?: number } = {}): string {
  if (v == null || isNaN(v)) return '—';
  const fr = opts.fraction ?? 0;
  return v.toLocaleString('fr-FR', {
    minimumFractionDigits: fr,
    maximumFractionDigits: fr,
  });
}

export function formatPct(v: number | null | undefined, fraction = 1): string {
  if (v == null || isNaN(v)) return '—';
  return (v * 100).toLocaleString('fr-FR', {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }) + ' %';
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function monthLabel(yyyymm: string): string {
  const [y, m] = yyyymm.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}
