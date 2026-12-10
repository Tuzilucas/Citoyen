# scripts/ — carte du dossier

[↑ dossier parent](../CARTE.md) · [⌂ racine](../CARTE.md)

## Rôle

Scripts d'outillage : vérification, construction, publication, maintenance.<!--a-->

## Sous-dossiers

| Dossier | Rôle |
|---|---|
| [socle/](socle/CARTE.md) | Construction du socle de données : fiches communes (fiche-commune.cjs) et assemblage (construire-socle.py). |

## Fichiers

| Fichier | Description |
|---|---|
| `apercus.mjs` | Génère les images d’aperçu des réseaux sociaux (PNG 1200 × 630, une par page) avec Playwright : `node scripts/apercus.mjs` |
| `carte.mjs` | carte.mjs — une carte (CARTE.md) dans chaque dossier d'un dépôt : rôle du dossier, sous-dossiers, fichiers, chacun avec une ligne de description, et des liens…<!--a--> |
| `depenses-publiques.py` | Lit le tableau 3.301 de l’INSEE (dépenses des APU par fonction), écrit ou rapproche `data/indicators/depenses-publiques-fonctions-<année>.json` (contrôle croisé avec les Insee Première n° 2140 et 2106) ; openpyxl. |
| `sentinelle.mjs` | Sentinelle des sources : signale les nouvelles publications (XLSX INSEE de la dette, jeux OFGL et DGFiP, millésime du COG) par rapport à l'état de référence da…<!--a--> |
| `tva.py` | Produit et rapproche `data/indicators/tva.json` à partir du XLSX de l’INSEE et du PDF de l’annexe « Voies et moyens » (openpyxl, pdftotext). |

<!-- carte:fin — généré par carte.mjs (STRUCTURE-PROJET/04-outillage/carte). Écrire à la main : le texte de « Rôle » et la colonne Description ; ne pas toucher au reste (recalculé). -->
