import { db } from '@/lib/db';
import { computeKpi, paretoCauses, arretsParCircuit } from '@/lib/kpi';
import { moisDisponibles, periodeFromMois, moisActuelOuDernier } from '@/lib/period';
import { PageHeader } from '@/components/PageHeader';
import { formatDuration, formatNumber, formatPct, monthLabel } from '@/lib/format';
import { PeriodSelector } from '@/components/PeriodSelector';

export default async function RapportsPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  const sp = await searchParams;
  const mois = sp.mois || moisActuelOuDernier();
  const periode = periodeFromMois(mois);
  const kpi = computeKpi(periode);
  const pareto = paretoCauses(periode, 32);
  const circuits = arretsParCircuit(periode);
  const moisOptions = moisDisponibles();

  return (
    <div className="fadeup">
      <PageHeader
        num="02"
        eyebrow="Rapports"
        title="Synthèse mensuelle"
        description="Rapport mensuel équivalent à la feuille « Synthèses » du fichier Excel — généré automatiquement à partir des données saisies."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'PILOTAGE' }, { label: 'RAPPORTS' }]}
        actions={
          <>
            <PeriodSelector current={mois} options={moisOptions} />
            <a
              href={`/api/export?mois=${mois}`}
              className="btn"
            >
              Exporter CSV
            </a>
          </>
        }
      />

      <div className="px-8 py-8 print:p-0">
        {/* Cartouche style document OCP */}
        <div className="surface mb-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 hairline border-b">
            <Cartouche label="Entité" value="OCP — Port de Casablanca" />
            <Cartouche label="Service" value="MANUTENTION" />
            <Cartouche label="Référence" value="F-QE-721-01-02" />
            <Cartouche label="Période" value={monthLabel(mois)} />
          </div>
          <div className="px-6 py-5">
            <div className="eyebrow eyebrow-ocp mb-1">Rapport mensuel d'activité</div>
            <h2 className="text-[26px] font-bold leading-tight">
              Bilan &amp; synthèse — <span className="text-ocp-700">{monthLabel(mois)}</span>
            </h2>
          </div>
        </div>

        {/* KPI synthétiques */}
        <Section eyebrow="A" title="Indicateurs synthétiques">
          <div className="grid grid-cols-2 lg:grid-cols-4">
            <KpiBox label="TRS Global"        value={formatPct(kpi.trsGlobal)} />
            <KpiBox label="TRS Exploitation"  value={formatPct(kpi.trsExploitation)} />
            <KpiBox label="TRS Maintenance"   value={formatPct(kpi.trsMaintenance)} />
            <KpiBox label="TRG"               value={formatPct(kpi.trgExploitation)} />
            <KpiBox label="Tonnage pesé"      value={formatNumber(kpi.tonnagePesage) + ' t'} />
            <KpiBox label="Connaissement"     value={formatNumber(kpi.tonnageConnaissement) + ' t'} />
            <KpiBox label="Heures de marche"  value={formatDuration(kpi.heuresMarche)} />
            <KpiBox label="Débit horaire"     value={formatNumber(kpi.debitHoraire, { fraction: 0 }) + ' t/h'} />
          </div>
        </Section>

        {/* Tableau Pareto complet */}
        <Section eyebrow="B" title="Pareto — Causes d'arrêt par durée">
          <table className="t-grid">
            <thead>
              <tr>
                <th className="!w-12">#</th>
                <th>Nature</th>
                <th>Famille</th>
                <th className="!text-right">Durée</th>
                <th className="!text-right">Nb</th>
                <th className="!text-right">%</th>
                <th className="!text-right">Cumul %</th>
                <th>Représentation</th>
              </tr>
            </thead>
            <tbody>
              {pareto.map((p, i) => (
                <tr key={p.natureId}>
                  <td className="font-mono text-bone-400">{(i + 1).toString().padStart(2, '0')}</td>
                  <td className="font-medium">{p.libelle}</td>
                  <td><span className="tag">{p.famille}</span></td>
                  <td className="font-mono tabular !text-right">{formatDuration(p.dureeMin)}</td>
                  <td className="font-mono tabular !text-right">{p.nbArrets}</td>
                  <td className="font-mono tabular !text-right">{formatPct(p.pct)}</td>
                  <td className="font-mono tabular !text-right text-bone-500">{formatPct(p.cumulPct)}</td>
                  <td className="!w-[200px]">
                    <div className="relative h-2 bg-bone-100">
                      <div className="pareto-bar" style={{ width: `${p.pct * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {/* Tableau circuits */}
        <Section eyebrow="C" title="Performance par circuit">
          <table className="t-grid">
            <thead>
              <tr>
                <th>Circuit</th>
                <th>Famille</th>
                <th className="!text-right">Total arrêts</th>
                <th className="!text-right">Nb évènements</th>
                <th className="!text-right">% du total</th>
              </tr>
            </thead>
            <tbody>
              {circuits.map((c) => {
                const total = circuits.reduce((s, x) => s + x.dureeMin, 0) || 1;
                return (
                  <tr key={c.circuitId ?? 'null'}>
                    <td className="font-mono font-semibold">{c.code ?? '—'}</td>
                    <td>{c.famille ?? '—'}</td>
                    <td className="font-mono tabular !text-right">{formatDuration(c.dureeMin)}</td>
                    <td className="font-mono tabular !text-right">{c.nbArrets}</td>
                    <td className="font-mono tabular !text-right">{formatPct(c.dureeMin / total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Section>

        <div className="mt-10 pt-6 hairline border-t flex items-center justify-between text-[11px] font-mono text-bone-500">
          <span>Document généré automatiquement par TRACE-PORT.</span>
          <span>Page 1 / 1 — {new Date().toLocaleString('fr-FR')}</span>
        </div>
      </div>
    </div>
  );
}

function Section({
  eyebrow, title, children,
}: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <header className="mb-4">
        <div className="eyebrow eyebrow-ocp">{eyebrow}</div>
        <h3 className="text-[20px] font-bold leading-tight">{title}</h3>
      </header>
      <div className="surface overflow-x-auto">{children}</div>
    </section>
  );
}

function KpiBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi-tile">
      <div className="eyebrow mb-2">{label}</div>
      <div className="kpi-num tabular !text-[28px]">{value}</div>
    </div>
  );
}

function Cartouche({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-5 py-3 hairline-strong border-r last:border-r-0">
      <div className="eyebrow !text-[9px]">{label}</div>
      <div className="font-mono text-[13px] text-ink mt-0.5">{value}</div>
    </div>
  );
}
