import ExcelJS from 'exceljs';
import { db } from './db';

/**
 * Génère un classeur xlsx identique au fichier source
 * « Bilan et synthèses des arrêts Année 2024 (1).xlsx ».
 *
 * Mêmes feuilles : Synthèses, Bilan, Tonnage, Trains, Navire, Familles arrêts.
 * Mêmes en-têtes, mêmes plages, mêmes formules SUMIFS.
 * Les données proviennent de la base TRACE-PORT.
 */

const NATURES_ORDRE = [
  'exploitation', 'électrique', 'instrumentation', 'mécanique', 'bande',
  'manque navire', 'attente accostage', 'attente préparation', 'structure navire',
  'Mouvement portique', 'Changement de cale', 'Mouvement même cale',
  'Passage marée', 'intempéries', 'Assiette', 'Balance', 'LTE',
  'Déhalage', 'Déballastage', 'Correction gîte', 'Navire haut',
  'Sondage des ballasts', 'Arrêt par le bord', 'Arrêt par le quai',
  'Forces majeurs', 'stock',
];

const QUALITES_ORDRE = ['K02', 'K09s', 'K10', 'K12', 'K20', 'K62', 'K03', 'K08', 'K01'];
const MOIS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
                 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

// ---- Helpers de mise en forme ----
const COL_OCP = 'FF006837'; // vert OCP foncé
const COL_HEAD_BG = 'FFE8E3D2';
const COL_TOTAL_BG = 'FFF4F1E8';

function thinBorder() {
  return {
    top: { style: 'thin' as const, color: { argb: 'FFA8A18A' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFA8A18A' } },
    left: { style: 'thin' as const, color: { argb: 'FFA8A18A' } },
    right: { style: 'thin' as const, color: { argb: 'FFA8A18A' } },
  };
}

function headerStyle(): Partial<ExcelJS.Style> {
  return {
    font: { name: 'Calibri', size: 10, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_HEAD_BG } },
    border: thinBorder(),
  };
}

function totalRowStyle(): Partial<ExcelJS.Style> {
  return {
    font: { name: 'Calibri', size: 11, bold: true, color: { argb: COL_OCP } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_TOTAL_BG } },
    border: thinBorder(),
  };
}

// minutes → fraction Excel (jour = 1)
function minToExcel(min: number | null | undefined): number | null {
  if (min == null) return null;
  return min / 1440;
}
// dates ISO → Date JS pour Excel
function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

