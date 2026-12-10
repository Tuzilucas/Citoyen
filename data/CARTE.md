# data/ — carte du dossier

[↑ dossier parent](../CARTE.md) · [⌂ racine](../CARTE.md)

## Rôle

Données publiées avec le site : socle commun des communes, indicateurs nationaux, fiches de référence, registre des sources et journal de leurs versions. Les comptes des communes ne sont pas ici : ils sont lus en direct (OFGL, DGFiP).

## Fichiers

| Fichier | Description |
|---|---|
| `JOURNAL.md` | Journal des versions des données publiées : date, jeu, changement, contrôle et commit (pour revenir à une version saine). |
| `entities.json` | Socle commun des territoires : une structure identique pour chaque commune, chaque département, chaque région et chaque intercommunalité.<!--a--> |
| `sentinelle-etat.json` | État de référence de la sentinelle (empreinte du XLSX INSEE, dates des jeux OFGL et DGFiP, millésime du COG), relevé le 09/12/2026 ; actualisé par PR. |
| `sources.json` | Registre des sources : producteur, adresse de la page et de l’API réellement appelée, licence, usage par le site, fréquence de publication, dernière version, statuts et empreintes. |
| `sources.json` | Registre des sources : producteur, adresse de la page et de l’API réellement appelée, licence, usage par le site, fréquence de publication, dernière version, statuts et empreintes. |
| `sources.json` | Registre des sources : producteur, adresse de la page et de l’API réellement appelée, licence, usage par le site, fréquence de publication, dernière version, statuts et empreintes. |

## Contenu décrit ici

Ces dossiers n'ont pas de carte à eux (fichier en trop interdit ou dépôt généré) : leur contenu est décrit ci-dessous.

