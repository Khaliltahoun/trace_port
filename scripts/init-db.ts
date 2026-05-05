import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

const DB_DIR = path.join(process.cwd(), 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(path.join(DB_DIR, 'trace-port.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS utilisateur (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matricule TEXT UNIQUE NOT NULL,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('AGENT','AIDE_OPERATEUR','CHEF_EQUIPE','CHEF_SERVICE','METHODE','DIRECTION','ADMIN')),
  poste TEXT CHECK(poste IN ('MATIN','APRES_MIDI','NUIT','JOURNEE')),
  service TEXT,
  actif INTEGER NOT NULL DEFAULT 1,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS circuit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  famille TEXT NOT NULL CHECK(famille IN ('CHARGEMENT','DECHARGEMENT','STOCKAGE','REPRISE','PESAGE','AUTRE')),
  description TEXT
);

CREATE TABLE IF NOT EXISTS equipement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  libelle TEXT,
  type TEXT,
  circuit_id INTEGER REFERENCES circuit(id),
  actif INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS nature_arret (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  libelle TEXT UNIQUE NOT NULL,
  famille TEXT NOT NULL CHECK(famille IN ('EXPLOITATION','MAINTENANCE','EXTERNE','NAVIRE','PLANIFIE')),
  description TEXT,
  ordre INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS qualite (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  libelle TEXT
);

CREATE TABLE IF NOT EXISTS arret (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_arret TEXT NOT NULL,                       -- YYYY-MM-DD
  heure_debut TEXT NOT NULL,                      -- ISO timestamp
  heure_fin TEXT,                                 -- ISO timestamp (NULL si en cours)
  duree_min INTEGER,                              -- calculée
  circuit_id INTEGER REFERENCES circuit(id),
  equipement_id INTEGER REFERENCES equipement(id),
  nature_id INTEGER NOT NULL REFERENCES nature_arret(id),
  qualite_id INTEGER REFERENCES qualite(id),
  affectation TEXT,                               -- nom du navire / contexte
  destination TEXT,
  description TEXT,
  utilisateur_id INTEGER REFERENCES utilisateur(id),
  poste TEXT,
  statut TEXT NOT NULL DEFAULT 'VALIDE' CHECK(statut IN ('EN_COURS','VALIDE','CORRIGE','ANNULE')),
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  modifie_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_arret_date ON arret(date_arret);
CREATE INDEX IF NOT EXISTS idx_arret_circuit ON arret(circuit_id);
CREATE INDEX IF NOT EXISTS idx_arret_nature ON arret(nature_id);

CREATE TABLE IF NOT EXISTS tonnage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_journee TEXT NOT NULL,
  qualite_id INTEGER NOT NULL REFERENCES qualite(id),
  type_mesure TEXT NOT NULL CHECK(type_mesure IN ('PESAGE','DRAFT','CONNAISSEMENT','BASCULE')),
  tonnage REAL NOT NULL,
  UNIQUE(date_journee, qualite_id, type_mesure)
);

CREATE TABLE IF NOT EXISTS train (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_journee TEXT NOT NULL,
  nb_trains INTEGER,
  nb_wagons INTEGER,
  duree_min INTEGER,
  tonnage_da REAL,
  tonnage_db REAL,
  tonnage_silo REAL,
  tonnage_bascule REAL,
  duree_aff_min INTEGER,
  retard_min INTEGER,
  cadence REAL,
  td_global REAL
);

CREATE TABLE IF NOT EXISTS navire (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER,
  nom TEXT NOT NULL,
  poste INTEGER,
  qualite_id INTEGER REFERENCES qualite(id),
  num_ec TEXT,
  debut TEXT,
  fin TEXT,
  duree_min INTEGER,
  peseuse_a REAL,
  peseuse_b REAL,
  peseuse_c REAL,
  peseuse_d REAL,
  bascule REAL,
  connaissement REAL,
  ecart REAL,
  observation TEXT,
  date_journee TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entite TEXT NOT NULL,
  entite_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('CREATE','UPDATE','DELETE')),
  utilisateur_id INTEGER REFERENCES utilisateur(id),
  payload TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

console.log('✓ Schéma initialisé:', path.join(DB_DIR, 'trace-port.db'));
db.close();
