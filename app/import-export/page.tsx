import { db } from '@/lib/db';
import { PageHeader } from '@/components/PageHeader';
import { ImportForm } from './ImportForm';

export default async function ImportExportPage({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string }>;
}) {
  const sp = await searchParams;
  const D = db();

  // Années dispo
  const annees = (D.prepare(`
    SELECT DISTINCT substr(date_arret,1,4) AS y FROM arret
    UNION SELECT DISTINCT substr(date_journee,1,4) FROM tonnage
    UNION SELECT DISTINCT substr(date_journee,1,4) FROM train
    UNION SELECT DISTINCT substr(date_journee,1,4) FROM navire
  `).all() as any[]).map((x) => x.y).filter(Boolean).sort().reverse();

  const anneeSel = sp.annee || annees[0] || '2024';

  // Comptages
  const counts = {
    arrets: (D.prepare(`SELECT COUNT(*) c FROM arret WHERE substr(date_arret,1,4)=? AND statut<>'ANNULE'`).get(anneeSel) as any).c,
    navires: (D.prepare(`SELECT COUNT(*) c FROM navire WHERE substr(date_journee,1,4)=?`).get(anneeSel) as any).c,
    trains: (D.prepare(`SELECT COUNT(*) c FROM train WHERE substr(date_journee,1,4)=?`).get(anneeSel) as any).c,
    tonnages: (D.prepare(`SELECT COUNT(*) c FROM tonnage WHERE substr(date_journee,1,4)=?`).get(anneeSel) as any).c,
  };

  return (
    <div className="fadeup">
      <PageHeader
        num="09"
        eyebrow="Import / Export Excel"
        title="Échanges fichier source"
        description="Synchronisez TRACE-PORT avec un classeur Excel ayant la structure du fichier source « Bilan et synthèses des arrêts ». Export → photocopie fidèle. Import → mise à jour de la base."
        crumbs={[{ label: 'TRACE-PORT' }, { label: 'ADMINISTRATION' }, { label: 'IMPORT / EXPORT' }]}
      />

      <div className="px-8 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* EXPORT */}
        <section className="surface p-6">
          <div className="flex items-center justify-between mb-4 pb-3 hairline border-b">
            <div>
              <div className="eyebrow eyebrow-ocp">Export</div>
              <h2 className="text-[20px] font-bold leading-tight mt-0.5">Générer un classeur Excel</h2>
            </div>
            <span className="status status-valide">XLSX</span>
          </div>
          <p className="text-[13.5px] text-bone-600 mb-4">
            Le fichier généré reproduit fidèlement la structure du document source : feuilles
            <strong> Synthèses</strong>, <strong>Bilan</strong>, <strong>Tonnage</strong>,
            <strong> Trains</strong>, <strong>Navire</strong>, <strong>Familles arrêts</strong>.
            Les formules SUMIFS, totaux et KPI sont conservés.
          </p>

          <form className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end mb-5">
            <div className="field md:col-span-2">
              <label className="field-label">Année à exporter</label>
              <select name="annee" defaultValue={anneeSel} className="select">
                {annees.length === 0 && <option value="2024">2024</option>}
                {annees.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-secondary">Changer année</button>
          </form>

          <table className="t-grid mb-4">
            <thead>
              <tr><th>Entité</th><th className="!text-right">Lignes pour {anneeSel}</th></tr>
            </thead>
            <tbody>
              <tr><td>Arrêts (Bilan)</td><td className="tabular !text-right font-bold">{counts.arrets}</td></tr>
              <tr><td>Tonnage</td><td className="tabular !text-right font-bold">{counts.tonnages}</td></tr>
              <tr><td>Trains</td><td className="tabular !text-right font-bold">{counts.trains}</td></tr>
              <tr><td>Navires</td><td className="tabular !text-right font-bold">{counts.navires}</td></tr>
            </tbody>
          </table>

          <a
            href={`/api/export-xlsx?annee=${anneeSel}`}
            className="btn justify-center w-full"
            download
          >
            ⇣ Télécharger « Bilan et synthèses des arrêts Année {anneeSel}.xlsx »
          </a>
        </section>

        {/* IMPORT */}
        <section className="surface p-6">
          <div className="flex items-center justify-between mb-4 pb-3 hairline border-b">
            <div>
              <div className="eyebrow eyebrow-ocp">Import</div>
              <h2 className="text-[20px] font-bold leading-tight mt-0.5">Charger un classeur Excel</h2>
            </div>
            <span className="status status-en-cours">UPLOAD</span>
          </div>
          <p className="text-[13.5px] text-bone-600 mb-4">
            Le fichier doit avoir la structure du document source. L'import lit les feuilles
            <strong> Bilan, Tonnage, Trains, Navire</strong>. Les natures, circuits et qualités
            absentes du référentiel sont créés à la volée.
          </p>
          <ImportForm anneeDefault={anneeSel} />

          <div className="mt-5 p-4 surface-alt text-[12.5px] text-bone-600 leading-relaxed">
            <strong>Mode fusion :</strong> ajoute les nouveaux enregistrements aux existants.<br/>
            <strong>Mode remplacement :</strong> supprime toutes les données existantes pour l'année
            cible avant l'import.
          </div>
        </section>

        <section className="lg:col-span-2 surface p-5">
          <div className="eyebrow eyebrow-ocp mb-2">Notes techniques</div>
          <ul className="text-[13px] text-bone-600 list-disc pl-5 space-y-1">
            <li>L'export utilise les mêmes plages que le fichier source : Synthèses!A1:AT37, Bilan!A1:J +, Tonnage!B5:Z19, Trains!A2:N18, Navire!A4:P148.</li>
            <li>Les durées sont exportées au format <code>[h]:mm:ss</code>, les pourcentages au format <code>0.0%</code>, les tonnages en <code>#,##0</code>.</li>
            <li>Les formules SUMIFS de Synthèses agrègent automatiquement les arrêts saisis dans l'app.</li>
            <li>L'import accepte les durées en serial Excel (fraction de jour), en Date relative à 1899-12-30 ou en chaîne <code>HH:MM</code>.</li>
            <li>Toute opération est tracée dans <code>audit_log</code>.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
