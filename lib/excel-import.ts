import * as XLSX from 'xlsx';
import { db } from './db';

/**
 * Parse un classeur xlsx ayant la structure du fichier source
 * « Bilan et synthèses des arrêts ... » et alimente la base TRACE-PORT.
 */

export type ImportResult = {
  arrets: number;
  tonnages: number;
  navires: number;
  trains: number;
  warnings: string[];
};

type Cell = { v?: any; t?: string; w?: string };
type SheetData = Record<string, any>;

export async function importWorkbook(
  buffer: Buffer | Uint8Array | ArrayBuffer,
  options: { mode?: 'merge' | 'replace'; annee?: number } = {},
): Promise<ImportResult> {
  const { mode = 'merge', annee = 2024 } = options;

  const u8 =
    buffer instanceof ArrayBuffer ? new Uint8Array(buffer) :
    buffer instanceof Uint8Array ? buffer :
    new Uint8Array((buffer as Buffer).buffer, (buffer as Buffer).byteOffset, (buffer as Buffer).byteLength);

  const wb = XLSX.read(u8, { type: 'array', cellDates: true, cellNF: true, cellText: true });

  const result: ImportResult = { arrets: 0, tonnages: 0, navires: 0, trains: 0, warnings: [] };
  const D = db();

  if (mode === 'replace') {
    D.prepare(`DELETE FROM arret WHERE substr(date_arret,1,4)=?`).run(String(annee));
    D.prepare(`DELETE FROM tonnage WHERE substr(date_journee,1,4)=?`).run(String(annee));
    D.prepare(`DELETE FROM train WHERE substr(date_journee,1,4)=?`).run(String(annee));
    D.prepare(`DELETE FROM navire WHERE substr(date_journee,1,4)=?`).run(String(annee));
  }

  const findSheet = (name: string) =>
    wb.SheetNames.find((n) => n.trim().toLowerCase() === name.trim().toLowerCase());

  const bilanName = findSheet('Bilan');
  if (bilanName) {
    result.arrets = importBilan(wb.Sheets[bilanName] as SheetData, D, result.warnings);
  } else result.warnings.push('Feuille « Bilan » absente.');

  const tonName = findSheet('Tonnage');
  if (tonName) result.tonnages = importTonnage(wb.Sheets[tonName] as SheetData, D, annee, result.warnings);

  const trainName = findSheet('Trains');
  if (trainName) result.trains = importTrains(wb.Sheets[trainName] as SheetData, D, result.warnings);

  const navName = findSheet('Navire');
  if (navName) result.navires = importNavire(wb.Sheets[navName] as SheetData, D, result.warnings);

  return result;
}

