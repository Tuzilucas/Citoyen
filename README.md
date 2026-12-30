# Information citoyenne

**C'est quoi.** Un site gratuit qui explique l'argent public avec des chiffres officiels : comptes de chaque commune, taxe
foncière, dépenses publiques, TVA, dette. Chaque chiffre a sa source, sa date et ses limites.

**Pour qui.** Tous les habitants, sans connaissance des finances publiques.

**Le site : https://tuzilucas.github.io/Citoyen/**

## État au 30/12/2026

En ligne et identique à la branche `main` (vérifié ce jour : page d'accueil comparée, neuf pages qui répondent). Dernière
évolution du site : 17/12/2026. Pas de numéro de version ni de release : chaque fusion dans `main` met le site à jour.

| Page | Ce qu'on y trouve |
|---|---|
| [Ma commune](https://tuzilucas.github.io/Citoyen/commune.html) | Comptes sur plusieurs années, comparaison, rapport à enregistrer en PDF |
| [Ma taxe foncière](https://tuzilucas.github.io/Citoyen/taxe-fonciere.html) | Où va l'argent, pourquoi l'impôt change |
| [Dépenses publiques](https://tuzilucas.github.io/Citoyen/depenses-publiques.html) | Où vont 1 000 € d'argent public |
| [TVA](https://tuzilucas.github.io/Citoyen/tva.html) | Combien on en paie, où elle va |
| [Dette publique](https://tuzilucas.github.io/Citoyen/dette.html) | Montant (deuxième trimestre 2026) et répartition |
| [Vérifier un chiffre](https://tuzilucas.github.io/Citoyen/verifier.html) | Confronter un chiffre entendu aux données |
| [En savoir plus](https://tuzilucas.github.io/Citoyen/en-savoir-plus.html), [À propos](https://tuzilucas.github.io/Citoyen/a-propos.html) | Données, glossaire, méthode, contact, mentions légales |

Détail : [docs/ETAT.md](docs/ETAT.md).

## État réel / écarts connus

- **L'ancienne présentation disait que le site en ligne et l'accès aux comptes des communes n'étaient pas vérifiés.** Les
  deux l'ont été le 22/10/2026 (`AUDIT-TECHNIQUE.md`, section V).
- **Le comparateur « discours et chiffres » n'est visible nulle part** : données prêtes depuis le 10/12/2026, aucune page.
- **Le plan de 90 jours a pris du retard sur le papier** : la mise à jour de la documentation, prévue à partir du 25/12/2026,
  y est encore « à faire ».
- Plusieurs documents à la racine sont des photos d'octobre et de début décembre, pas l'état actuel (voir plus bas).
- `CLAUDE.md` parle de huit pages : il y en a neuf avec l'accueil, plus la page d'erreur.
- Les essais utilisent des réponses simulées : ils vérifient le site, pas l'exactitude des services officiels.

## Lancer et vérifier

Rien à installer pour visiter le site. Pour y travailler, avec Node 22 :

- `python3 -m http.server`, puis ouvrir l'adresse affichée : le site en local.
- `npm run test:unit` : essais des calculs et des données.
- `npm install`, `npx playwright install chromium`, puis `npm run test:e2e` : parcours dans un navigateur, de 320 à 1440 px.
- `npm run check` : cartes des dossiers à jour.

## Tests

Les quatre commandes ci-dessus. GitHub les relance sur chaque demande de fusion, jamais à chaque envoi. Dernière exécution :
17/12/2026, réussie.

## Services autorisés par les pages

Chaque page n'accepte que les services listés dans sa règle de sécurité (« CSP ») : la liste et la façon de l'étendre sont
dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), section 3.

## Structure et documents

| Où | Rôle |
|---|---|
| `*.html`, `assets/` | Les pages et leur habillage |
| `data/` | Chiffres publiés ; sources dans `sources.json` ; historique dans [JOURNAL.md](data/JOURNAL.md) |
| `scripts/`, `tests/` | Fabrication des données, essais |
| [CARTE.md](CARTE.md) | Carte complète des dossiers |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Fonctionnement de chaque page et règles de calcul |
| [RUNBOOK_MAINTENANCE.md](RUNBOOK_MAINTENANCE.md) | Mettre à jour une donnée, revenir en arrière |
| [PLAN_ACTION_90_JOURS.md](PLAN_ACTION_90_JOURS.md) | Le plan en cours, jusqu'au 09/03/2027 |
| [ERROR_LOG.md](ERROR_LOG.md), [CHANGELOG.md](CHANGELOG.md) | Incidents ; évolutions du site |
| [docs/comparateur/](docs/comparateur/) | Conception du comparateur |
| [CLAUDE.md](CLAUDE.md), [AGENTS.md](AGENTS.md), [POCKY.md](POCKY.md) | Règles et résumé pour les assistants |

**Documents d'histoire, à ne pas prendre pour l'état actuel** : `AUDIT-TECHNIQUE.md` et `audit/` (22/10/2026),
`AUDIT_FINALISATION.md`, `CHANTIER-FINALISATION.md` et `PLAN_EXECUTION.md` (08 et 09/12/2026).

## Sites proches

[Pièces à l'appui](https://github.com/Tuzilucas/FRANCE_2027) (présidentielle 2027) et
[Toutes proportions gardées](https://github.com/Tuzilucas/Toutes-proportions-gard-es-) (santé, sécurité, accidents).

## Prochaines étapes

Celles du [plan de 90 jours](PLAN_ACTION_90_JOURS.md) : contrôler le site sur plusieurs téléphones et navigateurs, puis le faire
connaître. Pas de nouvelle fonction sans besoin démontré.

## Licence

Tous droits réservés ([LICENSE](LICENSE)). Les données publiques, polices, photos et blasons gardent leurs propres licences.
