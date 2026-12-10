# Plan d'action 90 jours : Information citoyenne et Pièces à l'appui

Document central de pilotage des deux plateformes (décision de Lucas du 10/12/2026). Le dépôt de Pièces à l'appui
(`Tuzilucas/FRANCE_2027-code-source`) renvoie ici. Mettre à jour la colonne « État » et le journal à chaque étape.

- **Objectif** : passer de deux projets développés à deux plateformes fiables, reconnues et utilisées.
- **Période** : du 10/12/2026 (jour 1) au 09/03/2027 (jour 90). Priorité : stabiliser avant d'ajouter.
- **Décision stratégique** : consolidation et valorisation. Pas de troisième projet, pas de refonte générale, pas de
  course aux fonctionnalités.
- **Mesure du succès** : fiabilité, utilisation et reconnaissance des deux plateformes.

| | Information citoyenne | Pièces à l'appui |
|---|---|---|
| Site | https://tuzilucas.github.io/Citoyen/ | https://tuzilucas.github.io/FRANCE_2027/ |
| Code | `Tuzilucas/Citoyen` (public) | `Tuzilucas/FRANCE_2027-code-source` (privé) ; publication `Tuzilucas/FRANCE_2027` |
| Audience | GoatCounter `citoyen-info` (depuis le 10/12/2026) | GoatCounter `observatoire2027` |
| Données ouvertes | Réutilisation data.gouv.fr à déclarer (`docs/DATAGOUV-REUTILISATION.md`) | Jeu déposé le 07/12/2026 sur data.gouv.fr |

## 1. Feuille de route

Responsable : **L** = Lucas, **C** = assistant (Claude ou autre), **J** = juriste. État : à faire, en cours, fait.

### Phase 1 : sécurisation (P0, jours 1 à 15, du 10/12 au 24/12/2026)

