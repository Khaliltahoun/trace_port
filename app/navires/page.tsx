import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { formatNumber, formatDuration, formatDateTime, monthLabel } from '@/lib/format';
import { PeriodSelector } from '@/components/PeriodSelector';
import { InlineForm } from '@/components/InlineForm';
import { RowActions } from '@/components/RowActions';
import { createNavire, deleteNavire } from '@/lib/actions';

type NavireRow = {
  id: number; numero: number | null; nom: string; poste: number | null;
  qualite: string | null; debut: string | null; fin: string | null; duree_min: number | null;
  bascule: number | null; connaissement: number | null; ecart: number | null;
};

export default async function NaviresPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const D = db();
  const moisDispo = (D.prepare(`SELECT DISTINCT substr(date_journee,1,7) AS m FROM navire WHERE m IS NOT NULL ORDER BY m DESC`).all() as any[]).map((x) => x.m);
  const mois = sp.mois || moisDispo[0] || new Date().toISOString().slice(0, 7);
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as { id: number; code: string }[];

  const navires = D.prepare(`
    SELECT n.id, n.numero, n.nom, n.poste,
           q.code AS qualite, n.debut, n.fin, n.duree_min,
           n.bascule, n.connaissement, n.ecart
    FROM navire n
    LEFT JOIN qualite q ON q.id = n.qualite_id
    WHERE substr(n.date_journee,1,7) = ?
    ORDER BY n.debut
  `).all(mois) as NavireRow[];

  const totalBascule = navires.reduce((s, n) => s + (n.bascule || 0), 0);
  const totalConn = navires.reduce((s, n) => s + (n.connaissement || 0), 0);
  const totalDuree = navires.reduce((s, n) => s + (n.duree_min || 0), 0);

  return (
    <div className="fadeup">
      <PageHeader
        num="06"
        eyebrow="Flux aval — Navires"
        title="Chargement des navires"
        description="Suivi des navires au quai : poste, qualité, durée de chargement, peseuses, bascule et écart connaissement."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'EXPLOITATION' }, { label: 'NAVIRES' }]}
        actions={
          <PeriodSelector
            current={mois}
            options={moisDispo.map((m) => ({ value: m, label: monthLabel(m) }))}
          />
        }
      />

      {sp.ok && (
        <div className="mx-8 mt-5 banner">
          ✓ Navire {sp.ok === 'update' ? 'mis à jour' : 'enregistré'}.
        </div>
      )}

      <section className="px-8 pt-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <KpiBox label="Navires" value={String(navires.length)} unit={monthLabel(mois)} />
        <KpiBox label="Tonnage bascule" value={formatNumber(totalBascule)} unit="tonnes" />
        <KpiBox label="Connaissement" value={formatNumber(totalConn)} unit="tonnes" />
        <KpiBox label="Durée chargement" value={formatDuration(totalDuree)} unit="cumulée" />
      </section>

      <div className="px-8 pt-6">
        <InlineForm label="+ Ajouter un navire">
          <form action={createNavire} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div className="field">
              <label className="field-label">N° d'ordre</label>
              <input type="number" name="numero" min="0" className="input" placeholder="ex. 12" />
            </div>
            <div className="field md:col-span-2">
              <label className="field-label">Nom du navire<span className="req">*</span></label>
              <input name="nom" required className="input" placeholder="ex. TRAMMO BAUMANN" />
            </div>
            <div className="field">
              <label className="field-label">Poste</label>
              <input type="number" name="poste" className="input" placeholder="ex. 60" />
            </div>
            <div className="field">
              <label className="field-label">Qualité</label>
              <select name="qualite_id" className="select">
                <option value="">— —</option>
                {qualites.map((q) => <option key={q.id} value={q.id}>{q.code}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label">N° EC</label>
              <input name="num_ec" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Début chargement</label>
              <input type="datetime-local" name="debut" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Fin chargement</label>
              <input type="datetime-local" name="fin" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Peseuse A (t)</label>
              <input type="number" name="peseuse_a" min="0" step="1" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Peseuse B (t)</label>
              <input type="number" name="peseuse_b" min="0" step="1" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Peseuse C (t)</label>
              <input type="number" name="peseuse_c" min="0" step="1" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Peseuse D (t)</label>
              <input type="number" name="peseuse_d" min="0" step="1" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Bascule (t)</label>
              <input type="number" name="bascule" min="0" step="1" className="input" />
            </div>
            <div className="field">
              <label className="field-label">Connaissement (t)</label>
              <input type="number" name="connaissement" min="0" step="1" className="input" />
            </div>
            <div className="field md:col-span-2">
              <label className="field-label">Observation</label>
              <input name="observation" className="input" />
            </div>
            <div className="md:col-span-4">
              <button type="submit" className="btn">Enregistrer le navire</button>
            </div>
          </form>
        </InlineForm>
      </div>

      <section className="px-8 py-6 fadeup fadeup-2">
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th>N°</th><th>Navire</th><th>Poste</th><th>Qualité</th>
                <th>Début</th><th>Fin</th><th>Durée</th>
                <th className="!text-right">Bascule (t)</th>
                <th className="!text-right">Connaissement (t)</th>
                <th className="!text-right">Écart</th>
                <th className="!text-right !w-[110px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {navires.map((n) => (
                <tr key={n.id}>
                  <td className="tabular text-bone-400">#{n.numero ?? n.id}</td>
                  <td className="font-bold">{n.nom}</td>
                  <td className="tabular">{n.poste ?? '—'}</td>
                  <td><span className="tag">{n.qualite ?? '—'}</span></td>
                  <td className="tabular text-[12px] whitespace-nowrap">{formatDateTime(n.debut)}</td>
                  <td className="tabular text-[12px] whitespace-nowrap">{formatDateTime(n.fin)}</td>
                  <td className="tabular whitespace-nowrap">{formatDuration(n.duree_min)}</td>
                  <td className="tabular !text-right">{formatNumber(n.bascule)}</td>
                  <td className="tabular !text-right">{formatNumber(n.connaissement)}</td>
                  <td className={`tabular !text-right ${(n.ecart ?? 0) < 0 ? 'text-signal-red' : 'text-ocp-700'}`}>
                    {n.ecart != null ? (n.ecart * 100).toFixed(2) + ' %' : '—'}
                  </td>
                  <td className="!text-right">
                    <RowActions
                      id={n.id}
                      editHref={`/navires/${n.id}/modifier`}
                      deleteAction={deleteNavire}
                      confirmLabel={`Supprimer le navire ${n.nom} ?`}
                    />
                  </td>
                </tr>
              ))}
              {navires.length === 0 && (
                <tr><td colSpan={11} className="text-center py-10 italic text-bone-400">Aucun navire pour cette période.</td></tr>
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
