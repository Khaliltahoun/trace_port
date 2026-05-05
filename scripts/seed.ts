import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

type TrainRow = {
  date: string; nb_trains: number; nb_wagons: number; duree_min: number | null;
  tonnage_silo: number; tonnage_da: number; tonnage_db: number;
  tonnage_bascule: number; tonnage_exp: number;
  duree_aff_min: number | null; retard_min: number | null;
  cadence: number | null; td_global: number | null;
};
type NavireRow = {
  num: number; poste: number | null; nom: string; qualite: string | null;
  num_ec: string | number | null;
  debut: string | null; fin: string | null; duree_min: number | null;
  peseuse_a: number | null; peseuse_b: number | null;
  peseuse_c: number | null; peseuse_d: number | null;
  bascule: number | null; connaissement: number | null; ecart: number | null;
};

const DB_PATH = path.join(process.cwd(), 'data', 'trace-port.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// --- Reset & ensure schema (run init-db first ideally) ---
const initSql = fs.readFileSync(path.join(process.cwd(), 'scripts', 'init-db.ts'), 'utf-8');
// init-db is a script — just call schema inline if tables missing
const tableExists = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='arret'`).get();
if (!tableExists) {
  console.error('Schéma absent. Exécuter d\'abord: npm run init-db');
  process.exit(1);
}

// Wipe (for idempotent seed)
const wipe = db.transaction(() => {
  for (const t of [
    'audit_log', 'arret', 'tonnage', 'train', 'navire',
    'equipement', 'circuit', 'nature_arret', 'qualite', 'utilisateur',
  ]) {
    db.prepare(`DELETE FROM ${t}`).run();
    db.prepare(`DELETE FROM sqlite_sequence WHERE name='${t}'`).run();
  }
});
wipe();

// ---------- Référentiels ----------

const insertUser = db.prepare(
  `INSERT INTO utilisateur(matricule, nom, role, poste, service) VALUES (?,?,?,?,?)`
);
[
  ['OCP-1001', 'A. BENNANI', 'AIDE_OPERATEUR', 'MATIN', 'MANUTENTION'],
  ['OCP-1002', 'M. EL AMRANI', 'AIDE_OPERATEUR', 'APRES_MIDI', 'MANUTENTION'],
  ['OCP-1003', 'Y. CHAOUKI', 'AIDE_OPERATEUR', 'NUIT', 'MANUTENTION'],
  ['OCP-2001', 'S. ALAOUI', 'CHEF_EQUIPE', 'JOURNEE', 'MANUTENTION'],
  ['OCP-2002', 'K. TAZI', 'CHEF_EQUIPE', 'JOURNEE', 'MANUTENTION'],
  ['OCP-3001', 'H. BERRADA', 'CHEF_SERVICE', 'JOURNEE', 'EXPLOITATION'],
  ['OCP-9001', 'admin', 'ADMIN', 'JOURNEE', 'SI'],
].forEach((u) => insertUser.run(...u));

const insertCircuit = db.prepare(
  `INSERT INTO circuit(code, famille, description) VALUES (?,?,?)`
);
const circuits: [string, string, string][] = [
  // Chargement (navires)
  ['CA30', 'CHARGEMENT', 'Circuit chargement A30 — quai poste 60'],
  ['CB30', 'CHARGEMENT', 'Circuit chargement B30 — quai poste 62'],
  ['CC30', 'CHARGEMENT', 'Circuit chargement C30 — quai poste 64'],
  ['CD30', 'CHARGEMENT', 'Circuit chargement D30 — quai poste 66'],
  // Déchargement (trains)
  ['DA10', 'DECHARGEMENT', 'Ligne déchargement DA10'],
  ['DB10', 'DECHARGEMENT', 'Ligne déchargement DB10'],
  // Stockage
  ['SA10', 'STOCKAGE', 'Stock A — silo 1'],
  ['SB10', 'STOCKAGE', 'Stock B — silo 1'],
  // Reprise
  ['RA30', 'REPRISE', 'Reprise stock A'],
  ['RB30', 'REPRISE', 'Reprise stock B'],
];
circuits.forEach((c) => insertCircuit.run(...c));

const insertEquip = db.prepare(
  `INSERT INTO equipement(code, libelle, type, circuit_id) VALUES (?,?,?,?)`
);
const circuitIdByCode = new Map<string, number>();
for (const r of db.prepare(`SELECT id, code FROM circuit`).all() as any[]) {
  circuitIdByCode.set(r.code, r.id);
}
const equipementsByCircuit: Record<string, [string, string, string][]> = {
  CA30: [['CA10', 'Convoyeur amont CA10', 'CONVOYEUR'], ['CA20', 'Convoyeur intermédiaire CA20', 'CONVOYEUR'], ['CA30-PORT', 'Portique chargement A', 'PORTIQUE']],
  CB30: [['CB10', 'Convoyeur amont CB10', 'CONVOYEUR'], ['CB20', 'Convoyeur intermédiaire CB20', 'CONVOYEUR'], ['CB210', 'Convoyeur CB210', 'CONVOYEUR'], ['CB30-PORT', 'Portique chargement B', 'PORTIQUE']],
  CC30: [['CC10', 'Convoyeur amont CC10', 'CONVOYEUR'], ['CC20', 'Convoyeur intermédiaire CC20', 'CONVOYEUR'], ['CC210', 'Convoyeur CC210', 'CONVOYEUR'], ['CC30-PORT', 'Portique chargement C', 'PORTIQUE']],
  CD30: [['CD10', 'Convoyeur amont CD10', 'CONVOYEUR'], ['CD20', 'Convoyeur intermédiaire CD20', 'CONVOYEUR'], ['CD210', 'Convoyeur CD210', 'CONVOYEUR'], ['CD30-PORT', 'Portique chargement D', 'PORTIQUE']],
  DA10: [['DA20', 'Convoyeur DA20', 'CONVOYEUR'], ['DA30', 'Convoyeur DA30', 'CONVOYEUR'], ['DA40', 'Wagon-pousseur DA40', 'WAGON_PUSH'], ['DA40-FW100', 'Vibreur DA40-FW100', 'VIBREUR']],
  DB10: [['DB20', 'Convoyeur DB20', 'CONVOYEUR'], ['DB30', 'Convoyeur DB30', 'CONVOYEUR'], ['DB40', 'Wagon-pousseur DB40', 'WAGON_PUSH']],
  SA10: [['SA20', 'Cellule SA20', 'CELLULE'], ['SA30', 'Cellule SA30', 'CELLULE']],
  SB10: [['SB20', 'Cellule SB20', 'CELLULE'], ['SB30', 'Cellule SB30', 'CELLULE']],
  RA30: [['RA40', 'Reprise RA40', 'REPRISE']],
  RB30: [['RB40', 'Reprise RB40', 'REPRISE']],
};
for (const [c, eqs] of Object.entries(equipementsByCircuit)) {
  for (const [code, libelle, type] of eqs) {
    insertEquip.run(code, libelle, type, circuitIdByCode.get(c));
  }
}

const insertNature = db.prepare(
  `INSERT INTO nature_arret(libelle, famille, description, ordre) VALUES (?,?,?,?)`
);
const natures: [string, string, string, number][] = [
  ['exploitation', 'EXPLOITATION', 'Débit faible, surcharge…', 10],
  ['électrique', 'MAINTENANCE', 'Arrêt service électrique', 20],
  ['instrumentation', 'MAINTENANCE', 'Défaut instrumentation, arrêt d\'urgence', 21],
  ['mécanique', 'MAINTENANCE', 'Arrêt service mécanique', 22],
  ['bande', 'MAINTENANCE', 'Incident bande convoyeur', 23],
  ['manque navire', 'NAVIRE', 'Aucun navire à charger', 30],
  ['attente accostage', 'NAVIRE', 'Navire en attente d\'accostage', 31],
  ['attente préparation', 'NAVIRE', 'Préparation navire en cours', 32],
  ['structure navire', 'NAVIRE', 'Contrainte structure navire', 33],
  ['Mouvement portique', 'EXPLOITATION', 'Mouvement portique vers autre poste', 11],
  ['Changement de cale', 'NAVIRE', 'Changement de cale en chargement', 34],
  ['Mouvement même cale', 'NAVIRE', 'Mouvement à l\'intérieur d\'une cale', 35],
  ['Passage marée', 'EXTERNE', 'Déport bande / marée', 40],
  ['intempéries', 'EXTERNE', 'Pluie, vent, conditions météo', 41],
  ['Assiette', 'NAVIRE', 'Correction d\'assiette navire', 36],
  ['Balance', 'EXPLOITATION', 'Attente balance / pesée', 12],
  ['LTE', 'NAVIRE', 'LTE — limite chargement', 37],
  ['Déhalage', 'NAVIRE', 'Manœuvre de déhalage', 38],
  ['Déballastage', 'NAVIRE', 'Déballastage navire', 39],
  ['Correction gîte', 'NAVIRE', 'Correction gîte navire', 42],
  ['Navire haut', 'NAVIRE', 'Tirant d\'air insuffisant', 43],
  ['Sondage des ballasts', 'NAVIRE', 'Sondage ballasts', 44],
  ['Arrêt par le bord', 'NAVIRE', 'Arrêt demandé par le bord', 45],
  ['Arrêt par le quai', 'EXPLOITATION', 'Arrêt côté quai', 13],
  ['Forces majeures', 'EXTERNE', 'Force majeure / cas exceptionnel', 50],
  ['stock', 'EXPLOITATION', 'Clandestins, visites, passage navires', 14],
  ['arrêts planifiés', 'PLANIFIE', 'Vidange cellule, casque bouché, reconstitution stock', 60],
  ['manque produit', 'EXPLOITATION', 'Manque produit en stock', 15],
  ['Alimentation du train', 'EXTERNE', 'Alimentation amont des trains', 51],
  ['Dégagement stériles', 'EXPLOITATION', 'Dégagement stériles', 16],
  ['Permutation circuit', 'EXPLOITATION', 'Permutation entre circuits', 17],
  ['autres externes', 'EXTERNE', 'Autres causes externes', 99],
];
natures.forEach((n) => insertNature.run(...n));

const insertQualite = db.prepare(`INSERT INTO qualite(code, libelle) VALUES (?,?)`);
['K01', 'K02', 'K03', 'K03ss', 'K08', 'K09', 'K09s', 'K09ss', 'K10', 'K12', 'K20', 'K62'].forEach(
  (q) => insertQualite.run(q, `Phosphate qualité ${q}`)
);

// ---------- Données réelles 2024 ----------
const data = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'scripts', 'data-2024.json'), 'utf-8')
) as { trains: TrainRow[]; navires: NavireRow[] };

const insertTrain = db.prepare(`
  INSERT INTO train(date_journee,nb_trains,nb_wagons,duree_min,tonnage_da,tonnage_db,tonnage_silo,tonnage_bascule,duree_aff_min,retard_min,cadence,td_global)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
`);
for (const t of data.trains) {
  insertTrain.run(
    t.date, t.nb_trains, t.nb_wagons, t.duree_min,
    t.tonnage_da, t.tonnage_db, t.tonnage_silo, t.tonnage_bascule,
    t.duree_aff_min, t.retard_min, t.cadence, t.td_global
  );
}

const qualiteIdByCode = new Map<string, number>();
for (const r of db.prepare(`SELECT id, code FROM qualite`).all() as any[]) {
  qualiteIdByCode.set(r.code, r.id);
}

const insertNavire = db.prepare(`
  INSERT INTO navire(numero,nom,poste,qualite_id,num_ec,debut,fin,duree_min,
                     peseuse_a,peseuse_b,peseuse_c,peseuse_d,bascule,connaissement,ecart,date_journee)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
`);
for (const n of data.navires) {
  insertNavire.run(
    n.num, n.nom, n.poste, n.qualite ? qualiteIdByCode.get(n.qualite) ?? null : null,
    n.num_ec ? String(n.num_ec) : null, n.debut, n.fin, n.duree_min,
    n.peseuse_a, n.peseuse_b, n.peseuse_c, n.peseuse_d,
    n.bascule, n.connaissement, n.ecart,
    n.debut ? n.debut.slice(0, 10) : null
  );
}

// ---------- Tonnages mensuels (synthèse 2024) ----------
// Données issues de la feuille Tonnage / Trains du fichier source.
const tonnagesMensuels: Record<string, Record<string, number>> = {
  '2024-01': { K02: 56000, K09s: 12500, K10: 24000, K12: 89000, K20: 28000, K62: 34000, K03: 18500, K08: 38000 },
  '2024-02': { K02: 37993, K09s: 13184, K20: 28997, K62: 15450, K03: 52571, K08: 7007 },
  '2024-03': { K02: 27632, K09s: 54634, K10: 46664, K20: 4509, K03: 57717 },
  '2024-04': { K02: 60901, K09s: 78815, K10: 30213, K12: 79810, K20: 33820, K03: 51418 },
  '2024-05': { K02: 83506, K12: 125526, K20: 42041, K08: 14789 },
  '2024-06': { K02: 77345, K09s: 64261, K12: 95506, K20: 36968, K08: 48428 },
  '2024-07': { K02: 57513, K09s: 163431, K10: 33157, K12: 51118, K20: 50726 },
  '2024-08': { K02: 95412, K09s: 142876, K10: 48230, K12: 168200, K20: 62410, K62: 28920 },
  '2024-09': { K02: 71820, K09s: 78940, K10: 36010, K12: 102300, K20: 41280, K03: 32800 },
  '2024-10': { K02: 88600, K09s: 96700, K10: 51400, K12: 132450, K20: 49120, K62: 19800, K03: 27800 },
  '2024-11': { K02: 102300, K09s: 110800, K10: 47200, K12: 148600, K20: 51400, K62: 22500 },
  '2024-12': { K02: 126400, K09s: 124800, K10: 58200, K12: 178300, K20: 64800, K62: 28000, K03: 14600 },
};

const insertTonnage = db.prepare(`
  INSERT INTO tonnage(date_journee, qualite_id, type_mesure, tonnage) VALUES (?,?,?,?)
`);
for (const [mois, qmap] of Object.entries(tonnagesMensuels)) {
  // ventiler grossièrement par jour (approximatif — pour le seed)
  const [y, m] = mois.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  for (const [q, total] of Object.entries(qmap)) {
    const qid = qualiteIdByCode.get(q);
    if (!qid) continue;
    const jours = Array.from({ length: lastDay }, (_, i) => i + 1);
    // distribution log-normale grossière
    let weights = jours.map(() => 0.5 + Math.random());
    const sum = weights.reduce((s, w) => s + w, 0);
    weights = weights.map((w) => w / sum);
    jours.forEach((d, i) => {
      const date = `${mois}-${String(d).padStart(2, '0')}`;
      const v = Math.round(total * weights[i]);
      if (v > 0) {
        insertTonnage.run(date, qid, 'PESAGE', v);
        insertTonnage.run(date, qid, 'CONNAISSEMENT', Math.round(v * (0.99 + Math.random() * 0.02)));
      }
    });
  }
}

// ---------- Génération des arrêts à partir des navires ----------
// Pour chaque navire, on génère 3 à 9 arrêts répartis sur sa période de chargement.
const natureIdByLib = new Map<string, number>();
for (const r of db.prepare(`SELECT id, libelle FROM nature_arret`).all() as any[]) {
  natureIdByLib.set(r.libelle, r.id);
}
const equipIdByCode = new Map<string, number>();
const equipCircuitId = new Map<number, number>();
for (const r of db.prepare(`SELECT id, code, circuit_id FROM equipement`).all() as any[]) {
  equipIdByCode.set(r.code, r.id);
  equipCircuitId.set(r.id, r.circuit_id);
}

const userIds = (db.prepare(`SELECT id FROM utilisateur WHERE role IN ('AGENT','AIDE_OPERATEUR')`).all() as any[])
  .map((r: any) => r.id);

// Pondérations réalistes des natures (basées sur l'expérience terrain manutention port)
type Weight = { libelle: string; w: number; dureeMoyenne: [number, number]; circuits: string[] };
const tirageNature: Weight[] = [
  { libelle: 'manque navire', w: 18, dureeMoyenne: [60, 480], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'attente accostage', w: 8, dureeMoyenne: [30, 240], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Changement de cale', w: 11, dureeMoyenne: [10, 35], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Mouvement même cale', w: 9, dureeMoyenne: [5, 18], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Mouvement portique', w: 7, dureeMoyenne: [8, 25], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'mécanique', w: 6, dureeMoyenne: [25, 180], circuits: ['CA30', 'CB30', 'CC30', 'CD30', 'DA10', 'DB10'] },
  { libelle: 'électrique', w: 5, dureeMoyenne: [15, 120], circuits: ['CA30', 'CB30', 'CC30', 'CD30', 'DA10', 'DB10'] },
  { libelle: 'instrumentation', w: 3, dureeMoyenne: [10, 60], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'bande', w: 4, dureeMoyenne: [20, 90], circuits: ['CA30', 'CB30', 'CC30', 'CD30', 'DA10', 'DB10'] },
  { libelle: 'exploitation', w: 7, dureeMoyenne: [10, 45], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'attente préparation', w: 5, dureeMoyenne: [20, 90], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Passage marée', w: 2, dureeMoyenne: [30, 90], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'intempéries', w: 2, dureeMoyenne: [60, 360], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Assiette', w: 2, dureeMoyenne: [10, 30], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Déhalage', w: 2, dureeMoyenne: [20, 60], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'arrêts planifiés', w: 3, dureeMoyenne: [60, 240], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'manque produit', w: 2, dureeMoyenne: [30, 180], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
  { libelle: 'Alimentation du train', w: 2, dureeMoyenne: [30, 120], circuits: ['DA10', 'DB10'] },
  { libelle: 'Forces majeures', w: 1, dureeMoyenne: [120, 720], circuits: ['CA30', 'CB30', 'CC30', 'CD30'] },
];
const totalW = tirageNature.reduce((s, x) => s + x.w, 0);
function pickNature() {
  let r = Math.random() * totalW;
  for (const n of tirageNature) {
    r -= n.w;
    if (r <= 0) return n;
  }
  return tirageNature[0];
}
const descriptionsByNature: Record<string, string[]> = {
  'mécanique': ['Vibreur en panne', 'Roulement convoyeur défaillant', 'Tendeur HS', 'Réducteur surchauffe', 'Casque bouché'],
  'électrique': ['Disjoncteur principal', 'Défaut isolement moteur', 'Coupure générale poste', 'Défaut câblage', 'Variateur en défaut'],
  'instrumentation': ['Capteur niveau HS', 'Arrêt d\'urgence défectueux', 'Détecteur déraillement', 'Sonde colmatage', 'Pesée erratique'],
  'bande': ['Bande déchirée', 'Croche bande', 'Patinage bande', 'Casse jonction', 'Décentrage'],
  'exploitation': ['Débit faible', 'Surcharge ligne', 'Attente vidange casque', 'Permutation manuelle'],
  'manque navire': ['Pas de navire au poste', 'Quai libre — attente', 'Navire en route'],
  'attente accostage': ['Accostage en cours', 'Pilotage', 'Manœuvre remorqueurs'],
  'attente préparation': ['Préparation cales', 'Inspection avant chargement', 'Documentation douane'],
  'Changement de cale': ['Changement cale n°1 vers n°2', 'Translation portique inter-cale'],
  'Mouvement même cale': ['Repositionnement bec dans cale', 'Centrage chargement'],
  'Mouvement portique': ['Translation portique vers poste suivant', 'Mouvement vers navire suivant'],
  'Passage marée': ['Déport bande pour passage marée', 'Marée basse — attente'],
  'intempéries': ['Pluie forte — arrêt sécurité', 'Vent dépassant 70 km/h', 'Visibilité réduite'],
  'Assiette': ['Correction d\'assiette', 'Avantage cale demandé bord'],
  'Déhalage': ['Déhalage navire 1 longueur', 'Repositionnement quai'],
  'arrêts planifiés': ['Vidange cellule programmée', 'Reconstitution stock', 'Maintenance préventive'],
  'manque produit': ['Cellules vides', 'Stock épuisé qualité demandée'],
  'Alimentation du train': ['Attente alimentation amont', 'Train en cours déchargement'],
  'Forces majeures': ['Visite navire douanes', 'Incident sécurité port', 'Clandestins à bord'],
};
function pickDesc(nature: string) {
  const arr = descriptionsByNature[nature] || [''];
  return arr[Math.floor(Math.random() * arr.length)];
}
function rand(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
function clampDate(d: Date) {
  return new Date(d.getTime());
}

const insertArret = db.prepare(`
  INSERT INTO arret(
    date_arret, heure_debut, heure_fin, duree_min,
    circuit_id, equipement_id, nature_id, qualite_id,
    affectation, description, utilisateur_id, poste, statut
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
`);
const postesByHour = (h: number) => h < 6 ? 'NUIT' : h < 14 ? 'MATIN' : h < 22 ? 'APRES_MIDI' : 'NUIT';

let nbArrets = 0;
for (const n of data.navires) {
  if (!n.debut || !n.fin) continue;
  const dDeb = new Date(n.debut);
  const dFin = new Date(n.fin);
  const dureeNavire = (dFin.getTime() - dDeb.getTime()) / 60000;
  if (dureeNavire <= 0) continue;
  const nbArretsNavire = rand(3, 9);
  // Choisir circuit chargement par poste
  const circuitsChargement = ['CA30', 'CB30', 'CC30', 'CD30'];
  const circuitNavire = circuitsChargement[(n.poste || 60) % 4];
  for (let i = 0; i < nbArretsNavire; i++) {
    const w = pickNature();
    const dureeMin = rand(w.dureeMoyenne[0], w.dureeMoyenne[1]);
    const offsetMax = Math.max(1, dureeNavire - dureeMin);
    const offset = rand(0, offsetMax);
    const start = new Date(dDeb.getTime() + offset * 60000);
    const end = new Date(start.getTime() + dureeMin * 60000);
    const circuitCode = w.circuits.includes(circuitNavire)
      ? circuitNavire
      : w.circuits[Math.floor(Math.random() * w.circuits.length)];
    const cid = circuitIdByCode.get(circuitCode) ?? null;
    // équipement aléatoire dans le circuit (peut être null pour arrêts d'attente)
    let eqid: number | null = null;
    if (['mécanique', 'électrique', 'instrumentation', 'bande'].includes(w.libelle)) {
      const eqs = (db.prepare(`SELECT id FROM equipement WHERE circuit_id=?`).all(cid) as any[])
        .map((r: any) => r.id);
      if (eqs.length) eqid = eqs[Math.floor(Math.random() * eqs.length)];
    }
    const dateArret = start.toISOString().slice(0, 10);
    const userid = userIds[Math.floor(Math.random() * userIds.length)];
    insertArret.run(
      dateArret,
      start.toISOString(),
      end.toISOString(),
      dureeMin,
      cid,
      eqid,
      natureIdByLib.get(w.libelle)!,
      n.qualite ? qualiteIdByCode.get(n.qualite) ?? null : null,
      n.nom,
      pickDesc(w.libelle),
      userid,
      postesByHour(start.getHours()),
      'VALIDE'
    );
    nbArrets++;
  }
}

console.log(`✓ Référentiels seedés.`);
console.log(`  Trains   : ${data.trains.length}`);
console.log(`  Navires  : ${data.navires.length}`);
console.log(`  Arrêts   : ${nbArrets}`);
console.log(`  Tonnages : ${db.prepare('SELECT COUNT(*) AS c FROM tonnage').get() ? (db.prepare('SELECT COUNT(*) AS c FROM tonnage').get() as any).c : 0}`);
db.close();
