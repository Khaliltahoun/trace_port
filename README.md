# TRACE-PORT

> Système d'information de traçabilité et de pilotage des arrêts du service Manutention.
> Port OCP — Casablanca.

TRACE-PORT digitalise la feuille Excel **« Bilan et synthèses des arrêts »** utilisée
quotidiennement par le service Manutention. Au lieu de saisies manuelles dans un
classeur fragile, les arrêts sont enregistrés dans une base de données structurée et
les KPI (TRS, TRG, débit horaire, Pareto) sont recalculés automatiquement à chaque saisie.

---

## Périmètre fonctionnel

| Module | Description |
|---|---|
| **Dashboard temps réel** | TRS exploitation/maintenance/global, TRG, débit horaire, Pareto, top circuits, journal récent |
| **Arrêts** | Saisie structurée + édition + suppression. Calcul de durée auto, traçabilité utilisateur, audit log |
| **Journal des arrêts** | Liste filtrable (mois, famille, circuit, recherche libre), actions edit/delete par ligne |
| **Tonnage** | CRUD complet : ajout d'une mesure (date, qualité, type, tonnage), modification, suppression. Pivot mensuel par qualité phosphate (K01…K62) |
| **Navires** | CRUD complet : nom, poste, qualité, peseuses, bascule, connaissement. Calcul auto durée + écart |
| **Trains** | CRUD complet : saisies mensuelles (trains, wagons, tonnages DA/DB, cadence, TD global) |
| **Référentiels** | CRUD complet sur 5 tables : Circuits · Équipements · Natures d'arrêt · Qualités · Utilisateurs |
| **Rapports** | Rapport mensuel équivalent à la feuille « Synthèses » Excel + export CSV |
| **Import / Export Excel** | **Photocopie fidèle** du fichier source au format `.xlsx`. Re-import accepte la même structure |

Chaque entité dispose de :
- Un formulaire d'**ajout** (inline expansible)
- Une page de **modification** dédiée `/<entité>/<id>/modifier`
- Un bouton **suppression** par ligne (avec confirmation)
- Une trace dans `audit_log` pour chaque opération

## Architecture

- **Next.js 14** (App Router) — un seul process pour le front + API
- **better-sqlite3 v12** — base SQLite embarquée, fichier `data/trace-port.db`
- **TypeScript** strict
- **Tailwind CSS** + design system OCP (Calibri / OCP green)
- **Recharts** — graphiques (Pareto, série journalière)
- **ExcelJS** + **SheetJS** — génération et lecture des classeurs xlsx
- **Server actions** Next pour CRUD complet sur toutes les entités

## Import / Export Excel — réplique fidèle

`/import-export` permet de :

- **Exporter** un classeur xlsx dont la structure est rigoureusement identique au fichier
  source `Bilan et synthèses des arrêts Année 2024 (1).xlsx` :
  - mêmes feuilles : `Synthèses · Bilan · Tonnage · Trains · Navire · Familles arrêts`
  - mêmes en-têtes (cartouche `OCP Port de Casablanca / MANUTENTION / F-QE-721-01-02 / V X / P : 1/2`)
  - mêmes formules `SUMIFS` agrégeant les arrêts par circuit × nature
  - mêmes formats : `[h]:mm:ss` pour les durées, `0.0%` pour les pourcentages, `#,##0` pour les tonnages
  - les données proviennent intégralement de la base TRACE-PORT
- **Importer** un classeur ayant la même structure (le fichier source ou un export de l'app) :
  - lecture des feuilles `Bilan` (arrêts), `Tonnage`, `Trains`, `Navire`
  - création à la volée des natures, circuits, équipements et qualités absents du référentiel
  - mode **Fusion** (ajoute) ou **Remplacement** (vide l'année cible)
  - SheetJS comme parser pour tolérer les fichiers contenant des dessins/images
  - rapport détaillé du nombre de lignes importées et avertissements

Test de cycle complet validé : import du fichier source original → 14 682 arrêts, 145 navires,
12 trains, 139 mesures de tonnage récupérés.

## Design

Style **corporate/professionnel** — pas d'effets éditoriaux. Typographie **Calibri**
(avec fallback Carlito → Segoe UI → Arial), palette OCP (vert `#00A651` / forêt `#006837`)
sur fond papier clair, accents or `#B89B47`. Tables denses, KPI tiles avec accent
de couleur en signal, formulaires structurés en sections numérotées.

```
app/                    pages App Router
  page.tsx              Dashboard
  arrets/               Journal + saisie
  rapports/             Synthèse mensuelle
  navires/ trains/ tonnage/   Flux & exploitation
  referentiels/         Tables de référence
  api/export/           Export CSV
components/             UI (Topbar, Sidebar, KpiTile, ParetoChart, …)
lib/
  db.ts                 Singleton SQLite
  kpi.ts                Moteur de calcul KPI (TRS, TRG, Pareto, séries)
  format.ts             Helpers formatage FR
  period.ts             Sélection de période / mois
  actions.ts            Server actions (createArret, deleteArret)
scripts/
  init-db.ts            Crée le schéma
  seed.ts               Charge les données 2024 (réelles + générées)
  data-2024.json        Trains + Navires extraits du fichier Excel
```

## Modèle de données

Schéma normalisé autour de la table centrale **`arret`** :

```
utilisateur ─┐
             │
poste        ├── arret ── nature_arret
             │       │
circuit ─────┤       └── qualite
             │
equipement ──┘

tonnage  · train  · navire  · audit_log
```

Voir `scripts/init-db.ts` pour la définition complète.

## Démarrer

```bash
npm install
npm run init-db          # crée data/trace-port.db et son schéma
npm run seed             # charge les données 2024 (12 trains, 144 navires, ~860 arrêts)
npm run dev              # http://localhost:3000

# Production
npm run build && npm start
```

> **Pré-requis** Node ≥ 22 (mieux : 24). `better-sqlite3 ≥ 12` doit pouvoir installer
> ses binaires précompilés. Si ce n'est pas le cas, installer Xcode CLT (`xcode-select
> --install` sur macOS) pour compiler depuis les sources.

## KPI — formules

Sur une période `[debut, fin]` (jours pleins) :

```
AO   = nb_jours × 24 × 60                     (minutes ouvertes)
arrets_total      = Σ(durée arrêt VALIDÉ)
heures_marche     = AO − arrets_total
TRS_exploitation  = (AO − arrêts famille EXPLOITATION) / AO
TRS_maintenance   = (AO − arrêts famille MAINTENANCE)  / AO
TRS_global        = (AO − arrets_total)                / AO
TRG               = heures_marche / AO
débit_horaire     = tonnage_pesé / (heures_marche / 60)
```

Le **Pareto** des causes classe les natures d'arrêt par durée décroissante avec cumul
relatif — pour identifier les 20 % de causes responsables de 80 % des temps d'arrêt
(loi de Pareto / ABC).

## Hors-périmètre du prototype

Comme indiqué dans le dossier d'analyse :

- ❌ Connexion directe SCADA / temps réel matériel
- ❌ Authentification SSO et gestion fine des droits
- ❌ Application mobile industrielle
- ❌ Intégration SAP / GMAO

Ces points sont à traiter dans une phase d'industrialisation.

## Licence

Document interne — OCP / Service Manutention. Prototype académique.
