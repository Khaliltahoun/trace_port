import { db } from '@/lib/db';
import { updateTrain } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

export default async function ModifierTrainPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!id) notFound();
  const D = db();
  const row = D.prepare(`SELECT * FROM train WHERE id = ?`).get(id) as any;
  if (!row) notFound();
  const bound = updateTrain.bind(null, id);

  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Modification d'une saisie train"
        title={`Saisie train #${id}`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'TRAINS', href: '/trains' }, { label: `#${id}` }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-4xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="field"><label className="field-label">Mois<span className="req">*</span></label><input type="date" name="date_journee" required defaultValue={row.date_journee} className="input" /></div>
            <div className="field"><label className="field-label">Nb trains</label><input type="number" name="nb_trains" defaultValue={row.nb_trains ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Nb wagons</label><input type="number" name="nb_wagons" defaultValue={row.nb_wagons ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Durée arrêts (min)</label><input type="number" name="duree_min" defaultValue={row.duree_min ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Tonnage DA</label><input type="number" name="tonnage_da" defaultValue={row.tonnage_da ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Tonnage DB</label><input type="number" name="tonnage_db" defaultValue={row.tonnage_db ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Tonnage silo</label><input type="number" name="tonnage_silo" defaultValue={row.tonnage_silo ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Bascule</label><input type="number" name="tonnage_bascule" defaultValue={row.tonnage_bascule ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Durée aff. (min)</label><input type="number" name="duree_aff_min" defaultValue={row.duree_aff_min ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Retard (min)</label><input type="number" name="retard_min" defaultValue={row.retard_min ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Cadence (t/h)</label><input type="number" step="0.01" name="cadence" defaultValue={row.cadence ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">TD global</label><input type="number" step="0.01" name="td_global" defaultValue={row.td_global ?? ''} className="input" /></div>
            <div className="md:col-span-4 flex gap-2 mt-2">
              <button type="submit" className="btn">Mettre à jour</button>
              <Link href="/trains" className="btn btn-ghost">Annuler</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
