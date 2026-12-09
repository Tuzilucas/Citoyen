# Plan d'exécution — finalisation d'Information citoyenne

> Réécrit le 08/12/2026 à partir de l'audit (`AUDIT_FINALISATION.md`) et du dépôt réel. **Rien n'est lancé** :
> chaque phase attend l'accord explicite de Lucas.

## Revue contradictoire (résumé)

Deux analyses séparées : données et finances publiques ; UX, SEO, partage et sécurité. L'orchestrateur a revérifié
les constats les plus lourds (fonds de roulement, date de relecture de la dette, tests).

- **Retenu** : les corrections de notions (fonds de roulement, populations), l'alerte de changement de schéma, un
  registre fidèle aux API réellement appelées, le sitemap, le contact et les mentions légales. Ces points sont courts
  et touchent directement l'exactitude ou la confiance.
- **Réduit** :
  - *Sentinelle quotidienne et réconciliation hebdomadaire* : disproportionnées. La dette est trimestrielle, le
    socle annuel, et les comptes OFGL et DGFiP sont lus en direct par le navigateur, donc déjà à jour. Proposé : un
    script déterministe `sentinelle` (empreinte du XLSX INSEE, date des jeux OFGL et DGFiP, millésime du COG) lancé
    à la main ou par un workflow **mensuel** très court, qui ouvre une issue en cas de changement. Pas de publication
    automatique : les données publiées dans le dépôt sont rares et passent par une PR relue.
  - *Sept skills et un orchestrateur* : trop pour ce dépôt. Proposé : deux skills au plus (`mise-a-jour-donnees`, qui
    couvre sources, mise à jour et validation ; `pret-a-publier`), plus le runbook.
- **Écarté pour l'instant** :
  - JSON-LD au-delà de `WebSite` ;
  - une image d'aperçu par commune ;
  - un compteur public ;
  - eau, gaz et électricité.
- **Point de vigilance relevé par la contre-expertise** : la règle « pas de chiffre réel avant validation humaine »
  est en tension avec l'affichage en direct de 34 875 communes. Ce n'est pas un défaut technique mais une décision à
  écrire noir sur blanc.

## Décisions de Lucas (09/12/2026)

1. Affichage en direct : les données des sources officielles fiables sont considérées comme fiables ; pas de contrôle
   manuel commune par commune. Règle de `CLAUDE.md` complétée en ce sens. Le P1 n° 1 est réglé.
2. Contact : réutiliser `france.2027.contact@gmail.com` (phase F).
3. Mesure d'audience : GoatCounter, sans cookie, comme Pièces à l'appui (phase E).
4. Search Console : plus tard ; le fichier de vérification sera fourni par Lucas.
5. Sentinelle : accord pour un workflow mensuel qui ouvre une issue en cas de changement (phase B3).

Les phases restent à lancer sur demande de Lucas.

## Phases proposées

| Phase | Contenu | Effort | Pré-requis Lucas |
|---|---|---|---|
| **B1 — Exactitude** | P1 n° 2, 3, 4, 11 ; P2 de notions (annuité, TVA, date de relecture, sources DGCL, TASA) | ~1 j | Décision n° 1 (affichage en direct) |
| **B2 — Registre et socle** | P1 n° 5, 6 ; `RUNBOOK_MAINTENANCE.md` (procédure de reprise, changement de millésime) | ~1 j | — |
| **B3 — Sentinelle** | P1 n° 7 : script testé, workflow mensuel avec issue en cas de changement | ½–1 j | Accord sur 1 workflow planifié (quota Actions) |
| **E — Référencement et mesure** | `sitemap.xml`, fichier de vérification Search Console, `404.html`, mesure d'audience sans cookie | ½ j | Accès Search Console (fichier de vérification fourni par Lucas) ; choix de l'outil de mesure (GoatCounter comme Pièces à l'appui ?) |
| **F — Contact et confiance** | Page « À propos, contact, presse, signaler une erreur » ; mentions légales ; boutons de partage discrets | ½ j | Adresse de contact (réutiliser `france.2027.contact@gmail.com` ou autre) ; éditeur à nommer dans les mentions légales |
| **C — Outils** | 2 skills + runbook documentés | ½ j | Après B |
| **D2 — Carburants** | Étude de faisabilité seulement (sources publiques, licences), décision « livrer ou écarter » | ½ j d'étude | Feu vert sur le sujet |
| **G — data.gouv.fr** | Recommandation : fiche de **réutilisation** référençant les jeux sources (le site ne produit pas de jeu dérivé autonome à ce stade) | S | Compte data.gouv.fr de Lucas |

Ordre recommandé : B1 → F → E → B2 → B3 → C, puis D2 et G si Lucas le souhaite. Chaque phase se fait sur sa branche,
avec sa PR, avec `npm run check` et `npm test` au vert.

Coût total estimé : environ 4 à 5 jours de travail assisté pour B à F (P1 et l'essentiel de P2), plus ½ jour par sujet
optionnel.

## Critères d'arrêt

Ce sont ceux du §10 du cadrage, avec deux précisions :
- « sentinelle opérationnelle » = un run mensuel réel a ouvert ou non une issue, avec le journal consulté ;
- « Search Console opérationnelle » = propriété vérifiée et sitemap soumis par Lucas (action manuelle).

## Bilan d'exécution (09/12/2026)

Phases B1, B2, B3, C, E et F faites sur une seule branche, publiées en une seule PR (économie de minutes Actions).
Contrôles exécutés sur la branche finale : `npm run check` (17 cartes à jour), `npm run test:unit` 131/131,
`npm run test:e2e` 254 contrôles, 0 échec ; `livraison-coordonnee` (`valider.mjs`, 1.8.3) : PASS.

Reste à faire par Lucas (actions manuelles ou décisions) :
- visa de publication de la composition de la dette T2 2026 (rapprochée automatiquement : 13 valeurs sur 13) ;
- Search Console : fichier de vérification publié le 09/12/2026 ; reste à cliquer sur « Valider » et à soumettre `sitemap.xml` ;
- premier run réel de la sentinelle (le 3 du mois, ou à la main) : seul moyen de constater l'ouverture d'issue ;
- D2 (carburants) et G (data.gouv.fr) : non lancés, optionnels.

Licence de geo.api.gouv.fr : recherchée le 09/12/2026 (fiche data.gouv.fr, documentation, dépôt du code) ; aucune
licence nommée pour les données, d'où le statut « Non établi » détaillé dans `data/sources.json`.

Limites connues : une seule image d'aperçu pour toutes les pages (règle de `CLAUDE.md`) ; GoatCounter reçoit aussi `?commune=<INSEE>` ;
liens vers les pages budgétaires de l'Éducation nationale non ajoutés (sites inaccessibles depuis l'environnement).
