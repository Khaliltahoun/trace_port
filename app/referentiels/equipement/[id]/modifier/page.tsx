import { db } from '@/lib/db';
import { updateEquipement } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

export default async function EditEquipement({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr); if (!id) notFound();
  const D = db();
  const row = D.prepare(`SELECT * FROM equipement WHERE id=?`).get(id) as any;
  if (!row) notFound();
  const circuits = D.prepare(`SELECT id, code FROM circuit ORDER BY code`).all() as any[];
  const bound = updateEquipement.bind(null, id);
  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Référentiel · Équipement"
        title={`Modifier ${row.code}`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'RÉFÉRENTIELS', href: '/referentiels' }, { label: row.code }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-2xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label className="field-label">Code<span className="req">*</span></label><input name="code" required defaultValue={row.code} className="input" /></div>
            <div className="field"><label className="field-label">Libellé</label><input name="libelle" defaultValue={row.libelle ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Type</label><input name="type" defaultValue={row.type ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Circuit</label>
              <select name="circuit_id" defaultValue={row.circuit_id ?? ''} className="select">
                <option value="">— —</option>
                {circuits.map((c: any) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </select>
            </div>
            <div className="md:col-span-2 flex gap-2 mt-2">
              <button type="submit" className="btn">Mettre à jour</button>
              <Link href="/referentiels" className="btn btn-ghost">Annuler</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
