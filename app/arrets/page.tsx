import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { formatDuration, formatDateTime } from '@/lib/format';
import { RowActions } from '@/components/RowActions';
import { deleteArret } from '@/lib/actions';
import Link from 'next/link';

type Row = {
  id: number;
  date_arret: string;
  heure_debut: string;
  heure_fin: string | null;
  duree_min: number | null;
  nature: string;
  famille: string;
  circuit: string | null;
  equipement: string | null;
  qualite: string | null;
  affectation: string | null;
  description: string | null;
  utilisateur: string | null;
  poste: string | null;
  statut: string;
};

const tagFor = (famille: string) =>
  ({
    EXPLOITATION: 'tag tag-exploit',
    MAINTENANCE: 'tag tag-maint',
    NAVIRE: 'tag tag-navire',
    EXTERNE: 'tag tag-externe',
    PLANIFIE: 'tag tag-planifie',
  } as Record<string, string>)[famille] || 'tag';

export default async function ArretsListePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; famille?: string; circuit?: string; mois?: string; ok?: string; id?: string }>;
}) {
  const sp = await searchParams;
  const D = db();
  const conditions: string[] = ["a.statut <> 'ANNULE'"];
  const params: any[] = [];
  if (sp.q) { conditions.push(`(a.affectation LIKE ? OR a.description LIKE ? OR n.libelle LIKE ?)`);
    params.push(`%${sp.q}%`, `%${sp.q}%`, `%${sp.q}%`);
  }
  if (sp.famille) { conditions.push(`n.famille = ?`); params.push(sp.famille); }
  if (sp.circuit) { conditions.push(`c.code = ?`); params.push(sp.circuit); }
  if (sp.mois) { conditions.push(`substr(a.date_arret,1,7) = ?`); params.push(sp.mois); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const rows = D.prepare(`
    SELECT a.id, a.date_arret, a.heure_debut, a.heure_fin, a.duree_min, a.statut,
           n.libelle AS nature, n.famille AS famille,
           c.code AS circuit, e.code AS equipement,
           q.code AS qualite, a.affectation, a.description,
           u.matricule || ' — ' || u.nom AS utilisateur,
           a.poste
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    LEFT JOIN circuit c ON c.id = a.circuit_id
    LEFT JOIN equipement e ON e.id = a.equipement_id
    LEFT JOIN qualite q ON q.id = a.qualite_id
    LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
    ${where}
    ORDER BY a.heure_debut DESC
    LIMIT 300
  `).all(...params) as Row[];

  const totalCount = (D.prepare(`SELECT COUNT(*) AS c FROM arret WHERE statut <> 'ANNULE'`).get() as any).c;

  const familles = ['EXPLOITATION', 'MAINTENANCE', 'NAVIRE', 'EXTERNE', 'PLANIFIE'];
  const circuitsCodes = (D.prepare(`SELECT code FROM circuit ORDER BY code`).all() as any[]).map((x) => x.code);
  const moisOptions = (D.prepare(`SELECT DISTINCT substr(date_arret,1,7) AS m FROM arret ORDER BY m DESC`).all() as any[]).map((x) => x.m);

  return (
    <div className="fadeup">
      <PageHeader
        num="03"
        eyebrow="Journal des arrêts"
        title="Évènements enregistrés"
        description={`${totalCount.toLocaleString('fr-FR')} arrêts au total — filtrer pour explorer le détail.`}
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'SAISIE & SUIVI' }, { label: 'JOURNAL' }]}
        actions={<Link href="/arrets/nouveau" className="btn">+ Nouvel arrêt</Link>}
      />

      {sp.ok && (
        <div className="mx-8 mt-5 banner">
          ✓ Arrêt #{sp.id ?? ''} {sp.ok === 'update' ? 'mis à jour' : 'enregistré'} et synchronisé.
        </div>
      )}

      {/* Filtres */}
      <form className="px-8 pt-6 grid grid-cols-1 md:grid-cols-5 gap-3 fadeup fadeup-1">
        <div className="field md:col-span-2">
          <label className="field-label">Recherche</label>
          <input
            name="q"
            defaultValue={sp.q}
            className="input"
            placeholder="Affectation, description, nature…"
          />
        </div>
        <div className="field">
          <label className="field-label">Famille</label>
          <select name="famille" defaultValue={sp.famille ?? ''} className="select font-mono">
            <option value="">Toutes</option>
            {familles.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field-label">Circuit</label>
          <select name="circuit" defaultValue={sp.circuit ?? ''} className="select font-mono">
            <option value="">Tous</option>
            {circuitsCodes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field-label">Mois</label>
          <select name="mois" defaultValue={sp.mois ?? ''} className="select font-mono">
            <option value="">Tous</option>
            {moisOptions.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="md:col-span-5 flex gap-2">
          <button type="submit" className="btn">Filtrer</button>
          <Link href="/arrets" className="btn btn-ghost">Réinitialiser</Link>
        </div>
      </form>

      <section className="px-8 py-8 fadeup fadeup-2">
        <div className="surface overflow-x-auto">
          <table className="t-grid">
            <thead>
              <tr>
                <th className="!w-12">#</th>
                <th>Début</th>
                <th>Durée</th>
                <th>Circuit / Éq.</th>
                <th>Nature</th>
                <th>Affectation</th>
                <th>Description</th>
                <th>Saisi par</th>
                <th>Statut</th>
                <th className="!text-right !w-[110px]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-[11.5px] text-bone-400">#{r.id}</td>
                  <td className="font-mono text-[12px] whitespace-nowrap">{formatDateTime(r.heure_debut)}</td>
                  <td className="font-mono tabular text-[13px] whitespace-nowrap">
                    {r.statut === 'EN_COURS' ? (
                      <span className="text-signal-amber">EN COURS</span>
                    ) : formatDuration(r.duree_min)}
                  </td>
                  <td className="font-mono text-[12px] leading-tight">
                    {r.circuit ?? '—'}
                    {r.equipement && <div className="text-bone-400 text-[10.5px]">{r.equipement}</div>}
                  </td>
                  <td><span className={tagFor(r.famille)}>{r.nature}</span></td>
                  <td className="text-bone-700">{r.affectation ?? '—'}</td>
                  <td className="max-w-[300px]">
                    <div className="text-[12.5px] text-bone-600 line-clamp-2">{r.description ?? '—'}</div>
                  </td>
                  <td className="text-[11px] font-mono text-bone-500 whitespace-nowrap">
                    {r.utilisateur ?? '—'}
                    {r.poste && <div className="text-bone-400">{r.poste}</div>}
                  </td>
                  <td>
                    <StatutBadge statut={r.statut} />
                  </td>
                  <td className="!text-right">
                    <RowActions
                      id={r.id}
                      editHref={`/arrets/${r.id}/modifier`}
                      deleteAction={deleteArret}
                      confirmLabel={`Supprimer l'arrêt #${r.id} ?`}
                    />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-bone-400 italic">
                    Aucun résultat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="px-4 py-3 hairline border-t bg-bone-100 flex items-center justify-between">
            <span className="text-[11px] font-mono text-bone-500">
              {rows.length} résultats affichés (max 300)
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatutBadge({ statut }: { statut: string }) {
  const s = {
    VALIDE:   { label: 'VALIDÉ',   cls: 'status-valide' },
    EN_COURS: { label: 'EN COURS', cls: 'status-en-cours' },
    CORRIGE:  { label: 'CORRIGÉ',  cls: 'status-corrige' },
    ANNULE:   { label: 'ANNULÉ',   cls: 'status-annule' },
  }[statut] || { label: statut, cls: 'status-corrige' };
  return <span className={`status ${s.cls}`}>{s.label}</span>;
}
