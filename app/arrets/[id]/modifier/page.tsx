import { db } from '@/lib/db';
import { updateArret } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { ArretForm } from '@/app/arrets/nouveau/ArretForm';
import { notFound } from 'next/navigation';

export default async function ModifierArretPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!id) notFound();

  const D = db();
  const arret = D.prepare(`
    SELECT id, heure_debut, heure_fin, circuit_id, equipement_id, nature_id,
           qualite_id, affectation, destination, description, utilisateur_id, poste
    FROM arret WHERE id = ?
  `).get(id) as any;
  if (!arret) notFound();

  const natures = D.prepare(`SELECT id, libelle, famille FROM nature_arret ORDER BY ordre, libelle`).all() as any[];
  const circuits = D.prepare(`SELECT id, code, famille FROM circuit ORDER BY famille, code`).all() as any[];
  const equipements = D.prepare(`SELECT id, code, libelle, circuit_id FROM equipement ORDER BY code`).all() as any[];
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as any[];
  const utilisateurs = D.prepare(`SELECT id, matricule, nom FROM utilisateur WHERE actif=1 ORDER BY nom`).all() as any[];

  const bound = updateArret.bind(null, id);

  return (
    <div className="fadeup">
      <PageHeader
        eyebrow="Modification d'un arrêt"
        title={`Modifier l'arrêt #${id}`}
        description="Mise à jour d'un évènement existant. Les KPI sont recalculés à la sauvegarde."
        crumbs={[
          { label: 'TRACE-PORT' },
          { label: 'JOURNAL', href: '/arrets' },
          { label: `ARRÊT #${id}` },
        ]}
      />
      <div className="px-8 py-6 fadeup fadeup-1">
        <ArretForm
          natures={natures}
          circuits={circuits}
          equipements={equipements}
          qualites={qualites}
          utilisateurs={utilisateurs}
          action={bound}
          mode="edit"
          initial={arret}
        />
      </div>
    </div>
  );
}
