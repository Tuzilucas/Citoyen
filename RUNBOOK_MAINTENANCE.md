# Runbook de maintenance — Information citoyenne

> Rédigé le 09/12/2026 (phase B2). Procédures à suivre telles quelles par un humain ou un assistant. Règles de fond :
> `CLAUDE.md`. Versions des données publiées : `data/JOURNAL.md`. Registre des sources : `data/sources.json`.

## 0. Règles communes à toutes les procédures

- Jamais de commit direct sur `main` : une branche, puis une Pull Request relue par Lucas.
- Avant chaque poussée : `npm run check`, puis `npm test` (tests unitaires et recette Playwright). Ne déclarer réussi
  que ce qui a été exécuté.
- Aucun chiffre n’est modifié sans sa source officielle ; un fichier brut récupéré est consigné avec son adresse, sa date
  et son empreinte SHA-256 (`sha256sum fichier`).
- Chaque mise à jour de données ajoute une ligne à `data/JOURNAL.md` et met à jour l’entrée de la source dans
  `data/sources.json` (`retrieval_date`, `latest_version_used`, `file_sha256`, statuts).
- Un incident (donnée fausse publiée, site cassé) suit le skill `incident-triage` : reproduction, test de
  non-régression, ligne dans `ERROR_LOG.md`.

## 1. Revenir à la dernière version saine

Le site est servi par GitHub Pages depuis `main` : revenir en arrière, c’est remettre `main` dans un état sain, par
une Pull Request.

1. Identifier le dernier commit sain : `git log --oneline -- <fichier ou dossier en cause>` ; pour les données,
   `data/JOURNAL.md` donne la date et le commit de chaque version.
2. Créer une branche : `git switch -c retour-version-saine-AAAA-MM-JJ origin/main`.
3. Annuler le ou les commits fautifs, sans réécrire l’historique : `git revert <commit>` (un par commit, du plus
   récent au plus ancien). Pour un seul fichier de données : `git checkout <commit sain> -- <fichier>`.