| Action | Information citoyenne | Pièces à l'appui | Resp. | État |
|---|---|---|---|---|
| Audit fonctionnel complet | Parcours de chaque page (recherche, calculateurs, rapport, partage) | Parcours de chaque page | C | à faire |
| Vérifier calculs et données | Chaque nombre écrit dans les pages est recensé avec sa source et vérifié par un test (`tests/unit/valeurs-publiees.test.cjs`) ; frais de gestion BOFiP inscrits au registre | — | C | fait (10/12) |
| Contrôler propositions et justificatifs | — | 2 555 propositions publiées, toutes avec un justificatif qui renvoie à une adresse (aucun lien absent des données) ; 13 relues à la main | C, L | mesuré |
| Synchroniser site et données ouvertes | Données de la page = fichiers `data/` | Site = jeu data.gouv.fr | C | à faire |
| Vérifier automatisations et alertes | Sentinelle (signalements attendus après le 03/01/2027) | Collectes planifiées, alertes (KI-010 : arrêt après 60 jours sans activité) | C, L | à faire |
| Relecture juridique | Mentions légales | `docs/PRIVACY_AND_LEGAL_REVIEW.md` (présomption d'innocence, diffamation, droit de réponse, RGPD art. 9 et 10). **Anomalie P1** : 10 procédures sur 38 et 30 étapes sur 77 publiées sur un seul média, sans document officiel, alors que la règle 4 de `docs/JUDICIAL_POLICY.md` demande une corroboration pour toute information grave (liste : `docs/KNOWN_ISSUES.md`, KI-022) | J, L | décision de Lucas attendue |
| Corriger les anomalies avérées seulement | `ERROR_LOG.md` | `ERROR_LOG.md`, `docs/KNOWN_ISSUES.md` | C | en continu |

### Phase 2 : stabilisation (P1, jours 16 à 30, du 25/12/2026 au 08/01/2027)

| Action | Resp. | État |
|---|---|---|
| Actualiser les documentations techniques (README, RUNBOOK, cartes) | C | à faire |
| Vérifier mobiles et navigateurs (Chrome, Firefox, Safari ; 320 à 1440 px) | C, L | à faire |
| Tester les parcours utilisateurs principaux | C | à faire |
| Uniformiser les identités visuelles des deux sites | C, L | à faire |
| Vérifier mentions légales et politiques de confidentialité | L, J | à faire |
| Mettre en place le tableau de bord de suivi (section 2) | C | fait (ce document) |

### Phase 3 : visibilité (P2, jours 31 à 60, du 09/01 au 07/02/2027)

| Action | Resp. | État |
|---|---|---|
| Optimiser Google Search Console (couverture, erreurs, sitemaps) | L, C | à faire |
| Améliorer le maillage entre les deux sites (liens par thème) | C | à faire |
| Publier des contenus pédagogiques | C, L | à faire |
| Présenter les projets à des journalistes (`docs/PRESS_KIT.md`, `docs/NOTE_PRESSE.md` de Pièces à l'appui) | L | à faire |
| Contacter chercheurs et associations | L | à faire |
| Développer les réutilisations des données ouvertes (déclarer Information citoyenne sur data.gouv.fr) | L | à faire |

### Phase 4 : développement (P3, jours 61 à 90, du 08/02 au 09/03/2027)

| Action | Resp. | État |
|---|---|---|
| Analyser les statistiques de fréquentation | L, C | à faire |
| Identifier les fonctionnalités réellement utilisées | C | à faire |
| Recueillir des retours utilisateurs | L | à faire |
| Prioriser les améliorations selon leur impact | L, C | à faire |
| Construire une stratégie de développement 2027 | L | à faire |

Idées notées pour la phase 4, à ne lancer que si un besoin utilisateur est démontré : chiffres « dans la vraie
vie » (par habitant, par jour), comparaison européenne (Eurostat, joignable le 10/12/2026), démographie et dette,
lien par thème vers les propositions des candidats (Pièces à l'appui), décisions du Parlement et chiffres,
participations de l'État (privatisations, nationalisations).

## 2. Tableau de pilotage

Une valeur n'est inscrite que mesurée, avec sa date et sa preuve. Tant qu'elle ne l'est pas : « à mesurer ».

| KPI | Cible | Information citoyenne | Pièces à l'appui | Mesuré le |
|---|---|---|---|---|
| Valeurs publiées contrôlées | 100 % | 100 % des nombres écrits dans les pages recensés et testés (TVA 58/58 et dépenses rapprochées du fichier officiel ; dette, revalorisation, frais de gestion) ; comptes communaux lus en direct (OFGL, DGFiP) avec contrôle de format | sans objet (données textuelles) | 10/12/2026 |
| Propositions avec justificatifs | 100 % | sans objet | 100 % (2 555/2 555 ; 13 relues à la main) | 10/12/2026 |
| Procédures judiciaires relues | 100 % | sans objet | statut « corroboré » : 9/38 procédures, 7/77 étapes ; au moins deux médias ou un document officiel : 28/38 et 47/77 | 10/12/2026 |
| Collectes en erreur détectées | 100 % | à mesurer (sentinelle) | à mesurer | |
| Synchronisation des publications | 100 % | à mesurer | à mesurer | |
| Anomalies bloquantes | 0 | 0 connue (tests : 334 réussis le 10/12/2026) | à mesurer | |
| Corrections historisées | 100 % | `ERROR_LOG.md` | `ERROR_LOG.md` | |
| Statistiques d'audience | suivi hebdomadaire | relevé à faire chaque lundi | relevé à faire chaque lundi | |

## 3. Règles de gestion du projet

- Aucun nouveau module sans besoin utilisateur démontré.
- Aucun développement sans anomalie, objectif ou bénéfice identifié.
- Toute donnée publiée doit être traçable.
- Toute modification doit être testée avant publication.
- Une documentation actualisée doit accompagner chaque évolution importante.
- Ne jamais sacrifier la neutralité à la visibilité.
- Réserver du temps à la diffusion, pas uniquement au développement.

## 4. Répartition du temps

| Activité | Temps |
|---|---|
| Fiabilité et qualité | 40 % |
| Stabilisation technique | 20 % |
| Référencement et diffusion | 25 % |
| Pilotage et analyse | 15 % |

## 5. Journal

| Date | Phase | Fait | Preuve |
|---|---|---|---|
| 10/12/2026 | — | Plan adopté par Lucas ; document central créé. | ce fichier |
| 10/12/2026 | 1 | Information citoyenne : contrôle de toutes les valeurs écrites dans les pages ; source BOFiP des frais de gestion inscrite. Pièces à l'appui : justificatifs mesurés (100 %) ; procédures sur un seul média relevées (KI-022), décision de Lucas attendue. | `tests/unit/valeurs-publiees.test.cjs`, `data/sources.json`, `docs/KNOWN_ISSUES.md` de Pièces à l'appui |
| 10/12/2026 | avant le plan | Information citoyenne : recherche par nom ou code postal (INC-2026-12-10-02), rapport PDF, lecture en fiches, partage (PR #31) ; page TVA (PR #28) ; compteur `citoyen-info` (PR #29). | PR #28, #29, #31 |