// ============================================================
//                    ENTRY POINT
// ============================================================
export async function exportWorkbook(annee = 2024): Promise<Buffer> {
  const D = db();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TRACE-PORT';
  wb.lastModifiedBy = 'TRACE-PORT';
  wb.created = new Date();
  wb.modified = new Date();

  buildSyntheses(wb);
  buildBilan(wb, D, annee);
  buildTonnage(wb, D, annee);
  buildTrains(wb, D, annee);
  buildNavire(wb, D, annee);
  buildFamillesArrets(wb);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ============================================================
//                    SHEET 1 — Synthèses
// ============================================================
function buildSyntheses(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet('Synthèses');

  // ---- Cartouche en-tête (ligne 1) ----
  ws.mergeCells('B1:D2');
  ws.getCell('B1').value = 'OCP Port de Casablanca';
  ws.mergeCells('E1:F2');
  ws.getCell('E1').value = 'MANUTENTION';
  ws.mergeCells('G1:H2');
  ws.getCell('G1').value = 'F-QE-721-01-02';
  ws.mergeCells('I1:J2');
  ws.getCell('I1').value = 'V X du XX-XX-XX';
  ws.mergeCells('K1:L2');
  ws.getCell('K1').value = 'P : 1/2';
  for (const a of ['B1', 'E1', 'G1', 'I1', 'K1']) {
    Object.assign(ws.getCell(a), {
      style: { ...headerStyle(), font: { bold: true, name: 'Calibri', size: 10 } } as ExcelJS.Style,
    });
  }

  ws.mergeCells('A4:G5');
  ws.getCell('A4').value = "Titre : Rapport journalier d'activité";
  ws.getCell('A4').font = { name: 'Calibri', size: 14, bold: true, color: { argb: COL_OCP } };
  ws.getCell('A4').alignment = { horizontal: 'left', vertical: 'middle' };

  ws.getCell('G7').value = 'Mois';
  ws.getCell('G7').font = { name: 'Calibri', size: 11, bold: true };

  // ---- Section A: Chargement des navires ----
  ws.mergeCells('A9:J9');
  ws.getCell('A9').value = 'Chargement des navires';
  ws.getCell('A9').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A9').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_OCP } };
  ws.getCell('A9').alignment = { horizontal: 'center', vertical: 'middle' };

  // En-têtes ligne 10
  const synthHeaders = ['S/E', 'total ', '%', ...NATURES_ORDRE];
  synthHeaders.forEach((h, i) => {
    const cell = ws.getCell(10, i + 1);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(10).height = 36;

  // Lignes 11-14 : CA30, CB30, CC30, CD30 — formules SUMIFS
  const chargCircuits = ['CA30', 'CB30', 'CC30', 'CD30'];
  chargCircuits.forEach((circ, idx) => {
    const r = 11 + idx;
    ws.getCell(r, 1).value = circ;
    ws.getCell(r, 1).font = { bold: true, name: 'Calibri' };
    ws.getCell(r, 2).value = { formula: `(SUM(D${r}:AC${r}))*1` };
    ws.getCell(r, 3).value = { formula: `B${r}/$B$15` };
    ws.getCell(r, 3).numFmt = '0.0%';
    NATURES_ORDRE.forEach((_, j) => {
      const colLetter = excelCol(4 + j);
      ws.getCell(r, 4 + j).value = {
        formula: `SUMIFS(Bilan!$F$11:$F$98863,Bilan!$A$11:$A$98863,Synthèses!$A${r},Bilan!$C$11:$C$98863,Synthèses!${colLetter}$10)`,
      };
      ws.getCell(r, 4 + j).numFmt = '[h]:mm:ss';
    });
    ws.getCell(r, 2).numFmt = '[h]:mm:ss';
  });

  // Ligne 15 — Total chargement
  ws.getCell(15, 1).value = 'Total chargement';
  ws.getCell(15, 1).font = { bold: true, name: 'Calibri' };
  ws.getCell(15, 2).value = { formula: '(SUM(B11:B14))*1' };
  ws.getCell(15, 3).value = { formula: 'B15/$B$15' };
  ws.getCell(15, 3).numFmt = '0.0%';
  for (let j = 0; j < NATURES_ORDRE.length; j++) {
    const col = excelCol(4 + j);
    ws.getCell(15, 4 + j).value = { formula: `SUM(${col}11:${col}14)` };
    ws.getCell(15, 4 + j).numFmt = '[h]:mm:ss';
  }
  ws.getRow(15).eachCell((c) => Object.assign(c, { style: { ...totalRowStyle(), numFmt: c.numFmt } as ExcelJS.Style }));
  ws.getCell(15, 2).numFmt = '[h]:mm:ss';

  // Ligne 17 — % par nature
  ws.getCell(17, 3).value = '%';
  ws.getCell(17, 3).font = { bold: true };
  for (let j = 0; j < NATURES_ORDRE.length; j++) {
    const col = excelCol(4 + j);
    ws.getCell(17, 4 + j).value = { formula: `${col}15/$B$15` };
    ws.getCell(17, 4 + j).numFmt = '0.0%';
  }

  // KPI de chargement (ligne 19-20)
  const kpiHeaders = [
    'Tonnage Chargé 24 H', 'Tonnage Bascule', 'Connaissement', 'Nombre de navire',
    'débit/h', 'Cadence', 'Heure de marche', 'TRS exploitation',
    'TRS maintenance', 'TRS Global', 'TRG exploitation', 'TRG maintenance',
    'TRG Global', 'Durée équivalence Moyenne',
  ];
  kpiHeaders.forEach((h, i) => {
    const cell = ws.getCell(19, 4 + i);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(19).height = 36;
  ws.getCell(20, 4).value = { formula: 'Tonnage!M19' };
  ws.getCell(20, 5).value = { formula: 'Tonnage!M19' };
  ws.getCell(20, 6).value = { formula: 'Tonnage!Z19' };
  ws.getCell(20, 7).value = { formula: 'Navire!C152' };

  // ---- Section B: Déchargement des trains ----
  ws.mergeCells('A23:J23');
  ws.getCell('A23').value = 'Déchargement des trains';
  ws.getCell('A23').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A23').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_OCP } };
  ws.getCell('A23').alignment = { horizontal: 'center', vertical: 'middle' };

  synthHeaders.forEach((h, i) => {
    if (i === 1) h = 'total \ndes arrêts';
    const cell = ws.getCell(24, i + 1);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(24).height = 36;

  ['DA10', 'DB10'].forEach((circ, idx) => {
    const r = 25 + idx;
    ws.getCell(r, 1).value = circ;
    ws.getCell(r, 1).font = { bold: true, name: 'Calibri' };
    ws.getCell(r, 2).value = { formula: `SUM(D${r}:AC${r})` };
    ws.getCell(r, 3).value = { formula: `B${r}/$B$27` };
    ws.getCell(r, 3).numFmt = '0.0%';
    NATURES_ORDRE.forEach((_, j) => {
      const colLetter = excelCol(4 + j);
      ws.getCell(r, 4 + j).value = {
        formula: `SUMIFS(Bilan!$F$11:$F$98863,Bilan!$A$11:$A$98863,Synthèses!$A${r},Bilan!$C$11:$C$98863,Synthèses!${colLetter}$10)`,
      };
      ws.getCell(r, 4 + j).numFmt = '[h]:mm:ss';
    });
    ws.getCell(r, 2).numFmt = '[h]:mm:ss';
  });

  // Ligne 27 Total déchargement
  ws.getCell(27, 1).value = 'Total déchargement';
  ws.getCell(27, 1).font = { bold: true, name: 'Calibri' };
  ws.getCell(27, 2).value = { formula: 'SUM(B25:B26)' };
  ws.getCell(27, 3).value = { formula: 'B27/$B$27' };
  ws.getCell(27, 3).numFmt = '0.0%';
  for (let j = 0; j < NATURES_ORDRE.length; j++) {
    const col = excelCol(4 + j);
    ws.getCell(27, 4 + j).value = { formula: `SUM(${col}25:${col}26)` };
    ws.getCell(27, 4 + j).numFmt = '[h]:mm:ss';
  }
  ws.getRow(27).eachCell((c) => Object.assign(c, { style: { ...totalRowStyle(), numFmt: c.numFmt } as ExcelJS.Style }));
  ws.getCell(27, 2).numFmt = '[h]:mm:ss';

  // KPI déchargement (ligne 31-32)
  const kpiTrains = [
    'Tonnage DA', 'Tonnage DB', 'Tonnage déchargé', 'Nombre Global des trains',
    'Nbr.trains Semi-humide', 'Nbr.des wagons', 'Cadence Global', 'Cadence Sec',
    'Cadence Semi-humide', 'TRS déchrgt',
  ];
  kpiTrains.forEach((h, i) => {
    const cell = ws.getCell(31, 4 + i);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(31).height = 36;
  ws.getCell(32, 4).value = { formula: 'Trains!G18' };
  ws.getCell(32, 5).value = { formula: 'Trains!H18' };
  ws.getCell(32, 6).value = { formula: 'Trains!I18' };
  ws.getCell(32, 7).value = { formula: 'Trains!B18' };
  ws.getCell(32, 9).value = { formula: 'Trains!C18' };
  ws.getCell(32, 10).value = { formula: 'Trains!M18' };
  ws.getCell(32, 13).value = { formula: 'Trains!N18' };

  // ---- Section C: Total chargement + déchargement ----
  ws.mergeCells('A35:J35');
  ws.getCell('A35').value = 'Total chargement + déchargement';
  ws.getCell('A35').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A35').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_OCP } };
  ws.getCell('A35').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.getCell(36, 2).value = 'total \ndes arrêts';
  NATURES_ORDRE.forEach((n, i) => {
    const cell = ws.getCell(36, 4 + i);
    cell.value = n;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(36).height = 36;
  ws.getCell(37, 1).value = 'Total déchargement';
  ws.getCell(37, 1).font = { bold: true };
  ws.getCell(37, 2).value = { formula: 'B15+B27' };
  ws.getCell(37, 2).numFmt = '[h]:mm:ss';
  for (let j = 0; j < NATURES_ORDRE.length; j++) {
    const col = excelCol(4 + j);
    ws.getCell(37, 4 + j).value = { formula: `${col}15+${col}27` };
    ws.getCell(37, 4 + j).numFmt = '[h]:mm:ss';
  }

  // Largeurs de colonnes
  ws.getColumn(1).width = 16;
  ws.getColumn(2).width = 11;
  ws.getColumn(3).width = 8;
  for (let i = 4; i <= 30; i++) ws.getColumn(i).width = 12;
}

// ============================================================
//                       SHEET 2 — Bilan
// ============================================================
function buildBilan(wb: ExcelJS.Workbook, D: any, annee: number) {
  const ws = wb.addWorksheet('Bilan');

  // En-tête cartouche (rows 1-9)
  ws.getCell('AC1').value = 'Objectif';
  ws.getCell('AD1').value = 'Max';
  ws.getCell('N2').value = 'Tonnage de la journée du mois';
  ws.getCell('R2').value = MOIS_FR[0];
  ws.getCell('X2').value = ' de 00h00 à 24h00';
  ws.getCell('AB2').value = 'Cadence';
  ws.getCell('T3').value = 'Tonnage 24 MAX';
  ws.getCell('AB3').value = 'Débit';

  ws.getCell('B4').value = 'OCP Port de Casablanca';
  ws.getCell('D4').value = 'MANUTENTION';
  ws.getCell('F4').value = 'F-QE-721-01-02';
  ws.getCell('H4').value = 'V X du XX-XX-XX';
  ws.getCell('I4').value = 'P : 2/2';
  for (const a of ['B4', 'D4', 'F4', 'H4', 'I4']) {
    Object.assign(ws.getCell(a), {
      style: { ...headerStyle(), alignment: { horizontal: 'center', vertical: 'middle' } } as ExcelJS.Style,
    });
  }

  // Headers ligne 5 : tonnage par qualité + cadence
  const headers5 = [
    'Journée', 'K02', 'K09s', 'K10', 'K12', 'K20', 'K62', 'K03', 'K08', 'K01',
    null, 'Tonnage', 'Cadence', 'H. début Aff. Port', 'H. fin Aff. Port',
    'Duée chargt', 'Nbre portique', 'Duée AFFEC', 'durée arrêts', 'Débit Horaire',
  ];
  headers5.forEach((h, i) => {
    if (h !== null) {
      const cell = ws.getCell(5, 14 + i); // start at column N (14)
      cell.value = h;
      Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
    }
  });
  ws.getRow(5).height = 36;

  // Headers ligne 10 — table arrêts
  const headers10 = ['s/e clet', 'S/E', 'nature', 'début', 'fin', 'durée',
                     'description', 'affectation', 'qualité', 'Destination'];
  headers10.forEach((h, i) => {
    const cell = ws.getCell(10, i + 1);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(10).height = 30;

  // Référentiel natures dans la colonne C — rows 11 à 11+N-1
  const natures = D.prepare(`SELECT libelle FROM nature_arret ORDER BY ordre, libelle`).all() as { libelle: string }[];
  natures.forEach((n, i) => {
    ws.getCell(11 + i, 3).value = n.libelle;
  });

  // Données arrêts à partir d'une ligne après la zone référentiel (43)
  const arrets = D.prepare(`
    SELECT a.id, c.code AS s_e_clet, e.code AS s_e, n.libelle AS nature,
           a.heure_debut, a.heure_fin, a.duree_min,
           a.description, a.affectation, q.code AS qualite, a.destination
    FROM arret a
    INNER JOIN nature_arret n ON n.id = a.nature_id
    LEFT JOIN circuit c ON c.id = a.circuit_id
    LEFT JOIN equipement e ON e.id = a.equipement_id
    LEFT JOIN qualite q ON q.id = a.qualite_id
    WHERE substr(a.date_arret, 1, 4) = ?
      AND a.statut <> 'ANNULE'
    ORDER BY a.heure_debut
  `).all(String(annee)) as any[];

  let r = 43;
  for (const a of arrets) {
    ws.getCell(r, 1).value = a.s_e_clet ?? a.s_e ?? null;
    ws.getCell(r, 2).value = a.s_e ?? a.s_e_clet ?? null;
    ws.getCell(r, 3).value = a.nature;
    const dDeb = toDate(a.heure_debut);
    const dFin = toDate(a.heure_fin);
    ws.getCell(r, 4).value = dDeb;
    ws.getCell(r, 4).numFmt = 'dd/mm/yyyy hh:mm';
    ws.getCell(r, 5).value = dFin;
    ws.getCell(r, 5).numFmt = 'dd/mm/yyyy hh:mm';
    if (a.duree_min != null) {
      ws.getCell(r, 6).value = minToExcel(a.duree_min);
      ws.getCell(r, 6).numFmt = '[h]:mm:ss';
    }
    ws.getCell(r, 7).value = a.description;
    ws.getCell(r, 8).value = a.affectation;
    ws.getCell(r, 9).value = a.qualite;
    ws.getCell(r, 10).value = a.destination;
    r++;
  }

  ws.getColumn(1).width = 12;
  ws.getColumn(2).width = 12;
  ws.getColumn(3).width = 22;
  ws.getColumn(4).width = 17;
  ws.getColumn(5).width = 17;
  ws.getColumn(6).width = 11;
  ws.getColumn(7).width = 32;
  ws.getColumn(8).width = 22;
  ws.getColumn(9).width = 9;
  ws.getColumn(10).width = 14;
  for (let i = 14; i <= 33; i++) ws.getColumn(i).width = 11;
}

// ============================================================
//                       SHEET 3 — Tonnage
// ============================================================
function buildTonnage(wb: ExcelJS.Workbook, D: any, annee: number) {
  const ws = wb.addWorksheet('Tonnage');

  // Headers ligne 5 — pesage (cols C-K) + total M, puis connaissement (cols P-X) + total Z
  QUALITES_ORDRE.forEach((q, i) => {
    const cellPes = ws.getCell(5, 3 + i);
    cellPes.value = q;
    Object.assign(cellPes, { style: headerStyle() as ExcelJS.Style });
    const cellConn = ws.getCell(5, 16 + i);
    cellConn.value = q;
    Object.assign(cellConn, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getCell(5, 13).value = 'TOTAL';
  Object.assign(ws.getCell(5, 13), { style: headerStyle() as ExcelJS.Style });
  ws.getCell(5, 26).value = 'TOTAL';
  Object.assign(ws.getCell(5, 26), { style: headerStyle() as ExcelJS.Style });

  // Données par mois rows 6-17
  for (let m = 1; m <= 12; m++) {
    const r = 5 + m;
    ws.getCell(r, 2).value = MOIS_FR[m - 1];
    ws.getCell(r, 2).font = { bold: true };
    ws.getCell(r, 15).value = MOIS_FR[m - 1];
    ws.getCell(r, 15).font = { bold: true };

    QUALITES_ORDRE.forEach((q, i) => {
      // Pesage
      const pes = D.prepare(`
        SELECT COALESCE(SUM(t.tonnage),0) AS s
        FROM tonnage t INNER JOIN qualite q ON q.id = t.qualite_id
        WHERE q.code = ? AND substr(t.date_journee,1,7) = ?
          AND t.type_mesure = 'PESAGE'
      `).get(q, `${annee}-${String(m).padStart(2,'0')}`) as any;
      ws.getCell(r, 3 + i).value = pes.s || 0;
      ws.getCell(r, 3 + i).numFmt = '#,##0';

      // Connaissement
      const conn = D.prepare(`
        SELECT COALESCE(SUM(t.tonnage),0) AS s
        FROM tonnage t INNER JOIN qualite q ON q.id = t.qualite_id
        WHERE q.code = ? AND substr(t.date_journee,1,7) = ?
          AND t.type_mesure = 'CONNAISSEMENT'
      `).get(q, `${annee}-${String(m).padStart(2,'0')}`) as any;
      ws.getCell(r, 16 + i).value = conn.s || 0;
      ws.getCell(r, 16 + i).numFmt = '#,##0';
    });

    // Totaux
    ws.getCell(r, 13).value = { formula: `SUM(C${r}:L${r})` };
    ws.getCell(r, 13).numFmt = '#,##0';
    ws.getCell(r, 13).font = { bold: true };
    ws.getCell(r, 26).value = { formula: `SUM(P${r}:Y${r})` };
    ws.getCell(r, 26).numFmt = '#,##0';
    ws.getCell(r, 26).font = { bold: true };
  }

  // Ligne 19 — Cumul
  ws.getCell(19, 2).value = 'Commul ';
  ws.getCell(19, 2).font = { bold: true };
  ws.getCell(19, 15).value = 'Commul ';
  ws.getCell(19, 15).font = { bold: true };
  for (let c = 3; c <= 13; c++) {
    const col = excelCol(c);
    ws.getCell(19, c).value = { formula: `SUM(${col}6:${col}18)` };
    ws.getCell(19, c).numFmt = '#,##0';
  }
  for (let c = 16; c <= 26; c++) {
    const col = excelCol(c);
    ws.getCell(19, c).value = { formula: `SUM(${col}6:${col}18)` };
    ws.getCell(19, c).numFmt = '#,##0';
  }
  ws.getRow(19).eachCell((cell) => {
    cell.font = { bold: true, name: 'Calibri' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COL_TOTAL_BG } };
  });

  ws.getColumn(2).width = 14;
  for (let i = 3; i <= 13; i++) ws.getColumn(i).width = 11;
  ws.getColumn(15).width = 14;
  for (let i = 16; i <= 26; i++) ws.getColumn(i).width = 11;
}

// ============================================================
//                       SHEET 4 — Trains
// ============================================================
function buildTrains(wb: ExcelJS.Workbook, D: any, annee: number) {
  const ws = wb.addWorksheet('Trains');

  // Lignes 2-3 : en-tête à 2 niveaux
  const headers = [
    ['Date', null, null, null, null, null, null, null, null, null, null, null, null, null],
    ['Date', 'Nbre\n de train', 'Nbre\n de wagons', 'Durée ', 'Moyenne',
     null, 'Tonnage (tonne)', null, null, null,
     'Durée affectation', 'Retard', 'Cadence (t/h)', 'TD MAINT + EXPLOIT'],
  ];
  // Row 2
  ws.getCell(2, 1).value = 'Date'; ws.mergeCells('A2:A3');
  ws.getCell(2, 2).value = 'Nbre\n de train'; ws.mergeCells('B2:B3');
  ws.getCell(2, 3).value = 'Nbre\n de wagons'; ws.mergeCells('C2:C3');
  ws.getCell(2, 4).value = 'Durée '; ws.mergeCells('D2:D3');
  ws.getCell(2, 5).value = 'Moyenne'; ws.mergeCells('E2:E3');
  ws.getCell(2, 7).value = 'Tonnage (tonne)'; ws.mergeCells('G2:I2');
  ws.getCell(2, 11).value = 'Durée affectation'; ws.mergeCells('K2:K3');
  ws.getCell(2, 12).value = 'Retard'; ws.mergeCells('L2:L3');
  ws.getCell(2, 13).value = 'Cadence (t/h)'; ws.mergeCells('M2:M3');
  ws.getCell(2, 14).value = 'TD MAINT + EXPLOIT'; ws.mergeCells('N2:N3');
  ws.getCell(3, 6).value = 'silos';
  ws.getCell(3, 7).value = 'DA';
  ws.getCell(3, 8).value = 'DB';
  ws.getCell(3, 9).value = 'T.Bascule';
  ws.getCell(3, 10).value = 'T.EXP';
  for (const a of ['A2','B2','C2','D2','E2','G2','K2','L2','M2','N2','F3','G3','H3','I3','J3']) {
    Object.assign(ws.getCell(a), { style: headerStyle() as ExcelJS.Style });
  }
  ws.getRow(2).height = 28;
  ws.getRow(3).height = 22;

  // Données
  const trains = D.prepare(`SELECT * FROM train WHERE substr(date_journee,1,4)=? ORDER BY date_journee`).all(String(annee)) as any[];
  trains.forEach((t, idx) => {
    const r = 4 + idx;
    ws.getCell(r, 1).value = new Date(t.date_journee);
    ws.getCell(r, 1).numFmt = 'mmmm yyyy';
    ws.getCell(r, 2).value = t.nb_trains;
    ws.getCell(r, 3).value = t.nb_wagons;
    if (t.duree_min != null) {
      ws.getCell(r, 4).value = minToExcel(t.duree_min);
      ws.getCell(r, 4).numFmt = '[h]:mm:ss';
    }
    ws.getCell(r, 6).value = t.tonnage_silo;
    ws.getCell(r, 7).value = t.tonnage_da;
    ws.getCell(r, 8).value = t.tonnage_db;
    ws.getCell(r, 9).value = t.tonnage_bascule;
    if (t.duree_aff_min != null) {
      ws.getCell(r, 11).value = minToExcel(t.duree_aff_min);
      ws.getCell(r, 11).numFmt = '[h]:mm:ss';
    }
    if (t.retard_min != null) {
      ws.getCell(r, 12).value = minToExcel(t.retard_min);
      ws.getCell(r, 12).numFmt = '[h]:mm:ss';
    }
    ws.getCell(r, 13).value = t.cadence;
    ws.getCell(r, 13).numFmt = '#,##0.00';
    ws.getCell(r, 14).value = t.td_global;
    ws.getCell(r, 14).numFmt = '0.00%';
  });

  // Repeat headers + total ligne 18
  ws.getCell(16, 2).value = 'Nbre\n de train'; ws.mergeCells('B16:B17');
  ws.getCell(16, 3).value = 'Nbre\n de wagons'; ws.mergeCells('C16:C17');
  ws.getCell(16, 4).value = 'Durée '; ws.mergeCells('D16:D17');
  ws.getCell(16, 5).value = 'Moyenne'; ws.mergeCells('E16:E17');
  ws.getCell(16, 7).value = 'Tonnage (tonne)'; ws.mergeCells('G16:J16');
  ws.getCell(16, 11).value = 'Durée affectation'; ws.mergeCells('K16:K17');
  ws.getCell(16, 12).value = 'Retard'; ws.mergeCells('L16:L17');
  ws.getCell(16, 13).value = 'Cadence (t/h)'; ws.mergeCells('M16:M17');
  ws.getCell(16, 14).value = 'TD MAINT + EXPLOIT'; ws.mergeCells('N16:N17');
  ws.getCell(17, 6).value = 'silos';
  ws.getCell(17, 7).value = 'DA';
  ws.getCell(17, 8).value = 'DB';
  ws.getCell(17, 9).value = 'T.Bascule';
  ws.getCell(17, 10).value = 'T.EXP';

  ws.getCell(18, 1).value = 'Total';
  ws.getCell(18, 1).font = { bold: true };
  ws.getCell(18, 2).value = { formula: 'SUM(B4:B15)' };
  ws.getCell(18, 3).value = { formula: 'SUM(C4:C15)' };
  ws.getCell(18, 4).value = { formula: 'SUM(D4:D15)' };
  ws.getCell(18, 4).numFmt = '[h]:mm:ss';
  ws.getCell(18, 6).value = { formula: 'SUM(F4:F15)' };
  ws.getCell(18, 7).value = { formula: 'SUM(G4:G15)' };
  ws.getCell(18, 8).value = { formula: 'SUM(H4:H15)' };
  ws.getCell(18, 9).value = { formula: 'SUM(I4:I15)' };
  ws.getCell(18, 10).value = { formula: 'SUM(J4:J15)' };
  ws.getCell(18, 11).value = { formula: 'SUM(K4:K15)' };
  ws.getCell(18, 11).numFmt = '[h]:mm:ss';
  ws.getCell(18, 12).value = { formula: 'SUM(L4:L15)' };
  ws.getCell(18, 12).numFmt = '[h]:mm:ss';
  ws.getCell(18, 13).value = { formula: 'AVERAGE(M4:M15)' };
  ws.getCell(18, 13).numFmt = '#,##0.00';
  ws.getCell(18, 14).value = { formula: 'AVERAGE(N4:N15)' };
  ws.getCell(18, 14).numFmt = '0.00%';
  ws.getRow(18).eachCell((c) => Object.assign(c, { style: { ...totalRowStyle(), numFmt: c.numFmt } as ExcelJS.Style }));

  ws.getColumn(1).width = 14;
  for (let i = 2; i <= 14; i++) ws.getColumn(i).width = 13;
}

// ============================================================
//                       SHEET 5 — Navire
// ============================================================
function buildNavire(wb: ExcelJS.Workbook, D: any, annee: number) {
  const ws = wb.addWorksheet('Navire');

  ws.mergeCells('A2:F2');
  ws.getCell('A2').value = `suivi de pesage statique  du mois de `;
  ws.getCell('A2').font = { bold: true, size: 11 };
  ws.mergeCells('G2:M2');
  ws.mergeCells('N2:P2');
  ws.getCell('N2').value = 'Connaissement et bascule';
  ws.getCell('N2').font = { bold: true, size: 11 };

  // Headers ligne 4
  const headers = ['N°','Poste','Navire','Qualité','N° EC','Début de chargt','Fin de chargt',
                   'durée de chargt','Peseuse A','Peseuse B','Peseuse C','Peseuse D',
                   'Bascule               ','Connaissement','écart   ','OBS '];
  headers.forEach((h, i) => {
    const cell = ws.getCell(4, i + 1);
    cell.value = h;
    Object.assign(cell, { style: headerStyle() as ExcelJS.Style });
  });
  ws.getRow(4).height = 32;

  // Données
  const navires = D.prepare(`
    SELECT n.numero, n.poste, n.nom, q.code AS qualite, n.num_ec,
           n.debut, n.fin, n.duree_min,
           n.peseuse_a, n.peseuse_b, n.peseuse_c, n.peseuse_d,
           n.bascule, n.connaissement, n.ecart, n.observation
    FROM navire n LEFT JOIN qualite q ON q.id = n.qualite_id
    WHERE substr(n.date_journee,1,4)=?
    ORDER BY n.debut, n.numero
  `).all(String(annee)) as any[];

  navires.forEach((n, idx) => {
    const r = 5 + idx;
    ws.getCell(r, 1).value = n.numero ?? idx + 1;
    ws.getCell(r, 2).value = n.poste;
    ws.getCell(r, 3).value = n.nom;
    ws.getCell(r, 4).value = n.qualite;
    ws.getCell(r, 5).value = n.num_ec ? Number(n.num_ec) || n.num_ec : null;
    if (n.debut) {
      ws.getCell(r, 6).value = new Date(n.debut);
      ws.getCell(r, 6).numFmt = 'dd/mm/yyyy hh:mm';
    }
    if (n.fin) {
      ws.getCell(r, 7).value = new Date(n.fin);
      ws.getCell(r, 7).numFmt = 'dd/mm/yyyy hh:mm';
    }
    if (n.duree_min != null) {
      ws.getCell(r, 8).value = minToExcel(n.duree_min);
      ws.getCell(r, 8).numFmt = '[h]:mm:ss';
    }
    ws.getCell(r, 9).value = n.peseuse_a;
    ws.getCell(r, 10).value = n.peseuse_b;
    ws.getCell(r, 11).value = n.peseuse_c;
    ws.getCell(r, 12).value = n.peseuse_d;
    ws.getCell(r, 13).value = n.bascule;
    ws.getCell(r, 14).value = n.connaissement;
    ws.getCell(r, 15).value = n.ecart;
    ws.getCell(r, 15).numFmt = '0.00%';
    ws.getCell(r, 16).value = n.observation;
    for (let c = 9; c <= 14; c++) ws.getCell(r, c).numFmt = '#,##0';
  });

  // Total + comptage ligne 152
  ws.getCell(151, 3).value = 'Nombre Navire';
  ws.getCell(151, 3).font = { bold: true };
  ws.getCell(152, 3).value = { formula: 'COUNTA(C5:C148)' };
  ws.getCell(152, 13).value = 'Bascule               ';
  ws.getCell(152, 14).value = 'Connaissement';
  ws.getCell(152, 15).value = 'écart   ';
  Object.assign(ws.getCell(152, 13), { style: headerStyle() as ExcelJS.Style });
  Object.assign(ws.getCell(152, 14), { style: headerStyle() as ExcelJS.Style });
  Object.assign(ws.getCell(152, 15), { style: headerStyle() as ExcelJS.Style });

  // SUMIFS par qualité (rows 153+)
  QUALITES_ORDRE.forEach((q, i) => {
    const r = 153 + i;
    ws.getCell(r, 12).value = q;
    ws.getCell(r, 12).font = { bold: true };
    ws.getCell(r, 13).value = { formula: `SUMIFS($M$5:$M$148,$D$5:$D$148,"="&$L${r})` };
    ws.getCell(r, 13).numFmt = '#,##0';
    ws.getCell(r, 14).value = { formula: `SUMIFS($N$5:$N$148,$D$5:$D$148,"="&$L${r})` };
    ws.getCell(r, 14).numFmt = '#,##0';
    ws.getCell(r, 15).value = { formula: `IF(OR(N${r}="",N${r}=0)=TRUE,"",(N${r}-M${r})/N${r})` };
    ws.getCell(r, 15).numFmt = '0.00%';
  });

  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 7;
  ws.getColumn(3).width = 22;
  ws.getColumn(4).width = 9;
  ws.getColumn(5).width = 9;
  ws.getColumn(6).width = 17;
  ws.getColumn(7).width = 17;
  ws.getColumn(8).width = 13;
  for (let i = 9; i <= 14; i++) ws.getColumn(i).width = 11;
  ws.getColumn(15).width = 9;
  ws.getColumn(16).width = 16;
}

// ============================================================
//                  SHEET 6 — Familles arrêts
// ============================================================
function buildFamillesArrets(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet('Familles arrêts');

  ws.getCell('D4').value = 'Exemples';
  ws.getCell('D4').font = { bold: true };
  Object.assign(ws.getCell('D4'), { style: headerStyle() as ExcelJS.Style });

  const familles: [string, string | null][] = [
    ['exploitation', 'Débit faible, surcharge…...'],
    ['électrique', null],
    ['instrumentation', "arrêts service électronique : Défaut .. Arrêt d'urgence défectueux etc"],
    ['mécanique', null],
    ['bande', null],
    ['manque navire', null],
    ['attente accostage', null],
    ['attente préparation', null],
    ['structure navire', null],
    ['Mouvement portique', null],
    ['Changement de cale', null],
    ['Mouvement même cale', null],
    ['Passage marée', null],
    ['intempéries', null],
    ['Assiette', "Correction d'assiète, avantge cale"],
    ['Balance', 'Attente balance'],
    ['LTE', null],
    ['Déhalage', null],
    ['Déballastage', null],
    ['Correction gîte', null],
    ['Navire haut', "Tirant d'air"],
    ['Sondage des ballasts', null],
    ['Arrêt par le bord', 'Petit navires, mat de charge ….'],
    ['Arrêt par le quai', 'Attente ouverture des cales, navires sous saisie conservatoire, chargement deux qualités…'],
    ['Forces majeurs', null],
    ['stock', 'Clandestins, visites, passage navires…'],
    ['arrêts planifiés', 'Vidange cellule, reconstitution du stocks, casque bouché'],
    ['manque produit', null],
    ['Alimentation du train', null],
    ['Dégagement stériles', null],
    ['Permutation circuit', null],
    ['autres externes', null],
    ['autres externes', "toutes arrêts n'appartient pas aux familles déjà cités"],
  ];
  familles.forEach((f, i) => {
    const r = 5 + i;
    ws.getCell(r, 3).value = f[0];
    if (f[1]) ws.getCell(r, 4).value = f[1];
  });

  ws.getColumn(3).width = 22;
  ws.getColumn(4).width = 60;
}

// ---- helpers ----
function excelCol(n: number): string {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
