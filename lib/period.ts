import { db } from './db';
import type { KpiPeriode } from './kpi';

export function moisDisponibles(): { value: string; label: string }[] {
  const rows = db().prepare(`
    SELECT DISTINCT substr(date_arret,1,7) AS mois FROM arret
    UNION SELECT DISTINCT substr(date_journee,1,7) FROM tonnage
    UNION SELECT DISTINCT substr(date_journee,1,7) FROM navire
    UNION SELECT DISTINCT substr(date_journee,1,7) FROM train
  `).all() as { mois: string }[];
  const set = new Set(rows.map((r) => r.mois).filter(Boolean));
  return Array.from(set).sort().reverse().map((m) => ({
    value: m,
    label: monthLabel(m),
  }));
}

export function periodeFromMois(mois: string): KpiPeriode {
  const [y, m] = mois.split('-').map(Number);
  const debut = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
  const fin = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { debut, fin };
}

export function moisActuelOuDernier(): string {
  const max = (db().prepare(`SELECT MAX(date_arret) AS d FROM arret`).get() as any).d as string | null;
  if (max) return max.slice(0, 7);
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(yyyymm: string) {
  const [y, m] = yyyymm.split('-').map(Number);
  return new Date(y, m - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}
