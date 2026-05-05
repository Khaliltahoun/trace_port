import { db } from '@/lib/db';
import { updateTonnage } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

export default async function ModifierTonnagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!id) notFound();
  const D = db();
  const row = D.prepare(`SELECT * FROM tonnage WHERE id = ?`).get(id) as any;
  if (!row) notFound();
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as { id: number; code: string }[];
  const bound = updateTonnage.bind(null, id);

  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Modification d'une mesure"
        title={`Mesure tonnage #${id}`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'TONNAGE', href: '/tonnage' }, { label: `#${id}` }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-2xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field">
              <label className="field-label">Date<span className="req">*</span></label>
              <input type="date" name="date_journee" required defaultValue={row.date_journee} className="input" />
            </div>
            <div className="field">
              <label className="field-label">Qualité<span className="req">*</span></label>
              <select name="qualite_id" required defaultValue={row.qualite_id} className="select">
                {qualites.map((q) => <option key={q.id} value={q.id}>{q.code}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Type<span className="req">*</span></label>
              <select name="type_mesure" required defaultValue={row.type_mesure} className="select">
                <option value="PESAGE">Pesage</option>
                <option value="CONNAISSEMENT">Connaissement</option>
                <option value="DRAFT">Draft</option>
                <option value="BASCULE">Bascule</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Tonnage (t)<span className="req">*</span></label>
              <input type="number" name="tonnage" required min="0" step="1" defaultValue={row.tonnage} className="input" />
            </div>
            <div className="md:col-span-2 flex gap-2 mt-2">
              <button type="submit" className="btn">Mettre à jour</button>
              <Link href="/tonnage" className="btn btn-ghost">Annuler</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
