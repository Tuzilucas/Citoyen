---
name: pret-a-publier
description: Liste de contrôles à passer avant de publier une modification du site Information citoyenne (Pull Request vers main, donc mise en ligne par GitHub Pages) — cartes, tests unitaires et end-to-end, sentinelle, relecture des sources, des dates et des licences, règles de CLAUDE.md. À utiliser avant chaque poussée ou Pull Request, et à la fin du skill mise-a-jour-donnees.
---

# Prêt à publier ?

`main` est publié tel quel par GitHub Pages : ce qui est fusionné est en ligne. Ne déclarer réussi que ce qui a été
exécuté, avec son résultat ; un contrôle non exécuté n'est jamais réussi. Clôture selon `.claude/PROTOCOLE-QUALITE.md`.

## Contrôles automatiques (dans cet ordre)
1. `npm run carte` puis décrire les « À décrire » ; `npm run check` : 0 carte périmée.
2. `npm run test:unit` : 0 échec (Node 22).
3. `npm run test:e2e` : 0 échec (Playwright, Chromium ; `npm install` puis `npx playwright install chromium` si besoin).
   Ces tests utilisent des réponses simulées : ils ne prouvent pas que les données officielles sont à jour.
4. Si des données ou des sources ont changé : `node scripts/sentinelle.mjs` doit rendre le code 0 avec l'état de
   référence commité (sinon, voir le skill `mise-a-jour-donnees`).
5. Porte `livraison-coordonnee` si elle est disponible : `node scripts/valider.mjs <dossier>` (outil hors de ce dépôt).

## Relecture humaine (cocher dans la PR)
- [ ] Chaque chiffre affiché vient d'une source listée dans `data/sources.json`, avec lien, date de publication,
      date de consultation, licence et mention de source.
- [ ] Période, périmètre, unité et statut visibles ; aucune donnée absente remplacée par zéro.
- [ ] Dates cohérentes (publication, collecte, vérification) entre les pages, l'indicateur et le registre.
- [ ] Aucune comparaison trompeuse (stock/flux, budget voté/exécuté, euros courants/constants) ; aucun score,
      classement ni verdict.
- [ ] Aucun secret ni donnée personnelle ; workflows GitHub Actions légers (quota limité).
- [ ] `ERROR_LOG.md` complété si la modification corrige un incident.

## Publier
Branche, puis Pull Request vers `main` avec : fichiers modifiés, commandes exécutées et résultats, limites, prochaine
action. Jamais de commit direct sur `main` ; fusion après relecture de Lucas.