| Élément | Description |
|---|---|
| `communes/` | Données par commune. |
| `communes/finances/` | Finances par commune : un fichier JSON par code INSEE. |
| `communes/finances/01001.json` | Fiche de référence de L’Abergement-Clémenciat (01001), structure standard, OFGL ; utilisée par les tests. |
| `communes/finances/57206.json` | Fiche de référence de Fameck (57206), fiche pilote, OFGL ; utilisée par les tests. |
| `communes/finances/69123.json` | Fiche de référence de Lyon (69123), structure standard, OFGL ; utilisée par les tests. |
| `comparateur/` | Comparateur « Ce qui se dit, ce que disent les chiffres » (en préparation, non publié) : thèmes et comptes des déclarations publiques (DILA). |
| `comparateur/discours.json` | Comptes trimestriels des notices DILA « Discours publics » par thème et par type d'émetteur, avec empreinte du fichier lu ; généré par `scripts/discours-dila.mjs`, ne pas modifier à la main. |
| `comparateur/themes.json` | Thèmes du comparateur : descripteurs DILA retenus (proposition à valider par Lucas), descripteurs écartés, indicateurs liés, limites. |
| `entities/` | Référentiel des entités (communes) et index de recherche. |
| `entities/communes/` | Liste des communes, un fichier par département. |
| `entities/communes/01.json` | Données JSON<!--a--> |
| `entities/communes/02.json` | Données JSON<!--a--> |
| `entities/communes/03.json` | Données JSON<!--a--> |
| `entities/communes/04.json` | Données JSON<!--a--> |
| `entities/communes/05.json` | Données JSON<!--a--> |
| `entities/communes/06.json` | Données JSON<!--a--> |
| `entities/communes/07.json` | Données JSON<!--a--> |
| `entities/communes/08.json` | Données JSON<!--a--> |
| `entities/communes/09.json` | Données JSON<!--a--> |
| `entities/communes/10.json` | Données JSON<!--a--> |
| `entities/communes/11.json` | Données JSON<!--a--> |
| `entities/communes/12.json` | Données JSON<!--a--> |
| `entities/communes/13.json` | Données JSON<!--a--> |
| `entities/communes/14.json` | Données JSON<!--a--> |
| `entities/communes/15.json` | Données JSON<!--a--> |
| `entities/communes/16.json` | Données JSON<!--a--> |
| `entities/communes/17.json` | Données JSON<!--a--> |
| `entities/communes/18.json` | Données JSON<!--a--> |
| `entities/communes/19.json` | Données JSON<!--a--> |
| `entities/communes/21.json` | Données JSON<!--a--> |
| `entities/communes/22.json` | Données JSON<!--a--> |
| `entities/communes/23.json` | Données JSON<!--a--> |
| `entities/communes/24.json` | Données JSON<!--a--> |
| `entities/communes/25.json` | Données JSON<!--a--> |
| `entities/communes/26.json` | Données JSON<!--a--> |
| `entities/communes/27.json` | Données JSON<!--a--> |
| `entities/communes/28.json` | Données JSON<!--a--> |
| `entities/communes/29.json` | Données JSON<!--a--> |
| `entities/communes/2A.json` | Données JSON<!--a--> |
| `entities/communes/2B.json` | Données JSON<!--a--> |
| `entities/communes/30.json` | Données JSON<!--a--> |
| `entities/communes/31.json` | Données JSON<!--a--> |
| `entities/communes/32.json` | Données JSON<!--a--> |
| `entities/communes/33.json` | Données JSON<!--a--> |
| `entities/communes/34.json` | Données JSON<!--a--> |
| `entities/communes/35.json` | Données JSON<!--a--> |
| `entities/communes/36.json` | Données JSON<!--a--> |
| `entities/communes/37.json` | Données JSON<!--a--> |
| `entities/communes/38.json` | Données JSON<!--a--> |
| `entities/communes/39.json` | Données JSON<!--a--> |
| `entities/communes/40.json` | Données JSON<!--a--> |
| `entities/communes/41.json` | Données JSON<!--a--> |
| `entities/communes/42.json` | Données JSON<!--a--> |
| `entities/communes/43.json` | Données JSON<!--a--> |
| `entities/communes/44.json` | Données JSON<!--a--> |
| `entities/communes/45.json` | Données JSON<!--a--> |
| `entities/communes/46.json` | Données JSON<!--a--> |
| `entities/communes/47.json` | Données JSON<!--a--> |
| `entities/communes/48.json` | Données JSON<!--a--> |
| `entities/communes/49.json` | Données JSON<!--a--> |
| `entities/communes/50.json` | Données JSON<!--a--> |
| `entities/communes/51.json` | Données JSON<!--a--> |
| `entities/communes/52.json` | Données JSON<!--a--> |
| `entities/communes/53.json` | Données JSON<!--a--> |
| `entities/communes/54.json` | Données JSON<!--a--> |
| `entities/communes/55.json` | Données JSON<!--a--> |
| `entities/communes/56.json` | Données JSON<!--a--> |
| `entities/communes/57.json` | Données JSON<!--a--> |
| `entities/communes/58.json` | Données JSON<!--a--> |
| `entities/communes/59.json` | Données JSON<!--a--> |
| `entities/communes/60.json` | Données JSON<!--a--> |
| `entities/communes/61.json` | Données JSON<!--a--> |
| `entities/communes/62.json` | Données JSON<!--a--> |
| `entities/communes/63.json` | Données JSON<!--a--> |
| `entities/communes/64.json` | Données JSON<!--a--> |
| `entities/communes/65.json` | Données JSON<!--a--> |
| `entities/communes/66.json` | Données JSON<!--a--> |
| `entities/communes/67.json` | Données JSON<!--a--> |
| `entities/communes/68.json` | Données JSON<!--a--> |
| `entities/communes/69.json` | Données JSON<!--a--> |
| `entities/communes/70.json` | Données JSON<!--a--> |
| `entities/communes/71.json` | Données JSON<!--a--> |
| `entities/communes/72.json` | Données JSON<!--a--> |
| `entities/communes/73.json` | Données JSON<!--a--> |
| `entities/communes/74.json` | Données JSON<!--a--> |
| `entities/communes/75.json` | Données JSON<!--a--> |
| `entities/communes/76.json` | Données JSON<!--a--> |
| `entities/communes/77.json` | Données JSON<!--a--> |
| `entities/communes/78.json` | Données JSON<!--a--> |
| `entities/communes/79.json` | Données JSON<!--a--> |
| `entities/communes/80.json` | Données JSON<!--a--> |
| `entities/communes/81.json` | Données JSON<!--a--> |
| `entities/communes/82.json` | Données JSON<!--a--> |
| `entities/communes/83.json` | Données JSON<!--a--> |
| `entities/communes/84.json` | Données JSON<!--a--> |
| `entities/communes/85.json` | Données JSON<!--a--> |
| `entities/communes/86.json` | Données JSON<!--a--> |
| `entities/communes/87.json` | Données JSON<!--a--> |
| `entities/communes/88.json` | Données JSON<!--a--> |
| `entities/communes/89.json` | Données JSON<!--a--> |
| `entities/communes/90.json` | Données JSON<!--a--> |
| `entities/communes/91.json` | Données JSON<!--a--> |
| `entities/communes/92.json` | Données JSON<!--a--> |
| `entities/communes/93.json` | Données JSON<!--a--> |
| `entities/communes/94.json` | Données JSON<!--a--> |
| `entities/communes/95.json` | Données JSON<!--a--> |
| `entities/communes/971.json` | Données JSON<!--a--> |
| `entities/communes/972.json` | Données JSON<!--a--> |
| `entities/communes/973.json` | Données JSON<!--a--> |
| `entities/communes/974.json` | Données JSON<!--a--> |
| `entities/communes/976.json` | Données JSON<!--a--> |
| `entities/recherche/` | Index de recherche de secours découpé (si geo.api.gouv.fr ne répond pas), produit par scripts/socle/construire-socle.py : un fichier par département, lu au besoin. |
| `entities/recherche/01.json` | Données JSON<!--a--> |
| `entities/recherche/02.json` | Données JSON<!--a--> |
| `entities/recherche/03.json` | Données JSON<!--a--> |
| `entities/recherche/04.json` | Données JSON<!--a--> |
| `entities/recherche/05.json` | Données JSON<!--a--> |
| `entities/recherche/06.json` | Données JSON<!--a--> |
| `entities/recherche/07.json` | Données JSON<!--a--> |
| `entities/recherche/08.json` | Données JSON<!--a--> |
| `entities/recherche/09.json` | Données JSON<!--a--> |
| `entities/recherche/10.json` | Données JSON<!--a--> |
| `entities/recherche/11.json` | Données JSON<!--a--> |
| `entities/recherche/12.json` | Données JSON<!--a--> |
| `entities/recherche/13.json` | Données JSON<!--a--> |
| `entities/recherche/14.json` | Données JSON<!--a--> |
| `entities/recherche/15.json` | Données JSON<!--a--> |
| `entities/recherche/16.json` | Données JSON<!--a--> |
| `entities/recherche/17.json` | Données JSON<!--a--> |
| `entities/recherche/18.json` | Données JSON<!--a--> |
| `entities/recherche/19.json` | Données JSON<!--a--> |
| `entities/recherche/21.json` | Données JSON<!--a--> |
| `entities/recherche/22.json` | Données JSON<!--a--> |
| `entities/recherche/23.json` | Données JSON<!--a--> |
| `entities/recherche/24.json` | Données JSON<!--a--> |
| `entities/recherche/25.json` | Données JSON<!--a--> |
| `entities/recherche/26.json` | Données JSON<!--a--> |
| `entities/recherche/27.json` | Données JSON<!--a--> |
| `entities/recherche/28.json` | Données JSON<!--a--> |
| `entities/recherche/29.json` | Données JSON<!--a--> |
| `entities/recherche/2A.json` | Données JSON<!--a--> |
| `entities/recherche/2B.json` | Données JSON<!--a--> |
| `entities/recherche/30.json` | Données JSON<!--a--> |
| `entities/recherche/31.json` | Données JSON<!--a--> |
| `entities/recherche/32.json` | Données JSON<!--a--> |
| `entities/recherche/33.json` | Données JSON<!--a--> |
| `entities/recherche/34.json` | Données JSON<!--a--> |
| `entities/recherche/35.json` | Données JSON<!--a--> |
| `entities/recherche/36.json` | Données JSON<!--a--> |
| `entities/recherche/37.json` | Données JSON<!--a--> |
| `entities/recherche/38.json` | Données JSON<!--a--> |
| `entities/recherche/39.json` | Données JSON<!--a--> |
| `entities/recherche/40.json` | Données JSON<!--a--> |
| `entities/recherche/41.json` | Données JSON<!--a--> |
| `entities/recherche/42.json` | Données JSON<!--a--> |
| `entities/recherche/43.json` | Données JSON<!--a--> |
| `entities/recherche/44.json` | Données JSON<!--a--> |
| `entities/recherche/45.json` | Données JSON<!--a--> |
| `entities/recherche/46.json` | Données JSON<!--a--> |
| `entities/recherche/47.json` | Données JSON<!--a--> |
| `entities/recherche/48.json` | Données JSON<!--a--> |
| `entities/recherche/49.json` | Données JSON<!--a--> |
| `entities/recherche/50.json` | Données JSON<!--a--> |
| `entities/recherche/51.json` | Données JSON<!--a--> |
| `entities/recherche/52.json` | Données JSON<!--a--> |
| `entities/recherche/53.json` | Données JSON<!--a--> |
| `entities/recherche/54.json` | Données JSON<!--a--> |
| `entities/recherche/55.json` | Données JSON<!--a--> |
| `entities/recherche/56.json` | Données JSON<!--a--> |
| `entities/recherche/57.json` | Données JSON<!--a--> |
| `entities/recherche/58.json` | Données JSON<!--a--> |
| `entities/recherche/59.json` | Données JSON<!--a--> |
| `entities/recherche/60.json` | Données JSON<!--a--> |
| `entities/recherche/61.json` | Données JSON<!--a--> |
| `entities/recherche/62.json` | Données JSON<!--a--> |
| `entities/recherche/63.json` | Données JSON<!--a--> |
| `entities/recherche/64.json` | Données JSON<!--a--> |
| `entities/recherche/65.json` | Données JSON<!--a--> |
| `entities/recherche/66.json` | Données JSON<!--a--> |
| `entities/recherche/67.json` | Données JSON<!--a--> |
| `entities/recherche/68.json` | Données JSON<!--a--> |
| `entities/recherche/69.json` | Données JSON<!--a--> |
| `entities/recherche/70.json` | Données JSON<!--a--> |
| `entities/recherche/71.json` | Données JSON<!--a--> |
| `entities/recherche/72.json` | Données JSON<!--a--> |
| `entities/recherche/73.json` | Données JSON<!--a--> |
| `entities/recherche/74.json` | Données JSON<!--a--> |
| `entities/recherche/75.json` | Données JSON<!--a--> |
| `entities/recherche/76.json` | Données JSON<!--a--> |
| `entities/recherche/77.json` | Données JSON<!--a--> |
| `entities/recherche/78.json` | Données JSON<!--a--> |
| `entities/recherche/79.json` | Données JSON<!--a--> |
| `entities/recherche/80.json` | Données JSON<!--a--> |
| `entities/recherche/81.json` | Données JSON<!--a--> |
| `entities/recherche/82.json` | Données JSON<!--a--> |
| `entities/recherche/83.json` | Données JSON<!--a--> |
| `entities/recherche/84.json` | Données JSON<!--a--> |
| `entities/recherche/85.json` | Données JSON<!--a--> |
| `entities/recherche/86.json` | Données JSON<!--a--> |
| `entities/recherche/87.json` | Données JSON<!--a--> |
| `entities/recherche/88.json` | Données JSON<!--a--> |
| `entities/recherche/89.json` | Données JSON<!--a--> |
| `entities/recherche/90.json` | Données JSON<!--a--> |
| `entities/recherche/91.json` | Données JSON<!--a--> |
| `entities/recherche/92.json` | Données JSON<!--a--> |
| `entities/recherche/93.json` | Données JSON<!--a--> |
| `entities/recherche/94.json` | Données JSON<!--a--> |
| `entities/recherche/95.json` | Données JSON<!--a--> |
| `entities/recherche/971.json` | Données JSON<!--a--> |
| `entities/recherche/972.json` | Données JSON<!--a--> |
| `entities/recherche/973.json` | Données JSON<!--a--> |
| `entities/recherche/974.json` | Données JSON<!--a--> |
| `entities/recherche/976.json` | Données JSON<!--a--> |
| `entities/recherche/index.json` | Manifeste de la recherche : départements et, pour chaque début de code postal, les départements à lire. |
| `entities/recherche/noms.json` | Noms seuls des communes, rangés par département : recherche par nom et reconnaissance dans « Vérifier ». |
| `indicators/` | Indicateurs nationaux sourcés (dette publique et sa composition, revalorisation des valeurs locatives). |
| `indicators/depenses-publiques-fonctions-2025.json` | Dépenses des administrations publiques par fonction (COFOG) en 2025, d’après le tableau 3.301 de l’INSEE : valeurs en Md€, calculs « sur 1 000 € », empreintes et rapprochement (80/80). |
| `indicators/dette-publique-composition-2026-T2.json` | Composition de la dette publique au T2 2026 par sous-secteur (INSEE), avec la preuve du rapprochement avec le fichier de données complémentaires. |
| `indicators/dette-publique-france.json` | Dette publique trimestrielle au sens de Maastricht (INSEE, 12 trimestres), rapprochée du XLSX officiel. |
| `indicators/finances-publiques-pib-annuel.json` | Dépense, recettes, solde, dette de Maastricht, impôts et cotisations obligatoires en % du PIB, 1995-2025 (Eurostat), rapprochés des valeurs INSEE publiées ; généré par `scripts/series-comparateur.py`. |
| `indicators/revalorisation-valeurs-locatives.json` | Revalorisation forfaitaire nationale des valeurs locatives (CGI, art. 1518 bis), 2023 à 2026, avec citation, URL officielle, empreinte et date de consultation ; copiée dans `citoyen-lib.js` (`REVALORISATION`). |
| `indicators/tva.json` | La TVA : série 1995-2025 et cinq autres impôts 2025 (INSEE), passage TVA brute → nette → État (annexe au PLF 2026), taux, citations, rapprochement 58/58 (produit par `scripts/tva.py`). |

<!-- carte:fin — généré par carte.mjs (STRUCTURE-PROJET/04-outillage/carte). Écrire à la main : le texte de « Rôle » et la colonne Description ; ne pas toucher au reste (recalculé). -->
