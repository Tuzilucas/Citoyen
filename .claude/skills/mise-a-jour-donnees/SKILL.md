---
name: mise-a-jour-donnees
description: Mettre à jour un jeu de données du site Information citoyenne après une nouvelle publication officielle (XLSX INSEE de la dette, jeux OFGL ou DGFiP, millésime du COG) — lire le rapport de la sentinelle, récupérer et rapprocher la source, mettre à jour registre, données et état de référence, valider, puis Pull Request relue. À utiliser quand une issue « Sentinelle des sources » est ouverte, quand `node scripts/sentinelle.mjs` signale un changement, ou quand on demande de rafraîchir une donnée ou une source.
---

# Mettre à jour un jeu de données

La procédure détaillée (reprise, changement de millésime, retour à la dernière version saine) est dans
`RUNBOOK_MAINTENANCE.md` : la suivre ; ce skill en est l'aide-mémoire. Les règles non négociables de `CLAUDE.md`
s'appliquent à chaque étape (aucune valeur inventée, donnée absente = `null`, fichiers bruts et libellés officiels
préservés, aucune publication sans relecture humaine).

## 1. Lire le rapport de la sentinelle
1. Ouvrir l'issue « Sentinelle des sources » ou relancer `node scripts/sentinelle.mjs` (code 0 = rien, 10 =
   changement, 20 = erreur).
2. Code 20 : un contrôle n'a pas été exécuté. Ce n'est **pas** « rien de nouveau » : relancer ; si l'erreur persiste,
   vérifier l'adresse et le format de la source (API renommée, page remaniée) et corriger `scripts/sentinelle.mjs`
   avec un test dans `tests/unit/sentinelle.test.mjs`.
3. Code 10 : noter chaque contrôle « changé » et ce qu'il concerne (colonne « À faire » du rapport).

## 2. Traiter le changement, sur une branche
- **XLSX INSEE de la dette** : télécharger le fichier, calculer son SHA-256, refaire le rapprochement des observations
  affichées (`data/indicators/dette-publique-france.json`), mettre à jour l'empreinte, les dates et le statut dans
  l'indicateur et dans `data/sources.json`. Une révision de l'INSEE peut changer des trimestres passés : les comparer.
- **Jeux OFGL et DGFiP** (lus en direct par le navigateur) : vérifier que les agrégats et champs utilisés par
  `assets/js/citoyen-lib.js` existent toujours (schéma), que l'exercice affiché est le bon, puis mettre à jour la date
  et le statut de la source dans `data/sources.json`. Nouveau jeu DGFiP d'exercice (ex. `…-fichier-global-2026`) :
  changer l'adresse dans `citoyen-lib.js` seulement après contrôle des colonnes, et adapter la sentinelle à l'exercice
  suivant.
- **Nouveau millésime du COG** : reconstruire le socle avec `scripts/socle/` selon `RUNBOOK_MAINTENANCE.md`, contrôler
  le nombre de communes et les champs vides, mettre à jour `data/sources.json`.
- Vérifier la licence et la mention de source exigée (`tests/unit/licences.test.cjs`).

## 3. Valider
1. `node scripts/sentinelle.mjs --ecrire-etat` : actualise `data/sentinelle-etat.json` (refusé si un contrôle est en
   erreur) ; le commiter avec les données qu'il décrit.
2. Contrôles du skill `pret-a-publier` (`npm run check`, `npm run test:unit`, `npm run test:e2e`, cartes, relecture des
   sources et des dates).

## 4. Pull Request relue
Jamais de commit direct sur `main`. La PR décrit la source, la date de publication, l'empreinte, ce qui a changé et
les tests exécutés avec leurs résultats ; elle référence l'issue sentinelle (« Closes #n ») ; Lucas la relit avant
fusion. Aucune donnée n'est publiée automatiquement.
