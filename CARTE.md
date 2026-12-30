# citoyen — carte du dossier

## Rôle

**C'est quoi.** Un site gratuit qui explique l'argent public avec des chiffres officiels : comptes de chaque commune, taxe foncière, dépenses publiques, TVA, d…<!--a-->

## Sous-dossiers

| Dossier | Rôle |
|---|---|
| [.github/](.github/CARTE.md) | Configuration GitHub (workflows, modèles de PR). |
| [assets/](assets/CARTE.md) | Ressources (images, sons, modèles, polices…). |
| [audit/](audit/CARTE.md) | Audits datés et leurs constats. |
| [data/](data/CARTE.md) | Données publiées avec le site : socle commun des communes, indicateurs nationaux, fiches de référence, registre des sources et journal de leurs versions. |
| [docs/](docs/CARTE.md) | Documents de travail : déclaration data.gouv.fr, études de faisabilité (pas des pages du site). |
| [scripts/](scripts/CARTE.md) | Scripts d'outillage : vérification, construction, publication, maintenance. |
| [tests/](tests/CARTE.md) | Tests automatisés. |

## Fichiers

| Fichier | Description |
|---|---|
| `.gitignore` | Fichiers que Git ignore<!--a--> |
| `.nojekyll` | Désactive Jekyll sur GitHub Pages : les fichiers sont servis tels quels<!--a--> |
| `404.html` | Page d’erreur servie par GitHub Pages pour toute adresse inconnue : liens absolus `/Citoyen/`, non indexée. |
| `AGENTS.md` | Consignes pour les assistants (ChatGPT, Codex, Claude…)<!--a--> |
| `AUDIT-TECHNIQUE.md` | Audit technique et fonctionnel — Information citoyenne<!--a--> |
| `AUDIT_FINALISATION.md` | Audit de finalisation (phase A, 08/12/2026) : état de l’existant, écarts, priorités P0 à P2 et efforts. |
| `CHANGELOG.md` | Évolutions du site<!--a--> |
| `CHANTIER-FINALISATION.md` | Chantier de finalisation (lancé le 09/12/2026) : plan du propriétaire, état connu et contraintes de lancement. |
| `CLAUDE.md` | Consignes de développement : mission, règles non négociables, contrôles avant publication, UX, direction visuelle, socle commun. |
| `ERROR_LOG.md` | Journal des incidents (une ligne par incident, skill `incident-triage`) ; aucune donnée personnelle. |
| `LICENSE` | Licence<!--a--> |
| `PLAN_ACTION_90_JOURS.md` | Pilotage commun des deux plateformes sur 90 jours (10/12/2026 au 09/03/2027) : feuille de route, indicateurs, règles, journal ; Pièces à l'appui y renvoie |
| `PLAN_EXECUTION.md` | Plan d’exécution de la finalisation : revue contradictoire, phases proposées, pré-requis et coûts. |
| `POCKY.md` | POCKY — Citoyen (30/12/2026)<!--a--> |
| `README.md` | Information citoyenne<!--a--> |
| `RUNBOOK_MAINTENANCE.md` | Procédures de maintenance : retour à la dernière version saine, mise à jour de chaque jeu de données, changement de millésime du socle. |
| `a-propos.html` | Page « À propos » : projet, méthode en bref, contact et presse, signaler une erreur (courriel, issues GitHub), mentions légales et données personnelles. |
| `carte.json` | Données JSON<!--a--> |
| `commune.html` | Page « Ma commune » : recherche, analyse détaillée de la commune (OFGL : plusieurs années, 5 chiffres à partager, intercommunalité) et comparaison avec la strate (DGFiP). |
| `depenses-publiques.html` | Page « Où vont 1 000 € d’argent public » : dépense publique 2025 par grande fonction (COFOG, INSEE), ramenée à 1 000 €, détails repliés, liens vers la dette et la taxe foncière. |
| `dette.html` | Page « Dette publique » : dette de Maastricht trimestrielle (INSEE) et sa répartition par administration. |
| `en-savoir-plus.html` | Page « En savoir plus » : données brutes, glossaire (57 définitions), méthode et limites actuelles. |
| `google4f0190cbdc2a66a9.html` | Fichier de vérification Google Search Console (fourni par Lucas, contenu imposé par Google, ne pas modifier ni supprimer). |
| `index.html` | Accueil : titre, recherche de commune, lien « Vérifier un chiffre entendu », bandeau de chiffres clés, trois grandes portes ; redirige les anciennes ancres de la page unique. |
| `package-lock.json` | Versions exactes des dépendances de test (Playwright), générées par npm ; ne pas modifier à la main. |
| `package.json` | Site statique Information citoyenne — tests uniquement (aucune étape de construction).<!--a--> |
| `sitemap.xml` | Plan du site : adresses canoniques absolues de toutes les pages publiques, à soumettre dans Search Console (contrôlé par `tests/unit/pages.test.cjs`). |
| `taxe-fonciere.html` | Page « Ma taxe foncière » : recherche, outil « Comprendre ma taxe foncière » et taux par bénéficiaire (DGFiP). |
| `tva.html` | Page « La TVA : ce que vous payez, où elle va » : principaux impôts 2025, calculateur, partage de 100 € de TVA (2024), quatre taux, qui la paie, TVA de 1995 à 2025 (INSEE, annexe au PLF 2026). |
| `verifier.html` | Page « Vérifier un chiffre entendu » : comparaison d’une affirmation à la donnée officielle, sans verdict. |

