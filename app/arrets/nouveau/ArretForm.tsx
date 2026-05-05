'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';

type Props = {
  natures: { id: number; libelle: string; famille: string }[];
  circuits: { id: number; code: string; famille: string }[];
  equipements: { id: number; code: string; libelle: string | null; circuit_id: number }[];
  qualites: { id: number; code: string }[];
  utilisateurs: { id: number; matricule: string; nom: string }[];
  action: (formData: FormData) => Promise<void>;
  initial?: {
    id: number;
    heure_debut: string | null;
    heure_fin: string | null;
    circuit_id: number | null;
    equipement_id: number | null;
    nature_id: number | null;
    qualite_id: number | null;
    affectation: string | null;
    destination: string | null;
    description: string | null;
    utilisateur_id: number | null;
    poste: string | null;
  };
  mode: 'create' | 'edit';
};

const familleColor: Record<string, string> = {
  EXPLOITATION: 'tag-exploit',
  MAINTENANCE: 'tag-maint',
  NAVIRE: 'tag-navire',
  EXTERNE: 'tag-externe',
  PLANIFIE: 'tag-planifie',
};

function nowLocal() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
function isoToLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function ArretForm({
  natures, circuits, equipements, qualites, utilisateurs, action, initial, mode,
}: Props) {
  const [circuitId, setCircuitId] = useState<string>(
    initial?.circuit_id ? String(initial.circuit_id) : ''
  );
  const [debut, setDebut] = useState<string>(
    initial ? isoToLocal(initial.heure_debut) : nowLocal()
  );
  const [fin, setFin] = useState<string>(
    initial ? isoToLocal(initial.heure_fin) : ''
  );
  const [natureId, setNatureId] = useState<string>(
    initial?.nature_id ? String(initial.nature_id) : ''
  );

  const equipementsFiltres = useMemo(() => {
    if (!circuitId) return equipements;
    return equipements.filter((e) => e.circuit_id === Number(circuitId));
  }, [circuitId, equipements]);

  const dureeMin = useMemo(() => {
    if (!debut || !fin) return null;
    const a = new Date(debut).getTime();
    const b = new Date(fin).getTime();
    if (isNaN(a) || isNaN(b) || b <= a) return null;
    return Math.round((b - a) / 60000);
  }, [debut, fin]);

  const natureSel = natures.find((n) => String(n.id) === natureId);

  return (
    <form action={action} className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-6">
      <div className="space-y-6">
        <Section n="1" title="Période" subtitle="Bornes temporelles de l'arrêt.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field">
              <label className="field-label">Heure de début<span className="req">*</span></label>
              <input type="datetime-local" name="heure_debut" required value={debut}
                onChange={(e) => setDebut(e.target.value)} className="input" />
            </div>
            <div className="field">
              <label className="field-label">Heure de fin (optionnel)</label>
              <input type="datetime-local" name="heure_fin" value={fin}
                onChange={(e) => setFin(e.target.value)} className="input" />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 text-[12px] text-bone-600">
            {dureeMin === null ? (
              <span className="text-bone-400 italic">
                {fin ? 'Heure de fin invalide' : "Sans heure de fin → l'arrêt sera marqué EN COURS"}
              </span>
            ) : (
              <>
                <span className="eyebrow">DURÉE CALCULÉE</span>
                <span className="text-ink text-[16px] font-bold">
                  {Math.floor(dureeMin / 60)}h {String(dureeMin % 60).padStart(2, '0')}
                </span>
                <span className="text-bone-400">({dureeMin} min)</span>
              </>
            )}
          </div>
        </Section>

        <Section n="2" title="Localisation" subtitle="Circuit et sous-équipement concernés.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field">
              <label className="field-label">Circuit / S-E</label>
              <select name="circuit_id" value={circuitId} onChange={(e) => setCircuitId(e.target.value)} className="select">
                <option value="">— Aucun —</option>
                {circuits.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} ({c.famille.toLowerCase()})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Sous-équipement</label>
              <select name="equipement_id" defaultValue={initial?.equipement_id ?? ''} className="select">
                <option value="">— Aucun —</option>
                {equipementsFiltres.map((e) => (
                  <option key={e.id} value={e.id}>{e.code}{e.libelle ? ` · ${e.libelle}` : ''}</option>
                ))}
              </select>
            </div>
          </div>
        </Section>

        <Section n="3" title="Cause" subtitle="Nature standardisée et description.">
          <div className="field">
            <label className="field-label">Nature de l'arrêt<span className="req">*</span></label>
            <select name="nature_id" required value={natureId} onChange={(e) => setNatureId(e.target.value)} className="select">
              <option value="">— Sélectionner —</option>
              {Object.entries(groupBy(natures, (n) => n.famille)).map(([fam, list]) => (
                <optgroup key={fam} label={fam}>
                  {list.map((n) => <option key={n.id} value={n.id}>{n.libelle}</option>)}
                </optgroup>
              ))}
            </select>
            {natureSel && (
              <span className={`tag ${familleColor[natureSel.famille]} mt-2 self-start`}>
                {natureSel.famille}
              </span>
            )}
          </div>
          <div className="field mt-4">
            <label className="field-label">Description / justification</label>
            <textarea name="description" defaultValue={initial?.description ?? ''} className="textarea"
              placeholder="Précision sur l'évènement, équipement, décision prise…" />
          </div>
        </Section>

        <Section n="4" title="Contexte" subtitle="Affectation, qualité, destination.">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="field">
              <label className="field-label">Affectation (navire / opération)</label>
              <input name="affectation" defaultValue={initial?.affectation ?? ''} className="input" placeholder="ex. TRAMMO BAUMANN" />
            </div>
            <div className="field">
              <label className="field-label">Qualité</label>
              <select name="qualite_id" defaultValue={initial?.qualite_id ?? ''} className="select">
                <option value="">— —</option>
                {qualites.map((q) => <option key={q.id} value={q.id}>{q.code}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Destination</label>
              <input name="destination" defaultValue={initial?.destination ?? ''} className="input" placeholder="—" />
            </div>
          </div>
        </Section>
      </div>

      <aside className="space-y-5">
        <div className="surface p-5">
          <div className="eyebrow eyebrow-ocp mb-3">Traçabilité</div>
          <div className="field">
            <label className="field-label">Saisi par</label>
            <select name="utilisateur_id" defaultValue={initial?.utilisateur_id ?? utilisateurs[0]?.id ?? ''} className="select">
              {utilisateurs.map((u) => (
                <option key={u.id} value={u.id}>{u.matricule} — {u.nom}</option>
              ))}
            </select>
          </div>
          <div className="field mt-4">
            <label className="field-label">Poste</label>
            <select name="poste" defaultValue={initial?.poste ?? 'MATIN'} className="select">
              <option value="MATIN">MATIN</option>
              <option value="APRES_MIDI">APRÈS-MIDI</option>
              <option value="NUIT">NUIT</option>
              <option value="JOURNEE">JOURNÉE</option>
            </select>
          </div>
          <div className="mt-5 pt-4 hairline border-t text-[11.5px] text-bone-500 leading-relaxed">
            La saisie déclenche une mise à jour des indicateurs <strong>TRS</strong>, du Pareto et du dashboard.
            Tracé dans <code>audit_log</code>.
          </div>
        </div>

        <div className="surface p-5">
          <div className="eyebrow eyebrow-ocp mb-3">Aide saisie</div>
          <ul className="space-y-1.5 text-[12.5px] text-bone-600">
            <li>• La <strong>nature</strong> est obligatoire et standardisée (référentiel).</li>
            <li>• Si l'arrêt est en cours, laisser l'heure de fin vide.</li>
            <li>• L'équipement n'est requis que pour des arrêts techniques.</li>
            <li>• Les arrêts navire doivent être renseignés avec l'affectation.</li>
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <button type="submit" className="btn justify-center w-full">
            {mode === 'edit' ? 'Mettre à jour l\'arrêt' : 'Enregistrer l\'arrêt'}
          </button>
          <Link href="/arrets" className="btn btn-ghost justify-center w-full">Annuler</Link>
        </div>
      </aside>
    </form>
  );
}

function Section({ n, title, subtitle, children }: { n: string; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="surface p-5">
      <header className="flex items-center gap-3 mb-4 pb-3 hairline border-b">
        <span className="font-bold text-[12px] text-bone-400 tabular">{n.padStart(2, '0')}</span>
        <h2 className="text-[18px] leading-none font-bold">{title}</h2>
        {subtitle && <p className="text-[12.5px] text-bone-500 ml-2">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function groupBy<T>(arr: T[], key: (x: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const x of arr) {
    const k = key(x);
    (out[k] ||= []).push(x);
  }
  return out;
}