4. `npm run check` puis `npm test`.
5. Pousser la branche, ouvrir la Pull Request en expliquant le défaut, faire fusionner par Lucas.
6. Après fusion, contrôler le site en ligne (https://tuzilucas.github.io/Citoyen/) sur la page concernée.
7. Consigner : ligne dans `ERROR_LOG.md` et, si des données ont changé, dans `data/JOURNAL.md`.

Les données lues en direct (OFGL, DGFiP, geo.api.gouv.fr) ne sont pas dans le dépôt : un retour en arrière ne les
change pas. Si une de ces API change de format, le site affiche « Format inattendu » ; la correction se fait dans
`assets/js/citoyen-lib.js` (noms de champs ou d’agrégats), avec un test unitaire sur la nouvelle forme.

## 2. Mettre à jour chaque jeu de données

| Jeu | Fréquence de publication | Procédure |
|---|---|---|
| Dette trimestrielle (`data/indicators/dette-publique-france.json`) | trimestrielle (INSEE) | §2.1 |
| Composition de la dette (`data/indicators/dette-publique-composition-<période>.json`) | trimestrielle (INSEE) | §2.2 |
| Socle des communes (`data/entities.json`, `data/entities/`) | annuelle (COG et DGCL au 1er janvier) | §3 |
| Comptes OFGL des communes | annuelle (un exercice par an) ; lus en direct | §2.3 |
| Comptes individuels DGFiP | un jeu par exercice ; lus en direct | §2.4 |
| Taux DGFiP (fiscalité locale des particuliers) | annuelle ; lus en direct | rien à faire, sauf changement de format |
| La TVA (`data/indicators/tva.json`) | annuelle : INSEE fin août, annexe « Voies et moyens » en octobre | §2.5 |
| Fiches de référence (`data/communes/finances/`) | à la demande (tests) | `node scripts/socle/fiche-commune.cjs <code INSEE>` |

### 2.1 Dette trimestrielle (INSEE)

1. Télécharger le XLSX de la série (adresse dans `data/sources.json`, source `insee-dette-maastricht-trimestrielle`)
   et calculer son empreinte.
2. Ajouter le nouveau trimestre dans `records` ; comparer chaque observation affichée au fichier (onglet « Données »),
   arrondie au dixième comme la publication, et consigner le résultat dans `extraction.cross_check.raw_xlsx_check`
   (empreinte, nombre d’observations comparées et identiques).
3. Mettre à jour la date citée dans `dette.html` (mention « Source : Insee, données mises à jour le … », pastille
   de rapprochement) et le chiffre du bandeau de l’accueil (`index.html`, `ribbon-debt` et `ribbon-debt-context`).
4. `validated_for_publication` ne passe à `true` qu’après le visa de Lucas (`publication_approval`).

### 2.2 Composition de la dette (INSEE, Informations rapides)

1. Ouvrir la publication « Dette trimestrielle de Maastricht » du trimestre ; repérer le fichier « Données
   complémentaires » (XLS) sur la page et calculer son empreinte.
2. Lire les colonnes du trimestre et du trimestre précédent des tableaux 1 (dette brute par sous-secteur) et 3 (dette
   nette). Attention : les cellules sont en millions d’euros malgré l’intitulé « en Mds€ ».
3. Créer le nouveau fichier JSON, consigner chaque comparaison dans `source.raw_check` (modèle : le fichier du T2
   2026) et mettre à jour la note de `dette.html`. Le visa humain reste « en attente » tant que Lucas ne l’a pas donné.

### 2.3 Comptes OFGL

Rien à publier : le navigateur lit l’exercice le plus récent servi par l’API. À chaque nouvel exercice : ouvrir une
commune connue (Fameck, 57206), vérifier que l’exercice apparaît et qu’aucune alerte « Format inattendu » n’est
affichée ; mettre à jour `latest_version_used` dans `data/sources.json`.

### 2.4 Comptes individuels DGFiP

Le nom du jeu porte l’exercice (`comptes-individuels-des-communes-fichier-global-2025`). Quand l’exercice suivant est
publié : vérifier sur data.economie.gouv.fr l’adresse exacte du nouveau jeu (ne jamais la deviner), la reporter dans
`DGFIP.endpoint` et `DGFIP.datasetPage` (`assets/js/citoyen-lib.js`), dans `commune.html` (lien « Sources ») et dans
`data/sources.json` ; vérifier la fiche de Fameck sans alerte « Format inattendu ».

### 2.5 La TVA (INSEE et annexe « Voies et moyens »)

1. Télécharger le XLSX « Impôts — données annuelles » depuis la page INSEE consignée dans `scripts/tva.py`
   (`METADONNEES.insee`) et l’annexe « Évaluation des voies et moyens », tome I, du nouveau projet de loi de finances
   (adresse officielle à relever, jamais devinée).
2. Mettre à jour `METADONNEES` (adresses, dates, pages du PDF où se trouvent l’encadré et le tableau « TVA »), puis
   `python3 scripts/tva.py <xlsx> <pdf> --bofip <dossier> --ecrire` (dossier : pages BOFiP listées dans `BOFIP`,
   enregistrées sous `b<numéro>.html`) : le script refuse d’écrire si une valeur, une citation, un identifiant ou une
   date de publication BOFiP n’est pas retrouvé. Vérifier aussi à chaque loi de finances les taux par type (`TYPES`).
3. Régénérer les montants de `tva.html` (chaque valeur porte un `data-champ`, contrôlé par `tests/unit/tva.test.cjs`),
   les empreintes de `data/sources.json` et une ligne de `data/JOURNAL.md`.

## 3. Socle des communes et changement de millésime

Script : `scripts/socle/construire-socle.py` (Python 3 et `openpyxl`). Options : `--millesime`, `--essai` (contrôle
sans écriture), `--rafraichir` (ignore le cache), `--accepter-ecart` (accepte un écart de nombre de communes ou d’EPCI
après relecture humaine).

### 3.1 Reconstruire le même millésime

1. `python3 scripts/socle/construire-socle.py --rafraichir --essai` : télécharge, affiche les empreintes, lance les
   contrôles bloquants, n’écrit rien.
2. Si tout passe : relancer sans `--essai`. Les fichiers réutilisés depuis le cache sont signalés par un
   « AVERTISSEMENT » et gardent leur date de téléchargement d’origine.
3. Contrôler le diff (`git diff --stat data/`) : un changement massif inattendu se discute avant tout commit.

### 3.2 Changer de millésime (par exemple 2027)

1. Sur les pages officielles, relever les adresses du nouveau COG (INSEE, page « Code officiel géographique au
   1er janvier ») et du fichier DGCL de composition des EPCI ; les ajouter dans `MILLESIMES` du script. Ne jamais les
   deviner à partir de l’année.
2. `python3 scripts/socle/construire-socle.py --millesime 2027 --essai` : si le nombre de communes ou d’EPCI varie
   au-delà du seuil (1 % et 5 %), le script s’arrête ; vérifier la raison (fusions de communes, nouvelles
   intercommunalités) avant de relancer avec `--accepter-ecart`.
3. Relancer sans `--essai`, puis mettre à jour les mentions « 2026 » qui désignent le millésime : `assets/js/app.js`
   (identité de la commune, recherche de secours), `en-savoir-plus.html` (population de référence), `README.md`,
   `data/sources.json` (nouvelles sources `insee-cog-2027` et `dgcl-epci-2027`) et les tests qui citent le statut
   `ingestion_automatique_cog_2026` (`tests/unit/donnees.test.mjs`).
4. `npm run check`, `npm test`, ligne dans `data/JOURNAL.md`, Pull Request.

## 4. Après chaque procédure

- `npm run carte` si un fichier a été ajouté, déplacé ou supprimé, puis décrire ce qui reste « À décrire ».
- Compte rendu : fichiers modifiés, vérifications exécutées et résultats, limites, prochaine action.
