import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { formatNumber, monthLabel, formatDate } from '@/lib/format';
import { InlineForm } from '@/components/InlineForm';
import { RowActions } from '@/components/RowActions';
import { PeriodSelector } from '@/components/PeriodSelector';
import { createTonnage, deleteTonnage } from '@/lib/actions';
import Link from 'next/link';

type Row = { id: number; date_journee: string; qualite: string; type_mesure: string; tonnage: number };

export default async function TonnagePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; mois?: string }>;
}) {
  const sp = await searchParams;
  const D = db();
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as { id: number; code: string }[];

  const moisDispo = (D.prepare(`SELECT DISTINCT substr(date_journee,1,7) AS m FROM tonnage ORDER BY m DESC`).all() as any[]).map((x) => x.m);
  const mois = sp.mois || moisDispo[0] || '';

  // Pivot mensuel
  const rowsAgg = D.prepare(`
    SELECT substr(t.date_journee,1,7) AS mois, q.code AS qualite,
           SUM(CASE WHEN t.type_mesure='PESAGE' THEN t.tonnage END) AS pesage,
           SUM(CASE WHEN t.type_mesure='CONNAISSEMENT' THEN t.tonnage END) AS connaissement
    FROM tonnage t INNER JOIN qualite q ON q.id = t.qualite_id
    GROUP BY mois, q.code
    ORDER BY mois DESC, q.code
  `).all() as { mois: string; qualite: string; pesage: number; connaissement: number }[];

  const moisAggDispo = Array.from(new Set(rowsAgg.map((r) => r.mois))).sort().reverse();
  const qualitesAggDispo = Array.from(new Set(rowsAgg.map((r) => r.qualite))).sort();
  const pivot = new Map<string, Map<string, number>>();
  for (const r of rowsAgg) {
    if (!pivot.has(r.mois)) pivot.set(r.mois, new Map());
    pivot.get(r.mois)!.set(r.qualite, r.pesage || 0);
  }
  const totalPesage = rowsAgg.reduce((s, r) => s + (r.pesage || 0), 0);
  const totalConn = rowsAgg.reduce((s, r) => s + (r.connaissement || 0), 0);

  // Lignes brutes du mois sélectionné (pour le tableau CRUD)
  const rows = mois ? D.prepare(`
    SELECT t.id, t.date_journee, q.code AS qualite, t.type_mesure, t.tonnage
    FROM tonnage t INNER JOIN qualite q ON q.id = t.qualite_id
    WHERE substr(t.date_journee,1,7) = ?
    ORDER BY t.date_journee DESC, q.code, t.type_mesure
    LIMIT 500
  `).all(mois) as Row[] : [];

  return (
    <div className="fadeup">
      <PageHeader
        num="05"
        eyebrow="Tonnage"
        title="Bilan tonnage phosphate"
        description="Suivi des tonnages journaliers par qualité — mesures pesage, connaissement, draft, bascule."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'EXPLOITATION' }, { label: 'TONNAGE' }]}
      />

      {sp.ok && (
        <div className="mx-8 mt-5 banner">
          ✓ Mesure {sp.ok === 'update' ? 'mise à jour' : 'enregistrée'}.
        </div>
      )}

      <section className="px-8 pt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        <KpiBox label="Pesage total" value={formatNumber(totalPesage)} unit="t" />
        <KpiBox label="Connaissement total" value={formatNumber(totalConn)} unit="t" />
        <KpiBox
          label="Écart connaissement / pesage"
          value={formatNumber(totalConn - totalPesage, { fraction: 0 })}
          unit={totalPesage ? ((totalConn - totalPesage) / totalPesage * 100).toFixed(2) + ' %' : '—'}
        />
      </section>

      <div className="px-8 pt-6">
        <InlineForm label="+ Ajouter une mesure de tonnage">
          <form action={createTonnage} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div className="field">
              <label className="field-label">Date<span className="req">*</span></label>
              <input type="date" name="date_journee" required className="input" defaultValue={new Date().toISOString().slice(0, 10)} />
            </div>
            <div className="field">
              <label className="field-label">Qualité<span className="req">*</span></label>
              <select name="qualite_id" required className="select">
                {qualites.map((q) => <option key={q.id} value={q.id}>{q.code}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Type<span className="req">*</span></label>
              <select name="type_mesure" required className="select">
                <option value="PESAGE">Pesage</option>
                <option value="CONNAISSEMENT">Connaissement</option>
                <option value="DRAFT">Draft</option>
                <option value="BASCULE">Bascule</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Tonnage (t)<span className="req">*</span></label>
              <input type="number" name="tonnage" required min="0" step="1" className="input" placeholder="ex. 12000" />
            </div>
            <button type="submit" className="btn">Enregistrer</button>
          </form>
        </InlineForm>
      </div>

      {/* Pivot mensuel */}
      <section className="px-8 py-6 fadeup fadeup-2">
        <div className="section-rule">
          <span className="eyebrow eyebrow-ocp">A · Pivot mensuel par qualité (pesage)</span>
        </div>
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th>Mois</th>
                {qualitesAggDispo.map((q) => <th key={q} className="!text-center">{q}</th>)}
                <th className="!text-right">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {moisAggDispo.map((m) => {
                const r = pivot.get(m)!;
                const total = qualitesAggDispo.reduce((s, q) => s + (r.get(q) || 0), 0);
                return (
                  <tr key={m}>
                    <td className="font-bold capitalize">{monthLabel(m)}</td>
                    {qualitesAggDispo.map((q) => (
                      <td key={q} className="tabular !text-center">
                        {r.get(q) ? formatNumber(r.get(q)!) : <span className="text-bone-300">—</span>}
                      </td>
                    ))}
                    <td className="tabular !text-right font-bold">{formatNumber(total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Détail journalier — CRUD */}
      <section className="px-8 pb-8 fadeup fadeup-3">
        <div className="section-rule flex items-center justify-between">
          <span className="eyebrow eyebrow-ocp">B · Détail journalier {mois ? `— ${monthLabel(mois)}` : ''}</span>
          {moisDispo.length > 0 && (
            <PeriodSelector
              current={mois}
              options={moisDispo.map((m) => ({ value: m, label: monthLabel(m) }))}
            />
          )}
        </div>
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th>Date</th><th>Qualité</th><th>Type</th>
                <th className="!text-right">Tonnage (t)</th>
                <th className="!text-right !w-[110px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="tabular">{formatDate(r.date_journee)}</td>
                  <td><span className="tag">{r.qualite}</span></td>
                  <td className="text-[12px] text-bone-600">{r.type_mesure}</td>
                  <td className="tabular !text-right font-bold">{formatNumber(r.tonnage)}</td>
                  <td className="!text-right">
                    <RowActions
                      id={r.id}
                      editHref={`/tonnage/${r.id}/modifier`}
                      deleteAction={deleteTonnage}
                      confirmLabel={`Supprimer cette mesure ?`}
                    />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={5} className="text-center py-10 italic text-bone-400">
                  Aucune mesure pour ce mois.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function KpiBox({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="kpi-tile">
      <div className="eyebrow mb-2">{label}</div>
      <div className="kpi-num tabular">{value}</div>
      {unit && <div className="text-[12px] text-bone-500 mt-1.5">{unit}</div>}
    </div>
  );
}
