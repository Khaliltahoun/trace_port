import { db } from './db';

export type KpiPeriode = {
  debut: string; // YYYY-MM-DD
  fin: string;   // YYYY-MM-DD (inclus)
};

export type KpiSnapshot = {
  periode: KpiPeriode;
  // Temps (minutes)
  affectationOuverture: number;     // minutes — durée d'affectation période
  arretsTotal: number;
  arretsExploitation: number;
  arretsMaintenance: number;
  arretsExterne: number;
  arretsNavire: number;
  arretsPlanifie: number;
  heuresMarche: number;
  // Tonnage
  tonnagePesage: number;
  tonnageConnaissement: number;
  // KPIs
  trsExploitation: number; // sans arrêts d'exploitation
  trsMaintenance: number;  // sans arrêts maintenance
  trsGlobal: number;
  trgExploitation: number; // heures de marche / AO
  debitHoraire: number;    // tonnes / heure de marche
  // Trafic
  nbNavires: number;
  nbTrains: number;
  // Saisies
  nbArrets: number;
};

export type ParetoLigne = {
  natureId: number;
  libelle: string;
  famille: string;
  dureeMin: number;
  pct: number;
  cumulPct: number;
  nbArrets: number;
};

export type ArretParCircuit = {
  circuitId: number | null;
  code: string | null;
  famille: string | null;
  dureeMin: number;
  nbArrets: number;
};

export type SerieJournaliere = {
  date: string;
  dureeArretsMin: number;
  tonnage: number;
};

const FAMILLES_MAINT = ['MAINTENANCE'];
const FAMILLES_EXPLOIT = ['EXPLOITATION'];
const FAMILLES_NAVIRE = ['NAVIRE'];

function daysBetween(d1: string, d2: string): number {
  const a = new Date(d1 + 'T00:00:00Z').getTime();
  const b = new Date(d2 + 'T00:00:00Z').getTime();
  return Math.round((b - a) / (24 * 3600 * 1000)) + 1;
}

