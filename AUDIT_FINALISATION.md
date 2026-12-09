# Audit de finalisation — Information citoyenne (phase A)

> Cadrage : `CHANTIER-FINALISATION.md` (branche `claude/cadrage-finalisation-2026-12-08`, PR #18, non fusionnée au
> 08/12/2026). Audit en lecture seule : aucun code ni aucune donnée modifiés.

## Avancement

| Partie | État |
|---|---|
| Vérification rapide de l'existant déclaré opérationnel | Fait (08/12/2026) |
| §1 Architecture, CI, tests | Fait |
| §2 Données, sources, scripts, traçabilité | Fait |
| §3 Notions financières | Fait |
| §4 SEO, partage, contact, mesure | Fait |
| §5 Sécurité, accessibilité, performance | Fait |
| §6 Liste P0 / P1 / P2 et efforts | Fait |
| `PLAN_EXECUTION.md` (revue contradictoire incluse) | Fait |
| Commit, push, Pull Request | **Bloqué** : la session du 08/12/2026 n'avait pas d'accès en écriture au dépôt (push et API GitHub refusés en 403, pas d'outil `add_repo`). Commit local seulement. |
| Phases B à G | Non commencées : attendent l'accord de Lucas. |

Méthode : 2 agents (données et finances publiques ; UX, SEO, partage et sécurité) et une vérification directe par
l'orchestrateur. Aucune recherche web. Le dépôt de Pièces à l'appui n'est public que sur sa branche `gh-pages` (site
publié) : son code source, ses workflows et ses skills n'ont pas pu être audités.

Classement : **OK** = déjà opérationnel ; **INCOMPLET** ; **ABSENT** ; **À VÉRIFIER**.
Effort : S < 2 h ; M = ½ à 1 j ; L > 1 j.

---

## 0. Vérification rapide de l'existant (note d'en-tête du cadrage)

| Élément déclaré opérationnel | Constat du 08/12/2026 | État |
|---|---|---|
| 6 pages, direction « Le panneau », anciennes ancres redirigées | Présentes ; redirections testées (`NAV-REDIRECT`) | OK |
| Registre `data/sources.json` | 11 sources, `license_checked_on` = 2026-12-07 ; Ville de Fameck « non établie » | OK (mais voir §2 : ne reflète pas toutes les API appelées) |
| Dette nationale rapprochée du XLSX INSEE | Empreinte SHA-256 consignée, 12/12 observations | OK |
| Composition T2 2026 | Non rapprochée, et la page le dit (`dette.html:117`) | INCOMPLET (connu) |
| Fiches communes : statut, limites, dates | `indicatorQuality` (`assets/js/citoyen-lib.js:362`) | OK |
| Tests | `npm run test:unit` : 99/99 ; `npm run test:e2e` : 204 contrôles, 0 échec (exécutés localement ce jour, Node 22, Playwright 1.63) | OK |
| CI `tests.yml` | Sur PR et à la main, `permissions: contents: read`, `ubuntu-24.04` | OK (état des runs GitHub non consulté : API inaccessible) |
| `npm run check` (cartes) | **Échoue sur un clone nommé `Citoyen`** : le titre de `CARTE.md` reprend le nom du dossier (`citoyen` / `Citoyen`). Seule différence. | INCOMPLET (P2, S) |
| Outils du socle | `.claude/skills/{cartographier,feed-structure,incident-triage}`, agent `security-reviewer`, `PROTOCOLE-QUALITE.md`, `ERROR_LOG.md` (vide) | OK |
| Porte `livraison-coordonnee` | Non relancée (script hors de ce dépôt) | À VÉRIFIER |
| Site en ligne | Non consulté depuis l'environnement d'audit | À VÉRIFIER |

## 1. Architecture, CI, hébergement, reprise

- Site statique sans build, GitHub Pages, aucun backend ni secret. **OK.**
- Un seul workflow (tests sur PR). Aucune tâche planifiée, aucune alerte. **ABSENT** (sentinelle, réconciliation,
  alertes : voir plan).
- Procédure de reprise / retour à la dernière version saine : uniquement l'historique Git ; aucun runbook. **ABSENT.**
- Gestion d'incident : skill `incident-triage` + `ERROR_LOG.md`. **OK.**

## 2. Données, sources, scripts, traçabilité

Inventaire :