## Contenu décrit ici

Ces dossiers n'ont pas de carte à eux (fichier en trop interdit ou dépôt généré) : leur contenu est décrit ci-dessous.

| Élément | Description |
|---|---|
| `.claude/` | Configuration Claude Code du projet : socle suivi, outils du socle (skills, agent, protocole qualité) et configuration de la porte de qualité livraison-coordonnee. |
| `.claude/PROTOCOLE-QUALITE.md` | Protocole de qualité et de clôture du socle (v1.0, normatif, copié tel quel) : anomalies P0 à P3, décision VALIDÉ / VALIDÉ AVEC RÉSERVES / NON VALIDÉ. |
| `.claude/livraison.json` | Configuration stable de la porte livraison-coordonnee : règles de CLAUDE.md classées en revue humaine (écrite à la main). |
| `.claude/regles-livraison.json` | Règles de CLAUDE.md et leur couverture, générées par `livraison-coordonnee/scripts/regles.mjs` (ne pas modifier à la main). |
| `.claude/socle.json` | Version et modèle du socle STRUCTURE-PROJET suivis (modèle `plateforme-info`). |
| `.claude/agents/` | Sous-agents Claude Code : un fichier par rôle spécialisé.<!--a--> |
| `.claude/agents/security-reviewer.md` | Relecture de sécurité et de confidentialité d'un diff ou d'un projet avant fusion ou mise en ligne — secrets, injections et XSS, entrées non validées, autorisa…<!--a--> |
| `.claude/skills/` | Skills Claude Code : une fiche (SKILL.md) par geste, chargée au moment où elle sert.<!--a--> |
| `.claude/skills/cartographier/` | Skill : Tenir à jour la carte (CARTE.md) de chaque dossier du dépôt — rôle du dossier, sous-dossiers, fichiers décrits d'une ligne, liens parent et racine, arb…<!--a--> |
| `.claude/skills/cartographier/SKILL.md` | Tenir à jour la carte (CARTE.md) de chaque dossier du dépôt — rôle du dossier, sous-dossiers, fichiers décrits d'une ligne, liens parent et racine, arborescenc…<!--a--> |
| `.claude/skills/feed-structure/` | Skill : Reporter automatiquement dans le dépôt STRUCTURE-PROJET chaque nouvelle fonctionnalité, correction, contrôle, outil ou leçon réutilisable développé dan…<!--a--> |
| `.claude/skills/feed-structure/SKILL.md` | Reporter automatiquement dans le dépôt STRUCTURE-PROJET chaque nouvelle fonctionnalité, correction, contrôle, outil ou leçon réutilisable développé dans ce pro…<!--a--> |
| `.claude/skills/incident-triage/` | Skill : Diagnostiquer et corriger un incident sur n'importe quel projet issu d'un moule STRUCTURE-PROJET (fonctionnalité cassée, donnée erronée publiée, déploi…<!--a--> |
| `.claude/skills/incident-triage/SKILL.md` | Diagnostiquer et corriger un incident sur n'importe quel projet issu d'un moule STRUCTURE-PROJET (fonctionnalité cassée, donnée erronée publiée, déploiement en…<!--a--> |
| `.claude/skills/mise-a-jour-donnees/` | Skill : Mettre à jour un jeu de données du site Information citoyenne après une nouvelle publication officielle (XLSX INSEE de la dette, jeux OFGL ou DGFiP, mi…<!--a--> |
| `.claude/skills/mise-a-jour-donnees/SKILL.md` | Mettre à jour un jeu de données du site Information citoyenne après une nouvelle publication officielle (XLSX INSEE de la dette, jeux OFGL ou DGFiP, millésime…<!--a--> |
| `.claude/skills/pret-a-publier/` | Skill : Liste de contrôles à passer avant de publier une modification du site Information citoyenne (Pull Request vers main, donc mise en ligne par GitHub Page…<!--a--> |
| `.claude/skills/pret-a-publier/SKILL.md` | Liste de contrôles à passer avant de publier une modification du site Information citoyenne (Pull Request vers main, donc mise en ligne par GitHub Pages) — car…<!--a--> |

## Arborescence

- [.github/](.github/CARTE.md) — Configuration GitHub (workflows, modèles de PR).
  - [workflows/](.github/workflows/CARTE.md) — Workflows GitHub Actions : contrôles et publications automatiques.
- [assets/](assets/CARTE.md) — Ressources (images, sons, modèles, polices…).
  - [css/](assets/css/CARTE.md) — Feuilles de style.
  - [fonts/](assets/fonts/CARTE.md) — Polices auto-hébergées de la direction « La planche » (sous-ensemble latin, licence SIL OFL 1.1) : aucun service tiers.
  - [img/](assets/img/CARTE.md) — Ressources « img » (modèles, textures, sons…) avec leur licence.
    - [blasons/](assets/img/blasons/CARTE.md) — Blasons officiels des départements et des régions (WebP 160 px, depuis Wikimedia Commons) : repli quand une commune n’a pas de blason référencé sur Wikidata ;…
    - [regions/](assets/img/regions/CARTE.md) — Photos libres de Wikimedia Commons, une par région (code INSEE de la région), affichées en fond de l’accueil quand une commune de la région est choisie ; crédi…
  - [js/](assets/js/CARTE.md) — Scripts exécutés dans le navigateur.
- [audit/](audit/CARTE.md) — Audits datés et leurs constats.
  - [captures/](audit/captures/CARTE.md) — Captures d'écran (preuves visuelles).
- [data/](data/CARTE.md) — Données publiées avec le site : socle commun des communes, indicateurs nationaux, fiches de référence, registre des sources et journal de leurs versions.
- [docs/](docs/CARTE.md) — Documents de travail : déclaration data.gouv.fr, études de faisabilité (pas des pages du site).
  - [archive/](docs/archive/CARTE.md) — Anciennes versions des documents remplacés, avec leur date.
  - [comparateur/](docs/comparateur/CARTE.md) — Conception et préparation du comparateur « Ce qui se dit, ce que disent les chiffres » : livrables de la mission 0 (10/12/2026) et liste des descripteurs à val…
- [scripts/](scripts/CARTE.md) — Scripts d'outillage : vérification, construction, publication, maintenance.
  - [socle/](scripts/socle/CARTE.md) — Construction du socle de données : fiches communes (fiche-commune.cjs) et assemblage (construire-socle.py).
- [tests/](tests/CARTE.md) — Tests automatisés.
  - [e2e/](tests/e2e/CARTE.md) — Tests de bout en bout dans un vrai navigateur.
  - [fixtures/](tests/fixtures/CARTE.md) — Jeux de données de test (fixtures).
  - [unit/](tests/unit/CARTE.md) — Tests unitaires (fonctions pures).

<!-- carte:fin — généré par carte.mjs (STRUCTURE-PROJET/04-outillage/carte). Écrire à la main : le texte de « Rôle » et la colonne Description ; ne pas toucher au reste (recalculé). -->
