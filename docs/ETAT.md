# État du site Information citoyenne

Vérifié le 30/12/2026 : site ouvert en ligne, historique Git, demandes de fusion, automatisations. Dépôt public créé le
22/10/2026. Aucune release.

## Fait

| Date | Quoi |
|---|---|
| 17/12/2026 | Accueil « La planche », blasons et photos (n° 34), puis corrections des blasons (n° 35 et 36) |
| 10/12/2026 | Page TVA, compteur de visites, rapport PDF, partage, plan de 90 jours (n° 27 à 32) |
| 09/12/2026 | Finalisation : exactitude, sources, sentinelle, contact, page « Où vont 1 000 € » (n° 20 à 26) |
| 07 et 08/12/2026 | Une page par grand sujet, dette rapprochée du fichier officiel, nouvel outil de taxe foncière (n° 10 à 17) |
| 23/10/2026 | Toutes les communes de France, comparaison avec les communes semblables |
| 22/10/2026 | Première mise en ligne ; comptes de trois communes comparés aux fiches officielles |

## En cours

- Plan de 90 jours, phase 2 (du 25/12/2026 au 08/01/2027) : contrôles sur téléphones et navigateurs, mentions légales.
- Comparateur « discours et chiffres » : données de base livrées le 10/12/2026, liste de mots-clés à valider, aucune page.
- Déclaration du site sur data.gouv.fr : texte prêt ([DATAGOUV-REUTILISATION.md](DATAGOUV-REUTILISATION.md)), dépôt non
  vérifié.

## Cassé

Rien de constaté le 30/12/2026. Les quatre incidents de décembre sont dans [ERROR_LOG.md](../ERROR_LOG.md). La sentinelle
mensuelle n'a encore jamais tourné à sa date : première fois le 03/01/2027.

## Contrôles GitHub

Jusqu'en janvier 2027, ne pas compter dessus (minutes du compte épuisées) : **tout se vérifie en local**, avec `npm run check` et
`npm test`. Peuvent être arrêtés pendant ce temps : les essais des demandes de fusion et la sentinelle du 03/01/2027, à lancer
alors à la main (`node scripts/sentinelle.mjs`). Dernière mise en ligne automatique observée : 24/12/2026, réussie.

## Abandonné ou remplacé

- Direction visuelle « Le panneau » (07/12/2026), remplacée par « La planche » le 17/12/2026.
- Prix des carburants : étudié le 09/12/2026, remis à plus tard.

## Demandes de fusion et branches

Aucune demande ouverte. Les 36 autres branches viennent de demandes déjà fusionnées ou sont contenues dans `main`.
Quatre gardent des enregistrements intermédiaires que `main` n'a pas tels quels, leur contenu ayant été regroupé à la
fusion : `claude/plan-90-jours` (n° 32), `claude/comparateur-mission-1` (n° 33), `feat/refonte-ux-visuels` (n° 2),
`feat/taxe-mobile-autofill` (n° 1).
