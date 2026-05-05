import { db } from '@/lib/db';
import { updateNavire } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

function isoToLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default async function ModifierNavirePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!id) notFound();
  const D = db();
  const row = D.prepare(`SELECT * FROM navire WHERE id = ?`).get(id) as any;
  if (!row) notFound();
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as { id: number; code: string }[];
  const bound = updateNavire.bind(null, id);

  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Modification d'un navire"
        title={`${row.nom} — Navire #${id}`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'NAVIRES', href: '/navires' }, { label: `#${id}` }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-4xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="field">
              <label className="field-label">N° d'ordre</label>
              <input type="number" name="numero" defaultValue={row.numero ?? ''} className="input" />
            </div>
            <div className="field md:col-span-2">
              <label className="field-label">Nom du navire<span className="req">*</span></label>
              <input name="nom" required defaultValue={row.nom} className="input" />
            </div>
            <div className="field">
              <label className="field-label">Poste</label>
              <input type="number" name="poste" defaultValue={row.poste ?? ''} className="input" />
            </div>
            <div className="field">
              <label className="field-label">Qualité</label>
              <select name="qualite_id" defaultValue={row.qualite_id ?? ''} className="select">
                <option value="">— —</option>
                {qualites.map((q) => <option key={q.id} value={q.id}>{q.code}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label">N° EC</label>
              <input name="num_ec" defaultValue={row.num_ec ?? ''} className="input" />
            </div>
            <div className="field">
              <label className="field-label">Début</label>
              <input type="datetime-local" name="debut" defaultValue={isoToLocal(row.debut)} className="input" />
            </div>
            <div className="field md:col-span-2">
              <label className="field-label">Fin</label>
              <input type="datetime-local" name="fin" defaultValue={isoToLocal(row.fin)} className="input" />
            </div>
            <div className="field"><label className="field-label">Peseuse A</label><input type="number" name="peseuse_a" defaultValue={row.peseuse_a ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Peseuse B</label><input type="number" name="peseuse_b" defaultValue={row.peseuse_b ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Peseuse C</label><input type="number" name="peseuse_c" defaultValue={row.peseuse_c ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Peseuse D</label><input type="number" name="peseuse_d" defaultValue={row.peseuse_d ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Bascule (t)</label><input type="number" name="bascule" defaultValue={row.bascule ?? ''} className="input" /></div>
            <div className="field"><label className="field-label">Connaissement (t)</label><input type="number" name="connaissement" defaultValue={row.connaissement ?? ''} className="input" /></div>
            <div className="field md:col-span-3">
              <label className="field-label">Observation</label>
              <input name="observation" defaultValue={row.observation ?? ''} className="input" />
            </div>
            <div className="md:col-span-3 flex gap-2 mt-2">
              <button type="submit" className="btn">Mettre à jour</button>
              <Link href="/navires" className="btn btn-ghost">Annuler</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
