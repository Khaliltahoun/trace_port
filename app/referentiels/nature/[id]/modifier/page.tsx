import { db } from '@/lib/db';
import { updateNature } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

const FAMILLES = ['EXPLOITATION', 'MAINTENANCE', 'EXTERNE', 'NAVIRE', 'PLANIFIE'];

export default async function EditNature({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr); if (!id) notFound();
  const row = db().prepare(`SELECT * FROM nature_arret WHERE id=?`).get(id) as any;
  if (!row) notFound();
  const bound = updateNature.bind(null, id);
  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Référentiel · Nature d'arrêt"
        title={`Modifier « ${row.libelle} »`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'RÉFÉRENTIELS', href: '/referentiels' }, { label: row.libelle }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-2xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="field md:col-span-2"><label className="field-label">Libellé<span className="req">*</span></label><input name="libelle" required defaultValue={row.libelle} className="input" /></div>
            <div className="field"><label className="field-label">Famille<span className="req">*</span></label>
              <select name="famille" required defaultValue={row.famille} className="select">
                {FAMILLES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="field"><label className="field-label">Ordre</label><input type="number" name="ordre" defaultValue={row.ordre ?? 99} className="input" /></div>
            <div className="field md:col-span-2"><label className="field-label">Description</label><input name="description" defaultValue={row.description ?? ''} className="input" /></div>
            <div className="md:col-span-3 flex gap-2 mt-2">
              <button type="submit" className="btn">Mettre à jour</button>
              <Link href="/referentiels" className="btn btn-ghost">Annuler</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
