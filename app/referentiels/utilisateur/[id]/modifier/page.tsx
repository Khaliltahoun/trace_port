import { db } from '@/lib/db';
import { updateUtilisateur } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { notFound } from 'next/navigation';
import Link from 'next/link';

const ROLES = ['AGENT', 'AIDE_OPERATEUR', 'CHEF_EQUIPE', 'CHEF_SERVICE', 'METHODE', 'DIRECTION', 'ADMIN'];
const POSTES = ['MATIN', 'APRES_MIDI', 'NUIT', 'JOURNEE'];

export default async function EditUtilisateur({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr); if (!id) notFound();
  const row = db().prepare(`SELECT * FROM utilisateur WHERE id=?`).get(id) as any;
  if (!row) notFound();
  const bound = updateUtilisateur.bind(null, id);
  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Référentiel · Utilisateur"
        title={`Modifier ${row.nom}`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'RÉFÉRENTIELS', href: '/referentiels' }, { label: row.matricule }]}
      />
      <div className="px-8 py-6">
        <div className="surface p-6 max-w-3xl">
          <form action={bound} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="field"><label className="field-label">Matricule<span className="req">*</span></label><input name="matricule" required defaultValue={row.matricule} className="input" /></div>
            <div className="field md:col-span-2"><label className="field-label">Nom<span className="req">*</span></label><input name="nom" required defaultValue={row.nom} className="input" /></div>
            <div className="field"><label className="field-label">Rôle</label>
              <select name="role" defaultValue={row.role} className="select">
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="field"><label className="field-label">Poste</label>
              <select name="poste" defaultValue={row.poste ?? ''} className="select">
                <option value="">—</option>
                {POSTES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="field"><label className="field-label">Service</label><input name="service" defaultValue={row.service ?? ''} className="input" /></div>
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
