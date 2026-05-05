'use server';
import { db } from './db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

// ====================== Helpers ======================

function audit(entite: string, entiteId: number, action: 'CREATE' | 'UPDATE' | 'DELETE', utilisateurId: number | null, payload: any = null) {
  db().prepare(
    `INSERT INTO audit_log(entite, entite_id, action, utilisateur_id, payload) VALUES(?,?,?,?,?)`
  ).run(entite, entiteId, action, utilisateurId, payload ? JSON.stringify(payload) : null);
}

function num(v: FormDataEntryValue | null): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}
function str(v: FormDataEntryValue | null): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}
function isoFromLocal(local: string | null): string | null {
  if (!local) return null;
  const d = new Date(local);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
function dateOnly(iso: string | null): string | null {
  if (!iso) return null;
  return iso.slice(0, 10);
}

// ============================================================
// ARRÊTS
// ============================================================
export async function createArret(formData: FormData) {
  const D = db();
  const debut = isoFromLocal(str(formData.get('heure_debut')));
  const fin = isoFromLocal(str(formData.get('heure_fin')));
  const natureId = num(formData.get('nature_id'));
  if (!debut || !natureId) throw new Error('Heure de début et nature obligatoires.');

  const dDebut = new Date(debut);
  const dFin = fin ? new Date(fin) : null;
  const duree_min = dFin ? Math.max(0, Math.round((dFin.getTime() - dDebut.getTime()) / 60000)) : null;
  const statut = dFin ? 'VALIDE' : 'EN_COURS';

  const utilisateurId = num(formData.get('utilisateur_id'));
  const r = D.prepare(`
    INSERT INTO arret(date_arret, heure_debut, heure_fin, duree_min,
                      circuit_id, equipement_id, nature_id, qualite_id,
                      affectation, destination, description,
                      utilisateur_id, poste, statut)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    dateOnly(debut), debut, fin, duree_min,
    num(formData.get('circuit_id')), num(formData.get('equipement_id')),
    natureId, num(formData.get('qualite_id')),
    str(formData.get('affectation')), str(formData.get('destination')),
    str(formData.get('description')),
    utilisateurId, str(formData.get('poste')), statut,
  );
  audit('arret', Number(r.lastInsertRowid), 'CREATE', utilisateurId);
  revalidatePath('/');
  revalidatePath('/arrets');
  redirect('/arrets?ok=create&id=' + r.lastInsertRowid);
}

export async function updateArret(id: number, formData: FormData) {
  const D = db();
  const debut = isoFromLocal(str(formData.get('heure_debut')));
  const fin = isoFromLocal(str(formData.get('heure_fin')));
  const natureId = num(formData.get('nature_id'));
  if (!debut || !natureId) throw new Error('Heure de début et nature obligatoires.');

  const dDebut = new Date(debut);
  const dFin = fin ? new Date(fin) : null;
  const duree_min = dFin ? Math.max(0, Math.round((dFin.getTime() - dDebut.getTime()) / 60000)) : null;
  const statut = dFin ? 'VALIDE' : 'EN_COURS';

  const utilisateurId = num(formData.get('utilisateur_id'));
  D.prepare(`
    UPDATE arret SET
      date_arret=?, heure_debut=?, heure_fin=?, duree_min=?,
      circuit_id=?, equipement_id=?, nature_id=?, qualite_id=?,
      affectation=?, destination=?, description=?,
      utilisateur_id=?, poste=?, statut=?, modifie_le=datetime('now')
    WHERE id=?
  `).run(
    dateOnly(debut), debut, fin, duree_min,
    num(formData.get('circuit_id')), num(formData.get('equipement_id')),
    natureId, num(formData.get('qualite_id')),
    str(formData.get('affectation')), str(formData.get('destination')),
    str(formData.get('description')),
    utilisateurId, str(formData.get('poste')), statut, id,
  );
  audit('arret', id, 'UPDATE', utilisateurId);
  revalidatePath('/');
  revalidatePath('/arrets');
  redirect('/arrets?ok=update&id=' + id);
}

export async function deleteArret(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  db().prepare(`DELETE FROM arret WHERE id=?`).run(id);
  audit('arret', id, 'DELETE', null);
  revalidatePath('/');
  revalidatePath('/arrets');
}

// ============================================================
// TONNAGE
// ============================================================
export async function createTonnage(formData: FormData) {
  const D = db();
  const date_journee = str(formData.get('date_journee'));
  const qualite_id = num(formData.get('qualite_id'));
  const type_mesure = str(formData.get('type_mesure'));
  const tonnage = num(formData.get('tonnage'));
  if (!date_journee || !qualite_id || !type_mesure || tonnage == null) {
    throw new Error('Tous les champs sont obligatoires.');
  }
  const r = D.prepare(`
    INSERT INTO tonnage(date_journee, qualite_id, type_mesure, tonnage) VALUES (?,?,?,?)
    ON CONFLICT(date_journee, qualite_id, type_mesure) DO UPDATE SET tonnage=excluded.tonnage
  `).run(date_journee, qualite_id, type_mesure, tonnage);
  audit('tonnage', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/tonnage');
  redirect('/tonnage?ok=create');
}
export async function updateTonnage(id: number, formData: FormData) {
  db().prepare(`
    UPDATE tonnage SET date_journee=?, qualite_id=?, type_mesure=?, tonnage=? WHERE id=?
  `).run(
    str(formData.get('date_journee')),
    num(formData.get('qualite_id')),
    str(formData.get('type_mesure')),
    num(formData.get('tonnage')),
    id,
  );
  audit('tonnage', id, 'UPDATE', null);
  revalidatePath('/tonnage');
  redirect('/tonnage?ok=update');
}
export async function deleteTonnage(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  db().prepare(`DELETE FROM tonnage WHERE id=?`).run(id);
  audit('tonnage', id, 'DELETE', null);
  revalidatePath('/tonnage');
}

// ============================================================
// NAVIRE
// ============================================================
export async function createNavire(formData: FormData) {
  const D = db();
  const debut = isoFromLocal(str(formData.get('debut')));
  const fin = isoFromLocal(str(formData.get('fin')));
  const duree_min = (debut && fin) ? Math.max(0, Math.round((new Date(fin).getTime() - new Date(debut).getTime()) / 60000)) : null;
  const bascule = num(formData.get('bascule'));
  const connaissement = num(formData.get('connaissement'));
  const ecart = (bascule && connaissement) ? (connaissement - bascule) / bascule : null;

  const r = D.prepare(`
    INSERT INTO navire(numero, nom, poste, qualite_id, num_ec, debut, fin, duree_min,
                       peseuse_a, peseuse_b, peseuse_c, peseuse_d,
                       bascule, connaissement, ecart, observation, date_journee)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    num(formData.get('numero')), str(formData.get('nom')) || 'NAVIRE',
    num(formData.get('poste')), num(formData.get('qualite_id')),
    str(formData.get('num_ec')), debut, fin, duree_min,
    num(formData.get('peseuse_a')), num(formData.get('peseuse_b')),
    num(formData.get('peseuse_c')), num(formData.get('peseuse_d')),
    bascule, connaissement, ecart, str(formData.get('observation')),
    debut ? dateOnly(debut) : null,
  );
  audit('navire', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/navires');
  redirect('/navires?ok=create');
}
export async function updateNavire(id: number, formData: FormData) {
  const debut = isoFromLocal(str(formData.get('debut')));
  const fin = isoFromLocal(str(formData.get('fin')));
  const duree_min = (debut && fin) ? Math.max(0, Math.round((new Date(fin).getTime() - new Date(debut).getTime()) / 60000)) : null;
  const bascule = num(formData.get('bascule'));
  const connaissement = num(formData.get('connaissement'));
  const ecart = (bascule && connaissement) ? (connaissement - bascule) / bascule : null;

  db().prepare(`
    UPDATE navire SET numero=?, nom=?, poste=?, qualite_id=?, num_ec=?,
                      debut=?, fin=?, duree_min=?,
                      peseuse_a=?, peseuse_b=?, peseuse_c=?, peseuse_d=?,
                      bascule=?, connaissement=?, ecart=?, observation=?, date_journee=?
    WHERE id=?
  `).run(
    num(formData.get('numero')), str(formData.get('nom')) || 'NAVIRE',
    num(formData.get('poste')), num(formData.get('qualite_id')),
    str(formData.get('num_ec')), debut, fin, duree_min,
    num(formData.get('peseuse_a')), num(formData.get('peseuse_b')),
    num(formData.get('peseuse_c')), num(formData.get('peseuse_d')),
    bascule, connaissement, ecart, str(formData.get('observation')),
    debut ? dateOnly(debut) : null,
    id,
  );
  audit('navire', id, 'UPDATE', null);
  revalidatePath('/navires');
  redirect('/navires?ok=update');
}
export async function deleteNavire(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  db().prepare(`DELETE FROM navire WHERE id=?`).run(id);
  audit('navire', id, 'DELETE', null);
  revalidatePath('/navires');
}

// ============================================================
// TRAIN
// ============================================================
export async function createTrain(formData: FormData) {
  const r = db().prepare(`
    INSERT INTO train(date_journee, nb_trains, nb_wagons, duree_min,
                      tonnage_da, tonnage_db, tonnage_silo, tonnage_bascule,
                      duree_aff_min, retard_min, cadence, td_global)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    str(formData.get('date_journee')),
    num(formData.get('nb_trains')), num(formData.get('nb_wagons')),
    num(formData.get('duree_min')),
    num(formData.get('tonnage_da')), num(formData.get('tonnage_db')),
    num(formData.get('tonnage_silo')), num(formData.get('tonnage_bascule')),
    num(formData.get('duree_aff_min')), num(formData.get('retard_min')),
    num(formData.get('cadence')), num(formData.get('td_global')),
  );
  audit('train', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/trains');
  redirect('/trains?ok=create');
}
export async function updateTrain(id: number, formData: FormData) {
  db().prepare(`
    UPDATE train SET date_journee=?, nb_trains=?, nb_wagons=?, duree_min=?,
                     tonnage_da=?, tonnage_db=?, tonnage_silo=?, tonnage_bascule=?,
                     duree_aff_min=?, retard_min=?, cadence=?, td_global=?
    WHERE id=?
  `).run(
    str(formData.get('date_journee')),
    num(formData.get('nb_trains')), num(formData.get('nb_wagons')),
    num(formData.get('duree_min')),
    num(formData.get('tonnage_da')), num(formData.get('tonnage_db')),
    num(formData.get('tonnage_silo')), num(formData.get('tonnage_bascule')),
    num(formData.get('duree_aff_min')), num(formData.get('retard_min')),
    num(formData.get('cadence')), num(formData.get('td_global')),
    id,
  );
  audit('train', id, 'UPDATE', null);
  revalidatePath('/trains');
  redirect('/trains?ok=update');
}
export async function deleteTrain(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  db().prepare(`DELETE FROM train WHERE id=?`).run(id);
  audit('train', id, 'DELETE', null);
  revalidatePath('/trains');
}

// ============================================================
// CIRCUIT
// ============================================================
export async function createCircuit(formData: FormData) {
  const r = db().prepare(
    `INSERT INTO circuit(code, famille, description) VALUES (?,?,?)`
  ).run(str(formData.get('code')), str(formData.get('famille')), str(formData.get('description')));
  audit('circuit', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=create&t=circuit');
}
export async function updateCircuit(id: number, formData: FormData) {
  db().prepare(`UPDATE circuit SET code=?, famille=?, description=? WHERE id=?`)
    .run(str(formData.get('code')), str(formData.get('famille')), str(formData.get('description')), id);
  audit('circuit', id, 'UPDATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=update&t=circuit');
}
export async function deleteCircuit(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  try {
    db().prepare(`DELETE FROM circuit WHERE id=?`).run(id);
    audit('circuit', id, 'DELETE', null);
  } catch (e) {
    // FK violation — silent
  }
  revalidatePath('/referentiels');
}

// ============================================================
// ÉQUIPEMENT
// ============================================================
export async function createEquipement(formData: FormData) {
  const r = db().prepare(`INSERT INTO equipement(code, libelle, type, circuit_id) VALUES (?,?,?,?)`)
    .run(str(formData.get('code')), str(formData.get('libelle')), str(formData.get('type')), num(formData.get('circuit_id')));
  audit('equipement', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=create&t=equipement');
}
export async function updateEquipement(id: number, formData: FormData) {
  db().prepare(`UPDATE equipement SET code=?, libelle=?, type=?, circuit_id=? WHERE id=?`)
    .run(str(formData.get('code')), str(formData.get('libelle')), str(formData.get('type')), num(formData.get('circuit_id')), id);
  audit('equipement', id, 'UPDATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=update&t=equipement');
}
export async function deleteEquipement(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  try { db().prepare(`DELETE FROM equipement WHERE id=?`).run(id); audit('equipement', id, 'DELETE', null); } catch {}
  revalidatePath('/referentiels');
}

// ============================================================
// NATURE D'ARRÊT
// ============================================================
export async function createNature(formData: FormData) {
  const r = db().prepare(`INSERT INTO nature_arret(libelle, famille, description, ordre) VALUES (?,?,?,?)`)
    .run(str(formData.get('libelle')), str(formData.get('famille')), str(formData.get('description')), num(formData.get('ordre')) ?? 99);
  audit('nature_arret', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=create&t=nature');
}
export async function updateNature(id: number, formData: FormData) {
  db().prepare(`UPDATE nature_arret SET libelle=?, famille=?, description=?, ordre=? WHERE id=?`)
    .run(str(formData.get('libelle')), str(formData.get('famille')), str(formData.get('description')), num(formData.get('ordre')) ?? 99, id);
  audit('nature_arret', id, 'UPDATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=update&t=nature');
}
export async function deleteNature(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  try { db().prepare(`DELETE FROM nature_arret WHERE id=?`).run(id); audit('nature_arret', id, 'DELETE', null); } catch {}
  revalidatePath('/referentiels');
}

// ============================================================
// QUALITÉ
// ============================================================
export async function createQualite(formData: FormData) {
  const r = db().prepare(`INSERT INTO qualite(code, libelle) VALUES (?,?)`)
    .run(str(formData.get('code')), str(formData.get('libelle')));
  audit('qualite', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=create&t=qualite');
}
export async function updateQualite(id: number, formData: FormData) {
  db().prepare(`UPDATE qualite SET code=?, libelle=? WHERE id=?`)
    .run(str(formData.get('code')), str(formData.get('libelle')), id);
  audit('qualite', id, 'UPDATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=update&t=qualite');
}
export async function deleteQualite(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  try { db().prepare(`DELETE FROM qualite WHERE id=?`).run(id); audit('qualite', id, 'DELETE', null); } catch {}
  revalidatePath('/referentiels');
}

// ============================================================
// UTILISATEUR
// ============================================================
export async function createUtilisateur(formData: FormData) {
  const r = db().prepare(`INSERT INTO utilisateur(matricule, nom, role, poste, service) VALUES (?,?,?,?,?)`)
    .run(
      str(formData.get('matricule')), str(formData.get('nom')) || 'SANS NOM',
      str(formData.get('role')) || 'AGENT',
      str(formData.get('poste')), str(formData.get('service')),
    );
  audit('utilisateur', Number(r.lastInsertRowid), 'CREATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=create&t=user');
}
export async function updateUtilisateur(id: number, formData: FormData) {
  db().prepare(`UPDATE utilisateur SET matricule=?, nom=?, role=?, poste=?, service=? WHERE id=?`)
    .run(
      str(formData.get('matricule')), str(formData.get('nom')) || 'SANS NOM',
      str(formData.get('role')) || 'AGENT',
      str(formData.get('poste')), str(formData.get('service')),
      id,
    );
  audit('utilisateur', id, 'UPDATE', null);
  revalidatePath('/referentiels');
  redirect('/referentiels?ok=update&t=user');
}
export async function deleteUtilisateur(formData: FormData) {
  const id = num(formData.get('id'));
  if (!id) return;
  try { db().prepare(`DELETE FROM utilisateur WHERE id=?`).run(id); audit('utilisateur', id, 'DELETE', null); } catch {}
  revalidatePath('/referentiels');
}
