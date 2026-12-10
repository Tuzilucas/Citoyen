# tests/unit/ — carte du dossier

[↑ dossier parent](../CARTE.md) · [⌂ racine](../../CARTE.md)

## Rôle

Tests unitaires (fonctions pures).<!--a-->

## Fichiers

| Fichier | Description |
|---|---|
| `apercus.test.mjs` | Une image d’aperçu par page : PNG 1200 × 630, moins de 120 Ko, toutes différentes, balises og:image et twitter:image |
| `citoyen-lib.test.cjs` | Tests unitaires des fonctions pures : node --test tests/unit<!--a--> |
| `comparateur.test.mjs` | Comparateur : trimestres, mots interdits, statuts, comptage DILA, découpage du fichier en flux, cohérence de `themes.json` et `discours.json`. |
| `compteur.test.cjs` | Compteur de visites du pied de page (assets/js/compteur.js) : chemins, lecture des totaux GoatCounter, intégration dans chaque page, comportement en cas d’erreur. |
| `css.test.cjs` | Feuille de styles (incident INC-2026-12-10-01) : accolades équilibrées, aucune règle imbriquée, règles de « Ma commune » et de « La TVA » hors de tout `@media`. |
| `demandes-commune.test.cjs` | Tests d’acceptation des demandes du 09/12/2026 (étiquettes « demande:… ») : commune sur plusieurs années, intercommunalité, année de l’avis par défaut, fiche « en 5 chiffres ». |
| `depenses-publiques.test.cjs` | Test d’acceptation `demande:ou-vont-1000-euros` : page présente, somme des fonctions = total, chaque valeur affichée égale au jeu, rapprochement complet, source datée et liée. |
| `donnees.test.mjs` | Registre des sources (API réellement appelées, fréquence, dernière version), socle (statut d’ingestion, empreintes, contrôles bloquants du script Python) et titre des cartes. |
| `indicateurs-qualite.test.cjs` | Statut de vérification, limites et dates de chaque indicateur de la fiche communale (fonction commune à toutes les communes, fiches de référence, identifiants affichés). |
| `licences.test.cjs` | Licences des sources (vérifiées le 07/12/2026) et mentions de source exactes exigées par ces licences.<!--a--> |
| `pages.test.cjs` | Une page par porte : six pages (h1, titre, description, canonique, Open Graph), en-tête et pied communs, aria-current, scripts utiles, liens internes et redirection des anciennes ancres. |
| `recherche-legere.test.cjs` | Recherche de secours découpée : poids des fichiers, mêmes résultats que l’ancien index unique |
| `regles-claude.test.mjs` | Règles de CLAUDE.md vérifiées automatiquement ; chaque test porte l'étiquette `regle:<identifiant>` lue par la porte livraison-coordonnee. |
| `sentinelle.test.mjs` | Sentinelle des sources (scripts/sentinelle.mjs) : réponses simulées, aucun accès réseau dans ces tests.<!--a--> |
| `taxe-fonciere.test.cjs` | Tests de taxe-fonciere<!--a--> |
| `taxe-reperes.test.cjs` | Repères de « Ma taxe foncière » : revalorisation sourcée, décomposition de la hausse, position du taux (agrégats DGFiP), répartition proportionnelle des € de la commune (OFGL). |
| `tva.test.cjs` | Page « La TVA » (`demande:section-tva`) : menu et plan du site, formule du calculateur, rapprochement 58/58, chaque valeur affichée égale au jeu, sources et absence de jugement. |
| `valeurs-publiees.test.cjs` | Plan 90 jours, phase 1 : chaque nombre écrit dans les pages (hors TVA et dépenses, déjà contrôlées) recensé avec sa source (fichier vérifié, BOFiP ou libellé) ; échoue sur tout nombre ajouté ou modifié sans source |
| `visual-assets.test.cjs` | Tests de visual-assets<!--a--> |

<!-- carte:fin — généré par carte.mjs (STRUCTURE-PROJET/04-outillage/carte). Écrire à la main : le texte de « Rôle » et la colonne Description ; ne pas toucher au reste (recalculé). -->
