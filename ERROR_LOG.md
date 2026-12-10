# Journal des incidents

Une ligne par incident (skill `incident-triage`). Statuts : ouvert, en cours, résolu, à surveiller. Aucune donnée
personnelle ni secret dans ce journal (dépôt public).

| ID | Date | Composant | Gravité | Description | Cause | Correctif | Statut |
|---|---|---|---|---|---|---|---|
| INC-2026-12-10-01 | 10/12/2026 | `assets/css/app.css` | P1 | Depuis la publication du 09/12/2026 (PR #27), les blocs « Ma commune » sur plusieurs années, « en 5 chiffres » et « Votre intercommunalité » (et toutes les règles suivantes) n'étaient mis en forme que sur téléphone (< 620 px) : affichage brut sur ordinateur. | Accolade fermante du bloc `@media (max-width: 619px)` de « Dépenses publiques » perdue lors de la résolution du conflit de fusion (union des lignes) ; les tests e2e prenaient des captures sans contrôler ce cas. | Accolade rétablie ; test de non-régression `tests/unit/css.test.cjs` (accolades équilibrées, aucune règle imbriquée, règles clés hors de tout `@media`). | résolu |
