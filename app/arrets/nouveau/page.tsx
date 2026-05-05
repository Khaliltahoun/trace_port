import { db } from '@/lib/db';
import { createArret } from '@/lib/actions';
import { PageHeader } from '@/components/PageHeader';
import { ArretForm } from './ArretForm';

export default async function NouvelArretPage() {
  const D = db();
  const natures = D.prepare(`SELECT id, libelle, famille FROM nature_arret ORDER BY ordre, libelle`).all() as
    { id: number; libelle: string; famille: string }[];
  const circuits = D.prepare(`SELECT id, code, famille FROM circuit ORDER BY famille, code`).all() as
    { id: number; code: string; famille: string }[];
  const equipements = D.prepare(`SELECT id, code, libelle, circuit_id FROM equipement ORDER BY code`).all() as
    { id: number; code: string; libelle: string | null; circuit_id: number }[];
  const qualites = D.prepare(`SELECT id, code FROM qualite ORDER BY code`).all() as
    { id: number; code: string }[];
  const utilisateurs = D.prepare(`SELECT id, matricule, nom FROM utilisateur WHERE actif=1 ORDER BY nom`).all() as
    { id: number; matricule: string; nom: string }[];

  return (
    <div className="fadeup">
      <PageHeader
        num="04"
        eyebrow="Saisie d'un arrêt"
        title="Nouvel évènement"
        description="Saisie structurée d'un arrêt ou d'une période sans sortie produit. La durée et les KPI sont recalculés automatiquement."
        crumbs={[
          { label: 'TRACE-PORT' },
          { label: 'SAISIE & SUIVI' },
          { label: 'NOUVEAU' },
        ]}
      />
      <div className="px-8 py-6 fadeup fadeup-1">
        <ArretForm
          natures={natures}
          circuits={circuits}
          equipements={equipements}
          qualites={qualites}
          utilisateurs={utilisateurs}
          action={createArret}
          mode="create"
        />
      </div>
    </div>
  );
}