// ============================================================
//                     Helpers
// ============================================================
function ref(col: number, row: number): string {
  return XLSX.utils.encode_cell({ c: col - 1, r: row - 1 });
}
function getCell(sheet: SheetData, col: number, row: number): Cell | undefined {
  return sheet[ref(col, row)];
}
function cellStr(c: Cell | undefined): string | null {
  if (!c || c.v == null) return null;
  if (c.v instanceof Date) return null;
  const s = String(c.v).trim();
  return s.length ? s : null;
}
function cellNum(c: Cell | undefined): number | null {
  if (!c || c.v == null) return null;
  if (typeof c.v === 'number') return c.v;
  if (typeof c.v === 'string') {
    const n = Number(c.v.replace(/\s/g, '').replace(',', '.'));
    return isNaN(n) ? null : n;
  }
  return null;
}
function parseDate(c: Cell | undefined): Date | null {
  if (!c || c.v == null) return null;
  if (c.v instanceof Date) return c.v;
  if (typeof c.v === 'number') {
    // Excel serial → Date. >= 60 corrige le bug de 1900.
    const days = c.v;
    const ms = (days - 25569) * 86400 * 1000;
    return new Date(ms);
  }
  if (typeof c.v === 'string') {
    const d = new Date(c.v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}
// Excel time → minutes (jour = 1)
function excelTimeMinutes(c: Cell | undefined): number | null {
  if (!c || c.v == null) return null;
  if (typeof c.v === 'number') return Math.round(c.v * 1440);
  if (c.v instanceof Date) {
    // Si la date a été interprétée par cellDates, on calcule le delta depuis 1899-12-30
    const epoch = Date.UTC(1899, 11, 30);
    const ms = c.v.getTime() - epoch;
    return Math.max(0, Math.round(ms / 60000));
  }
  if (typeof c.v === 'string') {
    const m = c.v.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
    if (m) return parseInt(m[1]) * 60 + parseInt(m[2]);
    const n = Number(c.v);
    if (!isNaN(n)) return Math.round(n * 1440);
  }
  return null;
}

// ============================================================
//                       BILAN
// ============================================================
function importBilan(ws: SheetData, D: any, warnings: string[]): number {
  const insertArret = D.prepare(`
    INSERT INTO arret(date_arret, heure_debut, heure_fin, duree_min,
                      circuit_id, equipement_id, nature_id, qualite_id,
                      affectation, destination, description, statut)
    VALUES (?,?,?,?,?,?,?,?,?,?,?, 'VALIDE')
  `);

  const circByCode = new Map<string, number>();
  const equipByCode = new Map<string, number>();
  const natureByLib = new Map<string, number>();
  const qualByCode = new Map<string, number>();
  for (const r of D.prepare(`SELECT id, code FROM circuit`).all() as any[]) circByCode.set(r.code, r.id);
  for (const r of D.prepare(`SELECT id, code FROM equipement`).all() as any[]) equipByCode.set(r.code, r.id);
  for (const r of D.prepare(`SELECT id, libelle FROM nature_arret`).all() as any[]) natureByLib.set(r.libelle, r.id);
  for (const r of D.prepare(`SELECT id, code FROM qualite`).all() as any[]) qualByCode.set(r.code, r.id);

  const ensureNature = (lib: string): number => {
    const k = lib.trim();
    if (natureByLib.has(k)) return natureByLib.get(k)!;
    // tolérer petites variantes
    const lower = k.toLowerCase();
    for (const [key, id] of natureByLib.entries()) {
      if (key.toLowerCase() === lower) {
        natureByLib.set(k, id);
        return id;
      }
    }
    const r = D.prepare(`INSERT INTO nature_arret(libelle, famille, ordre) VALUES (?,?,?)`).run(k, 'EXTERNE', 99);
    const id = Number(r.lastInsertRowid);
    natureByLib.set(k, id);
    warnings.push(`Nature « ${k} » créée.`);
    return id;
  };
  const ensureCircuit = (code: string): number | null => {
    if (!code) return null;
    if (circByCode.has(code)) return circByCode.get(code)!;
    const r = D.prepare(`INSERT INTO circuit(code, famille) VALUES (?,?)`).run(code, 'AUTRE');
    const id = Number(r.lastInsertRowid);
    circByCode.set(code, id);
    return id;
  };
  const ensureEquip = (code: string, circuitId: number | null): number | null => {
    if (!code) return null;
    if (equipByCode.has(code)) return equipByCode.get(code)!;
    const r = D.prepare(`INSERT INTO equipement(code, circuit_id) VALUES (?,?)`).run(code, circuitId);
    const id = Number(r.lastInsertRowid);
    equipByCode.set(code, id);
    return id;
  };
  const ensureQual = (code: string): number | null => {
    if (!code) return null;
    if (qualByCode.has(code)) return qualByCode.get(code)!;
    const r = D.prepare(`INSERT INTO qualite(code) VALUES (?)`).run(code);
    const id = Number(r.lastInsertRowid);
    qualByCode.set(code, id);
    return id;
  };

  // Trouver la dernière ligne avec contenu en col D (début) ou C (nature)
  const refRange = ws['!ref'] as string | undefined;
  const range = refRange ? XLSX.utils.decode_range(refRange) : null;
  const lastRow = range ? Math.min(range.e.r + 1, 100000) : 1000;

  let count = 0;
  for (let r = 11; r <= lastRow; r++) {
    const seClet = cellStr(getCell(ws, 1, r));
    const sE = cellStr(getCell(ws, 2, r));
    const nature = cellStr(getCell(ws, 3, r));
    const debutCell = getCell(ws, 4, r);
    const finCell = getCell(ws, 5, r);
    const dureeCell = getCell(ws, 6, r);
    const descr = cellStr(getCell(ws, 7, r));
    const affect = cellStr(getCell(ws, 8, r));
    const qualite = cellStr(getCell(ws, 9, r));
    const dest = cellStr(getCell(ws, 10, r));

    if (!nature) continue;
    if (!debutCell?.v && !dureeCell?.v && !finCell?.v) continue;

    const dDeb = parseDate(debutCell);
    const dFin = parseDate(finCell);
    let dureeMin: number | null = null;
    if (dureeCell?.v != null) dureeMin = excelTimeMinutes(dureeCell);
    if (dureeMin == null && dDeb && dFin) {
      dureeMin = Math.max(0, Math.round((dFin.getTime() - dDeb.getTime()) / 60000));
    }
    if (!dDeb) continue;

    const natureId = ensureNature(nature);
    const circuitCode = (seClet || sE || '').toString().trim();
    const equipCode = (sE || '').toString().trim();
    const circuitId = ensureCircuit(circuitCode);
    const equipId = ensureEquip(equipCode, circuitId);
    const qualId = ensureQual((qualite || '').toString().trim());

    insertArret.run(
      dDeb.toISOString().slice(0, 10),
      dDeb.toISOString(),
      dFin ? dFin.toISOString() : null,
      dureeMin,
      circuitId, equipId, natureId, qualId,
      affect, dest, descr,
    );
    count++;
  }
  return count;
}

// ============================================================
//                     TONNAGE
// ============================================================
function importTonnage(ws: SheetData, D: any, annee: number, warnings: string[]): number {
  const qualByCode = new Map<string, number>();
  for (const r of D.prepare(`SELECT id, code FROM qualite`).all() as any[]) qualByCode.set(r.code, r.id);
  const ensureQual = (code: string): number | null => {
    if (!code) return null;
    if (qualByCode.has(code)) return qualByCode.get(code)!;
    const r = D.prepare(`INSERT INTO qualite(code) VALUES (?)`).run(code);
    const id = Number(r.lastInsertRowid);
    qualByCode.set(code, id);
    return id;
  };

  const qualPesage: { col: number; code: string }[] = [];
  const qualConn: { col: number; code: string }[] = [];
  for (let c = 3; c <= 11; c++) {
    const v = cellStr(getCell(ws, c, 5));
    if (v) qualPesage.push({ col: c, code: v });
  }
  for (let c = 16; c <= 24; c++) {
    const v = cellStr(getCell(ws, c, 5));
    if (v) qualConn.push({ col: c, code: v });
  }

  const insert = D.prepare(`
    INSERT INTO tonnage(date_journee, qualite_id, type_mesure, tonnage)
    VALUES (?,?,?,?)
    ON CONFLICT(date_journee, qualite_id, type_mesure) DO UPDATE SET tonnage=excluded.tonnage
  `);

  let count = 0;
  for (let m = 1; m <= 12; m++) {
    const r = 5 + m;
    const date = `${annee}-${String(m).padStart(2,'0')}-01`;
    for (const q of qualPesage) {
      const v = cellNum(getCell(ws, q.col, r));
      if (v != null && v > 0) {
        const qid = ensureQual(q.code);
        if (qid) { insert.run(date, qid, 'PESAGE', v); count++; }
      }
    }
    for (const q of qualConn) {
      const v = cellNum(getCell(ws, q.col, r));
      if (v != null && v > 0) {
        const qid = ensureQual(q.code);
        if (qid) { insert.run(date, qid, 'CONNAISSEMENT', v); count++; }
      }
    }
  }
  return count;
}

// ============================================================
//                     TRAINS
// ============================================================
function importTrains(ws: SheetData, D: any, warnings: string[]): number {
  const insert = D.prepare(`
    INSERT INTO train(date_journee, nb_trains, nb_wagons, duree_min,
                      tonnage_silo, tonnage_da, tonnage_db, tonnage_bascule,
                      duree_aff_min, retard_min, cadence, td_global)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  let count = 0;
  for (let r = 4; r <= 15; r++) {
    const dCell = getCell(ws, 1, r);
    const d = parseDate(dCell);
    if (!d) continue;
    insert.run(
      d.toISOString().slice(0, 10),
      cellNum(getCell(ws, 2, r)), cellNum(getCell(ws, 3, r)),
      excelTimeMinutes(getCell(ws, 4, r)),
      cellNum(getCell(ws, 6, r)), cellNum(getCell(ws, 7, r)),
      cellNum(getCell(ws, 8, r)), cellNum(getCell(ws, 9, r)),
      excelTimeMinutes(getCell(ws, 11, r)),
      excelTimeMinutes(getCell(ws, 12, r)),
      cellNum(getCell(ws, 13, r)),
      cellNum(getCell(ws, 14, r)),
    );
    count++;
  }
  return count;
}

// ============================================================
//                     NAVIRE
// ============================================================
function importNavire(ws: SheetData, D: any, warnings: string[]): number {
  const qualByCode = new Map<string, number>();
  for (const r of D.prepare(`SELECT id, code FROM qualite`).all() as any[]) qualByCode.set(r.code, r.id);

  const insert = D.prepare(`
    INSERT INTO navire(numero, nom, poste, qualite_id, num_ec, debut, fin, duree_min,
                       peseuse_a, peseuse_b, peseuse_c, peseuse_d,
                       bascule, connaissement, ecart, observation, date_journee)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  let count = 0;
  for (let r = 5; r <= 200; r++) {
    const nom = cellStr(getCell(ws, 3, r));
    if (!nom) continue;
    const dDeb = parseDate(getCell(ws, 6, r));
    const dFin = parseDate(getCell(ws, 7, r));
    const dureeMin = (dDeb && dFin)
      ? Math.max(0, Math.round((dFin.getTime() - dDeb.getTime()) / 60000))
      : excelTimeMinutes(getCell(ws, 8, r));

    const qualite = cellStr(getCell(ws, 4, r));
    const qid = qualite ? qualByCode.get(qualite) ?? null : null;

    insert.run(
      cellNum(getCell(ws, 1, r)), nom,
      cellNum(getCell(ws, 2, r)), qid,
      cellStr(getCell(ws, 5, r)),
      dDeb ? dDeb.toISOString() : null,
      dFin ? dFin.toISOString() : null,
      dureeMin,
      cellNum(getCell(ws, 9, r)), cellNum(getCell(ws, 10, r)),
      cellNum(getCell(ws, 11, r)), cellNum(getCell(ws, 12, r)),
      cellNum(getCell(ws, 13, r)), cellNum(getCell(ws, 14, r)),
      cellNum(getCell(ws, 15, r)),
      cellStr(getCell(ws, 16, r)),
      dDeb ? dDeb.toISOString().slice(0, 10) : null,
    );
    count++;
  }
  return count;
}
