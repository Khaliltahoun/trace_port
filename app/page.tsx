import { computeKpi, paretoCauses, arretsParCircuit, serieJournaliere } from '@/lib/kpi';
import { moisDisponibles, periodeFromMois, moisActuelOuDernier } from '@/lib/period';
import { db } from '@/lib/db';
import { formatDuration, formatNumber, formatPct, formatDateTime, monthLabel } from '@/lib/format';
import { PageHeader } from '@/components/PageHeader';
import { KpiTile } from '@/components/KpiTile';
import { ParetoChart } from '@/components/ParetoChart';
import { SerieChart } from '@/components/SerieChart';
import { CircuitBars } from '@/components/CircuitBars';
import { PeriodSelector } from '@/components/PeriodSelector';
import Link from 'next/link';
import clsx from 'clsx';

type RecentArret = {
  id: number;
  date_arret: string;
  heure_debut: string;
  heure_fin: string | null;
  duree_min: number | null;
  nature: string;
  famille: string;
  circuit: string | null;
  affectation: string | null;
  description: string | null;
};

const tagFor = (famille: string) =>
  ({
    EXPLOITATION: 'tag tag-exploit',
    MAINTENANCE: 'tag tag-maint',
    NAVIRE: 'tag tag-navire',
    EXTERNE: 'tag tag-externe',
    PLANIFIE: 'tag tag-planifie',
  } as Record<string, string>)[famille] || 'tag';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  const sp = await searchParams;
  const mois = sp.mois || moisActuelOuDernier();
  const periode = periodeFromMois(mois);
  const moisOptions = moisDisponibles();

  const kpi = computeKpi(periode);
  const pareto = paretoCauses(periode, 10);
  const circuits = arretsParCircuit(periode);
  const serie = serieJournaliere(periode);

  const recents = db().prepare(`
    SELECT a.id, a.date_arret, a.heure_debut, a.heure_fin, a.duree_min,
           n.libelle AS nature, n.famille AS famille,
           c.code AS circuit, a.affectation, a.description
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    LEFT JOIN circuit c ON c.id = a.circuit_id
    WHERE a.date_arret BETWEEN ? AND ?
    ORDER BY a.heure_debut DESC
    LIMIT 10
  `).all(periode.debut, periode.fin) as RecentArret[];

  const dispoLabel = monthLabel(mois);

  return (
    <div className="fadeup">
      <PageHeader
        num="01"
        eyebrow="Dashboard temps réel"
        title="État des opérations"
        description={`Vue consolidée du service Manutention pour ${dispoLabel}. KPI recalculés à chaque saisie d'arrêt.`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'PILOTAGE' }, { label: 'DASHBOARD' }]}
        actions={
          <>
            <PeriodSelector current={mois} options={moisOptions} />
            <Link href="/arrets/nouveau" className="btn">
              + Nouvel arrêt
            </Link>
          </>
        }
      />

      {/* KPI rangée principale */}
      <section className="px-8 pt-8">
        <div className="section-rule mb-4">
          <span className="eyebrow eyebrow-ocp">A · Indicateurs synthétiques</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 fadeup fadeup-1">
          <KpiTile
            label="TRS Global"
            value={formatPct(kpi.trsGlobal, 1)}
            tone={kpi.trsGlobal > 0.6 ? 'success' : kpi.trsGlobal > 0.4 ? 'warning' : 'danger'}
            hint={`AO ${formatDuration(kpi.affectationOuverture)}`}
          />
          <KpiTile
            label="TRS Exploitation"
            value={formatPct(kpi.trsExploitation, 1)}
            hint={`Arrêts exploit. ${formatDuration(kpi.arretsExploitation)}`}
          />
          <KpiTile
            label="TRS Maintenance"
            value={formatPct(kpi.trsMaintenance, 1)}
            hint={`Arrêts maint. ${formatDuration(kpi.arretsMaintenance)}`}
          />
          <KpiTile
            label="TRG"
            value={formatPct(kpi.trgExploitation, 1)}
            hint={`Marche ${formatDuration(kpi.heuresMarche)}`}
          />
          <KpiTile
            label="Débit horaire"
            value={formatNumber(kpi.debitHoraire, { fraction: 0 })}
            unit="t/h"
            tone={kpi.debitHoraire >= 750 ? 'success' : 'warning'}
            hint={`Cible 750 t/h`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mt-[-1px]">
          <KpiTile
            label="Tonnage pesé"
            value={formatNumber(kpi.tonnagePesage)}
            unit="t"
            hint={`Connaissement ${formatNumber(kpi.tonnageConnaissement)} t`}
          />
          <KpiTile
            label="Navires chargés"
            value={String(kpi.nbNavires)}
            unit="navires"
            hint={`${kpi.nbTrains} trains déchargés`}
          />
          <KpiTile
            label="Total arrêts"
            value={formatDuration(kpi.arretsTotal)}
            hint={`${kpi.nbArrets} évènements saisis`}
          />
          <KpiTile
            label="Saisie temps réel"
            value="LIVE"
            unit=""
            hint="Dernière màj synchrone"
            tone="success"
          />
        </div>
      </section>

      {/* Pareto + Tendance journalière */}
      <section className="px-8 pt-12 pb-2 grid grid-cols-1 xl:grid-cols-3 gap-6 fadeup fadeup-2">
        <div className="xl:col-span-2 surface p-6">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <div className="eyebrow eyebrow-ocp">B · Pareto des causes d'arrêt</div>
              <h2 className="text-[20px] font-bold leading-tight mt-1">Top causes — analyse ABC</h2>
            </div>
            <div className="hidden md:flex items-center gap-3 text-[10px] font-mono tracking-wider text-bone-500">
              <span className="flex items-center gap-1.5"><span className="tick" /> Cumul</span>
              <span className="flex items-center gap-1.5"><span className="tick tick-amber" /> Exploitation</span>
              <span className="flex items-center gap-1.5"><span className="tick tick-red" /> Maintenance</span>
              <span className="flex items-center gap-1.5"><span className="tick" style={{ background: '#1E5A8A' }} /> Navire</span>
            </div>
          </div>
          <ParetoChart data={pareto} />
        </div>

        <div className="surface p-6">
          <div className="mb-4">
            <div className="eyebrow eyebrow-ocp">C · Performance par circuit</div>
            <h2 className="text-[20px] font-bold leading-tight mt-1">Charge des circuits</h2>
          </div>
          <CircuitBars data={circuits} />
        </div>
      </section>

      <section className="px-8 pt-6 pb-2 grid grid-cols-1 xl:grid-cols-3 gap-6 fadeup fadeup-3">
        <div className="xl:col-span-2 surface p-6">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <div className="eyebrow eyebrow-ocp">D · Tendance journalière</div>
              <h2 className="text-[20px] font-bold leading-tight mt-1">Arrêts vs. tonnage — {dispoLabel}</h2>
            </div>
          </div>
          <SerieChart data={serie} />
        </div>

        <div className="surface p-6">
          <div className="eyebrow eyebrow-ocp">E · Familles d'arrêts</div>
          <h2 className="text-[20px] font-bold leading-tight mt-1 mb-5">Répartition par famille</h2>
          <FamilleBreakdown kpi={kpi} />
        </div>
      </section>

      {/* Tableau des derniers arrêts */}
      <section className="px-8 py-8 fadeup fadeup-4">
        <div className="section-rule mb-4">
          <span className="eyebrow eyebrow-ocp">F · Journal récent</span>
        </div>
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th>Date · Début</th>
                <th>Durée</th>
                <th>Circuit</th>
                <th>Nature</th>
                <th>Affectation</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {recents.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-[12px]">{formatDateTime(r.heure_debut)}</td>
                  <td className="font-mono tabular text-[13px]">{formatDuration(r.duree_min)}</td>
                  <td className="font-mono">{r.circuit ?? '—'}</td>
                  <td>
                    <span className={tagFor(r.famille)}>{r.nature}</span>
                  </td>
                  <td className="text-bone-700">{r.affectation ?? '—'}</td>
                  <td className="text-bone-600 text-[12.5px] max-w-[320px] truncate">
                    {r.description ?? '—'}
                  </td>
                </tr>
              ))}
              {recents.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-bone-400 italic py-8">
                    Aucun arrêt sur cette période.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="px-4 py-3 hairline border-t flex items-center justify-between bg-bone-100">
            <span className="text-[12px] text-bone-500 font-mono">
              {recents.length} dernières saisies
            </span>
            <Link href="/arrets" className="btn-secondary btn !h-8">
              Voir tout le journal →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function FamilleBreakdown({ kpi }: { kpi: ReturnType<typeof computeKpi> }) {
  const items = [
    { label: 'Exploitation', val: kpi.arretsExploitation, color: '#C2820B' },
    { label: 'Maintenance', val: kpi.arretsMaintenance, color: '#B91C1C' },
    { label: 'Navire', val: kpi.arretsNavire, color: '#1E5A8A' },
    { label: 'Externe', val: kpi.arretsExterne, color: '#4D493B' },
    { label: 'Planifié', val: kpi.arretsPlanifie, color: '#006837' },
  ];
  const total = items.reduce((s, i) => s + i.val, 0) || 1;
  return (
    <div className="space-y-4">
      <div className="h-3 flex hairline border w-full overflow-hidden">
        {items.map((i) => (
          <div
            key={i.label}
            style={{ width: `${(i.val / total) * 100}%`, background: i.color }}
            title={`${i.label} ${formatPct(i.val / total)}`}
          />
        ))}
      </div>
      <ul className="space-y-2.5">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2 text-[13px]">
            <span className="w-2 h-2" style={{ background: i.color }} />
            <span className="flex-1">{i.label}</span>
            <span className="font-mono tabular text-bone-600 text-[12px]">
              {formatDuration(i.val)} <span className="text-bone-400">·</span>{' '}
              {formatPct(i.val / total, 0)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
