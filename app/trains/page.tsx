import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { formatNumber, formatDuration, formatPct, monthLabel } from '@/lib/format';
import { InlineForm } from '@/components/InlineForm';
import { RowActions } from '@/components/RowActions';
import { createTrain, deleteTrain } from '@/lib/actions';

type TrainRow = {
  id: number; date_journee: string;
  nb_trains: number; nb_wagons: number;
  duree_min: number; tonnage_da: number; tonnage_db: number;
  tonnage_silo: number; tonnage_bascule: number;
  duree_aff_min: number; retard_min: number;
  cadence: number; td_global: number;
};

export default async function TrainsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const sp = await searchParams;
  const D = db();
  const rows = D.prepare(`SELECT * FROM train ORDER BY date_journee`).all() as TrainRow[];

  const totalTrains = rows.reduce((s, r) => s + (r.nb_trains || 0), 0);
  const totalWagons = rows.reduce((s, r) => s + (r.nb_wagons || 0), 0);
  const totalBascule = rows.reduce((s, r) => s + (r.tonnage_bascule || 0), 0);
  const totalDureeAff = rows.reduce((s, r) => s + (r.duree_aff_min || 0), 0);
  const cadenceMoy = totalDureeAff > 0 ? totalBascule / (totalDureeAff / 60) : 0;
  const tdMoy = rows.length ? rows.reduce((s, r) => s + (r.td_global || 0), 0) / rows.length : 0;

  return (
    <div className="fadeup">
      <PageHeader
        num="07"
        eyebrow="Flux amont — Trains"
        title="Déchargement ferroviaire"
        description="Suivi mensuel des trains arrivant au port : wagons, tonnages DA/DB, durée d'affectation, retards et cadence."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'EXPLOITATION' }, { label: 'TRAINS' }]}
      />

      {sp.ok && (
        <div className="mx-8 mt-5 banner">
          ✓ Saisie train {sp.ok === 'update' ? 'mise à jour' : 'enregistrée'}.
        </div>
      )}

      <section className="px-8 pt-6 grid grid-cols-1 md:grid-cols-5 gap-3">
        <KpiBox label="Trains" value={String(totalTrains)} />
        <KpiBox label="Wagons" value={formatNumber(totalWagons)} />
        <KpiBox label="Tonnage bascule" value={formatNumber(totalBascule)} unit="tonnes" />
        <KpiBox label="Cadence moyenne" value={formatNumber(cadenceMoy, { fraction: 0 })} unit="t/h" />
        <KpiBox label="TD moyen" value={formatPct(tdMoy)} unit="maintenance + exploitation" />
      </section>

      <div className="px-8 pt-6">
        <InlineForm label="+ Ajouter une saisie mensuelle train">
          <form action={createTrain} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div className="field">
              <label className="field-label">Mois<span className="req">*</span></label>
              <input type="date" name="date_journee" required className="input"
                defaultValue={new Date().toISOString().slice(0, 8) + '01'} />
            </div>
            <div className="field"><label className="field-label">Nombre de trains</label><input type="number" name="nb_trains" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Nombre de wagons</label><input type="number" name="nb_wagons" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Durée arrêts (min)</label><input type="number" name="duree_min" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Tonnage DA (t)</label><input type="number" name="tonnage_da" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Tonnage DB (t)</label><input type="number" name="tonnage_db" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Tonnage silo (t)</label><input type="number" name="tonnage_silo" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Bascule (t)</label><input type="number" name="tonnage_bascule" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Durée affectation (min)</label><input type="number" name="duree_aff_min" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Retard (min)</label><input type="number" name="retard_min" min="0" className="input" /></div>
            <div className="field"><label className="field-label">Cadence (t/h)</label><input type="number" name="cadence" step="0.01" className="input" /></div>
            <div className="field"><label className="field-label">TD global (0–1)</label><input type="number" name="td_global" step="0.01" min="0" max="1" className="input" /></div>
            <div className="md:col-span-4">
              <button type="submit" className="btn">Enregistrer</button>
            </div>
          </form>
        </InlineForm>
      </div>

      <section className="px-8 py-6 fadeup fadeup-2">
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th>Mois</th>
                <th className="!text-right">Trains</th>
                <th className="!text-right">Wagons</th>
                <th className="!text-right">Durée arrêts</th>
                <th className="!text-right">Tonnage silos</th>
                <th className="!text-right">DA (t)</th>
                <th className="!text-right">DB (t)</th>
                <th className="!text-right">Bascule (t)</th>
                <th className="!text-right">Aff.</th>
                <th className="!text-right">Retard</th>
                <th className="!text-right">Cadence</th>
                <th className="!text-right">TD</th>
                <th className="!text-right !w-[110px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="capitalize font-bold">{monthLabel(r.date_journee.slice(0, 7))}</td>
                  <td className="tabular !text-right">{r.nb_trains}</td>
                  <td className="tabular !text-right">{formatNumber(r.nb_wagons)}</td>
                  <td className="tabular !text-right text-signal-red">{formatDuration(r.duree_min)}</td>
                  <td className="tabular !text-right">{formatNumber(r.tonnage_silo)}</td>
                  <td className="tabular !text-right">{formatNumber(r.tonnage_da)}</td>
                  <td className="tabular !text-right">{formatNumber(r.tonnage_db)}</td>
                  <td className="tabular !text-right font-bold">{formatNumber(r.tonnage_bascule)}</td>
                  <td className="tabular !text-right">{formatDuration(r.duree_aff_min)}</td>
                  <td className="tabular !text-right">{formatDuration(r.retard_min)}</td>
                  <td className="tabular !text-right text-ocp-700">{formatNumber(r.cadence, { fraction: 0 })}</td>
                  <td className="tabular !text-right">{formatPct(r.td_global)}</td>
                  <td className="!text-right">
                    <RowActions
                      id={r.id}
                      editHref={`/trains/${r.id}/modifier`}
                      deleteAction={deleteTrain}
                      confirmLabel={`Supprimer la saisie de ${monthLabel(r.date_journee.slice(0, 7))} ?`}
                    />
                  </td>
                </tr>
              ))}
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
