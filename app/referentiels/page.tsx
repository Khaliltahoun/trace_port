import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { InlineForm } from '@/components/InlineForm';
import { RowActions } from '@/components/RowActions';
import {
  createCircuit, deleteCircuit,
  createEquipement, deleteEquipement,
  createNature, deleteNature,
  createQualite, deleteQualite,
  createUtilisateur, deleteUtilisateur,
} from '@/lib/actions';

const FAMILLE_CIRCUIT = ['CHARGEMENT', 'DECHARGEMENT', 'STOCKAGE', 'REPRISE', 'PESAGE', 'AUTRE'];
const FAMILLE_NATURE = ['EXPLOITATION', 'MAINTENANCE', 'EXTERNE', 'NAVIRE', 'PLANIFIE'];
const ROLES = ['AGENT', 'AIDE_OPERATEUR', 'CHEF_EQUIPE', 'CHEF_SERVICE', 'METHODE', 'DIRECTION', 'ADMIN'];
const POSTES = ['MATIN', 'APRES_MIDI', 'NUIT', 'JOURNEE'];

const familleColor: Record<string, string> = {
  EXPLOITATION: 'tag-exploit',
  MAINTENANCE: 'tag-maint',
  NAVIRE: 'tag-navire',
  EXTERNE: 'tag-externe',
  PLANIFIE: 'tag-planifie',
};