export function computeKpi(periode: KpiPeriode): KpiSnapshot {
  const D = db();

  // Durée d'affectation : 24h × jours × nombre de circuits actifs en parallèle
  // (les 4 circuits chargement + 2 déchargement tournent simultanément)
  const nbJours = daysBetween(periode.debut, periode.fin);
  const nbCircuitsActifs = (D.prepare(`
    SELECT COUNT(DISTINCT circuit_id) AS n FROM arret
    WHERE date_arret BETWEEN ? AND ?
      AND statut IN ('VALIDE','CORRIGE')
      AND circuit_id IS NOT NULL
  `).get(periode.debut, periode.fin) as { n: number }).n;
  const N = Math.max(nbCircuitsActifs, 1);
  const ao = nbJours * 24 * 60 * N;

  // Agrégat des arrêts par famille
  const rows = D.prepare(`
    SELECT n.famille AS famille, COALESCE(SUM(a.duree_min),0) AS d, COUNT(*) AS c
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    WHERE a.date_arret BETWEEN ? AND ?
      AND a.statut IN ('VALIDE','CORRIGE')
    GROUP BY n.famille
  `).all(periode.debut, periode.fin) as { famille: string; d: number; c: number }[];

  const byFam: Record<string, number> = {};
  let nbArrets = 0;
  for (const r of rows) { byFam[r.famille] = r.d; nbArrets += r.c; }

  const arretsExploitation = byFam['EXPLOITATION'] || 0;
  const arretsMaintenance = byFam['MAINTENANCE'] || 0;
  const arretsExterne = byFam['EXTERNE'] || 0;
  const arretsNavire = byFam['NAVIRE'] || 0;
  const arretsPlanifie = byFam['PLANIFIE'] || 0;
  const arretsTotal = arretsExploitation + arretsMaintenance + arretsExterne + arretsNavire + arretsPlanifie;
  const heuresMarche = Math.max(0, ao - arretsTotal);

  // Tonnage
  const tonRow = D.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type_mesure='PESAGE' THEN tonnage END),0) AS pesage,
      COALESCE(SUM(CASE WHEN type_mesure='CONNAISSEMENT' THEN tonnage END),0) AS conn
    FROM tonnage
    WHERE date_journee BETWEEN ? AND ?
  `).get(periode.debut, periode.fin) as { pesage: number; conn: number };

  const trsExploitation = ao > 0 ? (ao - arretsExploitation) / ao : 0;
  const trsMaintenance = ao > 0 ? (ao - arretsMaintenance) / ao : 0;
  const trsGlobal = ao > 0 ? (ao - arretsTotal) / ao : 0;
  const trgExploitation = ao > 0 ? heuresMarche / ao : 0;
  const debitHoraire = heuresMarche > 0 ? tonRow.pesage / (heuresMarche / 60) : 0;

  // Trafic
  const nbNavires = (D.prepare(`
    SELECT COUNT(*) AS c FROM navire WHERE date_journee BETWEEN ? AND ?
  `).get(periode.debut, periode.fin) as { c: number }).c;

  const nbTrainsRow = D.prepare(`
    SELECT COALESCE(SUM(nb_trains),0) AS c FROM train
    WHERE date_journee BETWEEN ? AND ?
  `).get(periode.debut, periode.fin) as { c: number };

  return {
    periode,
    affectationOuverture: ao,
    arretsTotal,
    arretsExploitation,
    arretsMaintenance,
    arretsExterne,
    arretsNavire,
    arretsPlanifie,
    heuresMarche,
    tonnagePesage: tonRow.pesage,
    tonnageConnaissement: tonRow.conn,
    trsExploitation,
    trsMaintenance,
    trsGlobal,
    trgExploitation,
    debitHoraire,
    nbNavires,
    nbTrains: nbTrainsRow.c,
    nbArrets,
  };
}

export function paretoCauses(periode: KpiPeriode, limit = 12): ParetoLigne[] {
  const rows = db().prepare(`
    SELECT n.id AS natureId, n.libelle, n.famille,
           COALESCE(SUM(a.duree_min),0) AS dureeMin,
           COUNT(*) AS nbArrets
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    WHERE a.date_arret BETWEEN ? AND ? AND a.statut IN ('VALIDE','CORRIGE')
    GROUP BY n.id
    ORDER BY dureeMin DESC
    LIMIT ?
  `).all(periode.debut, periode.fin, limit) as ParetoLigne[];
  const total = rows.reduce((s, r) => s + r.dureeMin, 0) || 1;
  let cum = 0;
  return rows.map((r) => {
    const pct = r.dureeMin / total;
    cum += pct;
    return { ...r, pct, cumulPct: cum };
  });
}

export function arretsParCircuit(periode: KpiPeriode): ArretParCircuit[] {
  return db().prepare(`
    SELECT c.id AS circuitId, c.code AS code, c.famille AS famille,
           COALESCE(SUM(a.duree_min),0) AS dureeMin,
           COUNT(*) AS nbArrets
    FROM arret a
    LEFT JOIN circuit c ON c.id = a.circuit_id
    WHERE a.date_arret BETWEEN ? AND ? AND a.statut IN ('VALIDE','CORRIGE')
    GROUP BY c.id
    ORDER BY dureeMin DESC
  `).all(periode.debut, periode.fin) as ArretParCircuit[];
}

export function serieJournaliere(periode: KpiPeriode): SerieJournaliere[] {
  // 1 ligne par jour
  const arrets = db().prepare(`
    SELECT date_arret AS date, COALESCE(SUM(duree_min),0) AS d
    FROM arret WHERE date_arret BETWEEN ? AND ? AND statut IN ('VALIDE','CORRIGE')
    GROUP BY date_arret
  `).all(periode.debut, periode.fin) as { date: string; d: number }[];
  const tons = db().prepare(`
    SELECT date_journee AS date, COALESCE(SUM(tonnage),0) AS t
    FROM tonnage WHERE date_journee BETWEEN ? AND ? AND type_mesure='PESAGE'
    GROUP BY date_journee
  `).all(periode.debut, periode.fin) as { date: string; t: number }[];
  const map = new Map<string, SerieJournaliere>();
  // créer toutes les dates
  const start = new Date(periode.debut + 'T00:00:00Z');
  const end = new Date(periode.fin + 'T00:00:00Z');
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    map.set(k, { date: k, dureeArretsMin: 0, tonnage: 0 });
  }
  arrets.forEach((r) => {
    const e = map.get(r.date);
    if (e) e.dureeArretsMin = r.d;
  });
  tons.forEach((r) => {
    const e = map.get(r.date);
    if (e) e.tonnage = r.t;
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function defaultPeriodMois(): KpiPeriode {
  // Dernier mois ayant des données
  const max = db().prepare(`SELECT MAX(date_arret) AS d FROM arret`).get() as { d: string | null };
  const ref = max?.d ? new Date(max.d) : new Date();
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth();
  const debut = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const fin = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  return { debut, fin };
}