| Jeu | Source | Référence | Collecte | Mise à jour |
|---|---|---|---|---|
| `data/indicators/dette-publique-france.json` | INSEE (XLSX) | T2 2026 (publié le 29/09/2026) | 07/12/2026 | À la main |
| `data/indicators/dette-publique-composition-2026-T2.json` | INSEE, Informations rapides | T2 2026 | 22/10/2026 | À la main |
| `data/entities.json`, `data/entities/` | COG INSEE 2026, DGCL 2026, geo.api.gouv.fr | 01/01/2026 | 23/10/2026 | `scripts/socle/construire-socle.py` |
| `data/communes/finances/*.json` (3 fiches) | API OFGL | exercice 2025 | 23/10/2026 | `fiche-commune.cjs` ; références de test, non lues par le site |
| Comptes OFGL, taux et comptes DGFiP | API en direct depuis le navigateur | exercice le plus récent servi | à chaque affichage | automatique |

Constats :
- Fréquence de publication des sources : **non documentée** pour tous les jeux. ABSENT — P1, S.
- Registre décalé de l'usage réel : URL d'API OFGL à `null` ; source DGFiP 2025 marquée « fichier non récupéré »
  alors que le site appelle `data.economie.gouv.fr` en direct (`citoyen-lib.js:177`). INCOMPLET — P1, S.
- Socle : pas d'empreinte des fichiers COG/DGCL (`file_sha256: null`), cache réutilisé sans avertissement
  (`construire-socle.py:54`), millésime 2026 en dur, aucun seuil bloquant (nombre de communes, champs vides).
  INCOMPLET — P1, S.
- `verification_status: "verified_from_insee_cog_2026"` et `verification_date = TODAY` : une ingestion automatique
  est présentée comme une vérification, et la sortie change à chaque exécution. INCOMPLET — P2, S.
- Sentinelle de nouvelles publications : ABSENTE — P1, M.
- Changement de schéma d'API (agrégat OFGL ou champ DGFiP renommé) : toutes les lignes passent à « Non disponible »
  **sans alerte** (`citoyen-lib.js:233,402`). INCOMPLET — P1, S.
- Panne d'API : délais, nouvel essai OFGL, messages explicites, recherche de repli locale (`app.js:269,282-288`). OK.
- Journal des versions de données : historique Git seulement. ABSENT — P2, S.
- `data/CARTE.md` décrit `sources.json` comme « Identité officielle… de Fameck » (description automatique fausse).
  P2, S.

## 3. Notions financières

Aucun chiffre faux identifié dans le dépôt. Points à traiter :
- **Règle de `CLAUDE.md` en tension** : « ne pas afficher de chiffre financier comme réel avant validation humaine »,
  alors que 34 875 fiches sont affichées en direct avec la mention « non vérifié à la main ». **Décision écrite de
  Lucas nécessaire.** P1, S.
- **Fonds de roulement** : le glossaire définit la *variation* annuelle, un flux (`en-savoir-plus.html:127`), alors
  que le site affiche l'agrégat OFGL « Fonds de roulement » (`app.js:649`). Confirmé par l'orchestrateur. À vérifier
  contre la documentation OFGL. P1, S.
- **Trois populations** (DGCL 2026, `ptot` OFGL de l'exercice, `pop1` DGFiP), la colonne « Population » ne dit pas
  laquelle. P1, S.
- Annuité de la dette : glossaire (capital + intérêts) et limite de l'indicateur (« vérifiez ce que ce total
  comprend ») à mettre d'accord. P2, S.
- Fraction de TVA citée parmi les impôts « avec taux voté » (`commune.html:97`), alors qu'elle n'en a pas. P2, S.
- Date de relecture périmée : « valeurs relues le 22 octobre 2026 » (`dette.html:63`), alors que le rapprochement
  XLSX date du 07/12/2026 (`dette.html:86`). Confirmé. P2, S.
- Affirmations à sourcer : « formule de la DGCL » sans lien (`en-savoir-plus.html:105,119,145`) ; frais de gestion de
  8 % de la TASA présents dans le code (`taxe-fonciere.js:11,34`) mais absents de la page. P2, S.
- Correct : stock et flux pour la dette, euros courants, budget principal et annexes, part commune et EPCI, comptes
  exécutés, contrôle d'année de l'avis de taxe foncière.

## 4. SEO, partage, contact, mesure