export default async function ReferentielsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; t?: string }>;
}) {
  const sp = await searchParams;
  const D = db();
  const circuits = D.prepare(`SELECT id, code, famille, description FROM circuit ORDER BY famille, code`).all() as
    { id: number; code: string; famille: string; description: string }[];
  const equipements = D.prepare(`
    SELECT e.id, e.code, e.libelle, e.type, e.circuit_id, c.code AS circuit
    FROM equipement e LEFT JOIN circuit c ON c.id = e.circuit_id
    ORDER BY c.code, e.code
  `).all() as { id: number; code: string; libelle: string | null; type: string | null; circuit_id: number | null; circuit: string | null }[];
  const natures = D.prepare(`SELECT id, libelle, famille, description, ordre FROM nature_arret ORDER BY famille, ordre, libelle`).all() as
    { id: number; libelle: string; famille: string; description: string | null; ordre: number }[];
  const qualites = D.prepare(`SELECT id, code, libelle FROM qualite ORDER BY code`).all() as
    { id: number; code: string; libelle: string }[];
  const utilisateurs = D.prepare(`SELECT id, matricule, nom, role, poste, service FROM utilisateur ORDER BY role, nom`).all() as
    { id: number; matricule: string; nom: string; role: string; poste: string | null; service: string | null }[];

  return (
    <div className="fadeup">
      <PageHeader
        num="08"
        eyebrow="Référentiels"
        title="Tables de référence"
        description="Référentiels métier standardisés. Toute saisie d'arrêt s'appuie sur ces tables pour garantir l'homogénéité."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'ADMINISTRATION' }, { label: 'RÉFÉRENTIELS' }]}
      />

      {sp.ok && (
        <div className="mx-8 mt-5 banner">
          ✓ {sp.t === 'circuit' && 'Circuit'}
            {sp.t === 'equipement' && 'Équipement'}
            {sp.t === 'nature' && 'Nature'}
            {sp.t === 'qualite' && 'Qualité'}
            {sp.t === 'user' && 'Utilisateur'}
            {' '}{sp.ok === 'update' ? 'mis à jour' : 'créé'} avec succès.
        </div>
      )}

      <div className="px-8 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CIRCUITS */}
        <RefBlock title="Circuits" eyebrow="A" count={circuits.length}>
          <InlineForm label="+ Ajouter un circuit">
            <form action={createCircuit} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="field"><label className="field-label">Code<span className="req">*</span></label><input name="code" required className="input" placeholder="CA30" /></div>
              <div className="field"><label className="field-label">Famille<span className="req">*</span></label>
                <select name="famille" required className="select">
                  {FAMILLE_CIRCUIT.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <button type="submit" className="btn">Ajouter</button>
              <div className="field md:col-span-3"><label className="field-label">Description</label><input name="description" className="input" /></div>
            </form>
          </InlineForm>
          <table className="t-grid">
            <thead><tr><th>Code</th><th>Famille</th><th>Description</th><th className="!text-right !w-[110px]">Actions</th></tr></thead>
            <tbody>
              {circuits.map((c) => (
                <tr key={c.id}>
                  <td className="font-bold">{c.code}</td>
                  <td><span className="tag">{c.famille}</span></td>
                  <td className="text-[12.5px] text-bone-600">{c.description}</td>
                  <td className="!text-right">
                    <RowActions id={c.id} editHref={`/referentiels/circuit/${c.id}/modifier`} deleteAction={deleteCircuit} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RefBlock>

        {/* ÉQUIPEMENTS */}
        <RefBlock title="Équipements" eyebrow="B" count={equipements.length}>
          <InlineForm label="+ Ajouter un équipement">
            <form action={createEquipement} className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
              <div className="field"><label className="field-label">Code<span className="req">*</span></label><input name="code" required className="input" /></div>
              <div className="field"><label className="field-label">Libellé</label><input name="libelle" className="input" /></div>
              <div className="field"><label className="field-label">Type</label><input name="type" className="input" placeholder="CONVOYEUR / PORTIQUE / …" /></div>
              <div className="field"><label className="field-label">Circuit</label>
                <select name="circuit_id" className="select">
                  <option value="">— —</option>
                  {circuits.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                </select>
              </div>
              <div className="md:col-span-2"><button type="submit" className="btn">Ajouter</button></div>
            </form>
          </InlineForm>
          <table className="t-grid">
            <thead><tr><th>Code</th><th>Libellé</th><th>Type</th><th>Circuit</th><th className="!text-right !w-[110px]">Actions</th></tr></thead>
            <tbody>
              {equipements.map((e) => (
                <tr key={e.id}>
                  <td className="font-bold">{e.code}</td>
                  <td className="text-[12.5px]">{e.libelle ?? '—'}</td>
                  <td className="text-[11.5px] text-bone-500">{e.type ?? '—'}</td>
                  <td>{e.circuit ?? '—'}</td>
                  <td className="!text-right">
                    <RowActions id={e.id} editHref={`/referentiels/equipement/${e.id}/modifier`} deleteAction={deleteEquipement} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RefBlock>

        {/* NATURES */}
        <RefBlock title="Natures d'arrêt" eyebrow="C" count={natures.length}>
          <InlineForm label="+ Ajouter une nature">
            <form action={createNature} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="field"><label className="field-label">Libellé<span className="req">*</span></label><input name="libelle" required className="input" /></div>
              <div className="field"><label className="field-label">Famille<span className="req">*</span></label>
                <select name="famille" required className="select">
                  {FAMILLE_NATURE.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div className="field"><label className="field-label">Ordre</label><input type="number" name="ordre" className="input" defaultValue={99} /></div>
              <div className="field md:col-span-3"><label className="field-label">Description</label><input name="description" className="input" /></div>
              <div className="md:col-span-3"><button type="submit" className="btn">Ajouter</button></div>
            </form>
          </InlineForm>
          <table className="t-grid">
            <thead><tr><th>Libellé</th><th>Famille</th><th>Description</th><th className="!text-right !w-[110px]">Actions</th></tr></thead>
            <tbody>
              {natures.map((n) => (
                <tr key={n.id}>
                  <td className="font-bold">{n.libelle}</td>
                  <td><span className={`tag ${familleColor[n.famille] ?? ''}`}>{n.famille}</span></td>
                  <td className="text-[12.5px] text-bone-600">{n.description ?? '—'}</td>
                  <td className="!text-right">
                    <RowActions id={n.id} editHref={`/referentiels/nature/${n.id}/modifier`} deleteAction={deleteNature} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RefBlock>

        {/* QUALITÉS */}
        <RefBlock title="Qualités phosphate" eyebrow="D" count={qualites.length}>
          <InlineForm label="+ Ajouter une qualité">
            <form action={createQualite} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="field"><label className="field-label">Code<span className="req">*</span></label><input name="code" required className="input" placeholder="K20" /></div>
              <div className="field md:col-span-2"><label className="field-label">Libellé</label><input name="libelle" className="input" /></div>
              <div className="md:col-span-3"><button type="submit" className="btn">Ajouter</button></div>
            </form>
          </InlineForm>
          <table className="t-grid">
            <thead><tr><th>Code</th><th>Libellé</th><th className="!text-right !w-[110px]">Actions</th></tr></thead>
            <tbody>
              {qualites.map((q) => (
                <tr key={q.id}>
                  <td className="font-bold">{q.code}</td>
                  <td className="text-[12.5px] text-bone-600">{q.libelle}</td>
                  <td className="!text-right">
                    <RowActions id={q.id} editHref={`/referentiels/qualite/${q.id}/modifier`} deleteAction={deleteQualite} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RefBlock>

        {/* UTILISATEURS */}
        <div className="lg:col-span-2">
          <RefBlock title="Utilisateurs" eyebrow="E" count={utilisateurs.length}>
            <InlineForm label="+ Ajouter un utilisateur">
              <form action={createUtilisateur} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div className="field"><label className="field-label">Matricule<span className="req">*</span></label><input name="matricule" required className="input" placeholder="OCP-1234" /></div>
                <div className="field md:col-span-2"><label className="field-label">Nom<span className="req">*</span></label><input name="nom" required className="input" /></div>
                <div className="field"><label className="field-label">Rôle</label>
                  <select name="role" className="select" defaultValue="AGENT">
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="field"><label className="field-label">Poste</label>
                  <select name="poste" className="select">
                    <option value="">—</option>
                    {POSTES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="field md:col-span-2"><label className="field-label">Service</label><input name="service" className="input" /></div>
                <div className="md:col-span-3"><button type="submit" className="btn">Ajouter</button></div>
              </form>
            </InlineForm>
            <table className="t-grid">
              <thead><tr><th>Matricule</th><th>Nom</th><th>Rôle</th><th>Poste</th><th>Service</th><th className="!text-right !w-[110px]">Actions</th></tr></thead>
              <tbody>
                {utilisateurs.map((u) => (
                  <tr key={u.id}>
                    <td>{u.matricule}</td>
                    <td className="font-bold">{u.nom}</td>
                    <td><span className="tag">{u.role}</span></td>
                    <td className="text-[11.5px]">{u.poste ?? '—'}</td>
                    <td className="text-[12.5px] text-bone-600">{u.service ?? '—'}</td>
                    <td className="!text-right">
                      <RowActions id={u.id} editHref={`/referentiels/utilisateur/${u.id}/modifier`} deleteAction={deleteUtilisateur} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </RefBlock>
        </div>
      </div>
    </div>
  );
}

function RefBlock({
  title, eyebrow, count, children,
}: { title: string; eyebrow: string; count: number; children: React.ReactNode }) {
  return (
    <section className="surface">
      <header className="px-5 py-3.5 hairline border-b flex items-center justify-between">
        <div>
          <div className="eyebrow eyebrow-ocp">{eyebrow} · Table de référence</div>
          <h2 className="text-[18px] font-bold leading-tight mt-0.5">{title}</h2>
        </div>
        <span className="text-[12px] text-bone-500 tabular">
          {count} entrée{count > 1 ? 's' : ''}
        </span>
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}