| Point | État | Priorité |
|---|---|---|
| Titre, description, canonical, `lang`, Open Graph et Twitter sur les 6 pages | OK | — |
| Image d'aperçu : une seule pour les 6 pages | INCOMPLET | P2, S |
| `sitemap.xml` (soumissible sur une propriété Search Console à préfixe `https://tuzilucas.github.io/Citoyen/`) | ABSENT | P1, S |
| `robots.txt` | Inutile sous `/Citoyen/` (raisonnement du README juste) ; README.md:40 à clarifier pour le sitemap | P2, S |
| Vérification Search Console | ABSENT (Pièces à l'appui en a une, par fichier) | P1, S + accès Lucas |
| JSON-LD, `404.html` | ABSENT | P2, S |
| Mesure d'audience | ABSENT (Pièces à l'appui utilise GoatCounter, sans cookie) | P1, S + décision Lucas |
| Contact, presse, signaler une erreur | ABSENT : aucun `mailto`, aucun lien vers les issues | P1, S + adresse à fournir |
| Mentions légales, éditeur | ABSENT | P1, S |
| Liens avec Pièces à l'appui | OK dans les deux sens (bandeau, menu, pied ; Pièces à l'appui renvoie vers `/Citoyen/` et `#communes`) | — |
| Boutons de partage, liens partageables | Lien `?commune=<INSEE>` partageable : OK ; pas de bouton de partage | P2, S |

Adresse affichée publiquement par Pièces à l'appui (pages presse, corrections, mentions légales) :
`france.2027.contact@gmail.com`. Elle n'est **pas** dans le dépôt Citoyen ; la réutiliser demande l'accord de Lucas.

## 5. Sécurité, accessibilité, performance, vulgarisation

- Aucune injection HTML : pas d'`innerHTML` dans `assets/js`, données d'API passées par `textContent`. OK.
- Aucun secret ; une seule dépendance (Playwright, développement). OK.
- CSP absente (possible en `<meta>`). P2, S.
- `alt` présent sur toutes les images ; contrastes et cibles de 44 px testés à 320 px en clair et sombre. OK.
- Poids : HTML de 8 à 32 Ko, JS 212 Ko, CSS 65 Ko, polices 144 Ko ; `recherche.json` (1,4 Mo) chargé au premier focus.
  Core Web Vitals réels : À VÉRIFIER (après mise en ligne de la mesure ou via Search Console).
- Vulgarisation : solide (stock et flux, moyenne de strate, « ce que ce chiffre ne dit pas »). Lacunes : bandeau de
  l'accueil sans source ni « stock » (P2, S) ; option « Budget de l'Éducation nationale » de `verifier.html` sans
  série (P2, S).

## 6. Liste priorisée

**P0** (chiffre faux, risque juridique) : **aucun constaté.**

**P1** (nécessaire pour finaliser)
| # | Action | Effort | Dépend de |
|---|---|---|---|
| 1 | Décision écrite sur l'affichage en direct non vérifié à la main (règle de `CLAUDE.md`) | S | Lucas |
| 2 | Fonds de roulement : glossaire aligné sur l'agrégat affiché | S | Doc OFGL |
| 3 | Préciser la population utilisée dans chaque ratio et colonne | S | — |
| 4 | Alerte « format inattendu » si l'API répond sans agrégat connu | S | — |
| 5 | Registre : URL réellement appelées, fréquence de publication, dernière version | S | — |
| 6 | Socle : empreintes, seuils bloquants, procédure de changement de millésime | S | — |
| 7 | Sentinelle légère (script déterministe, planifiée rarement) | M | 5 |
| 8 | `sitemap.xml` + vérification Search Console | S | Accès Lucas |
| 9 | Page « À propos, contact, presse, signaler une erreur » + mentions légales | S | Adresse fournie par Lucas |
| 10 | Mesure d'audience sans cookie | S | Choix de Lucas |
| 11 | Composition T2 2026 rapprochée de son XLSX | S | — |

**P2** (confort) : `npm run check` indépendant du nom de dossier ; `verification_status` et date du socle ;
journal des versions ; dates et notions de §3 (annuité, TVA, date de relecture, sources DGCL, TASA) ; image d'aperçu
par page ; JSON-LD ; `404.html` ; CSP ; boutons de partage ; README.md:40 ; `data/CARTE.md` ; bandeau de l'accueil ;
option « Éducation nationale ».

Effort total estimé : P1 ≈ 3 à 4 jours de travail assisté ; P2 ≈ 1,5 jour.
