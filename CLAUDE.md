# Information citoyenne (dépôt Citoyen) — consignes de développement

## Mission
Construire un observatoire citoyen des finances publiques, neutre, gratuit, traçable et extensible. Le prototype a commencé par Fameck (Moselle) ; la fiche de Fameck sert désormais de modèle à chacune des 34 875 communes de France (socle commun INSEE et DGCL au 1er janvier 2026), et le site doit pouvoir couvrir d'autres entités publiques.

Depuis le 23 octobre 2026, ce dépôt public est le dépôt vivant du projet ; le dépôt privé Information-citoyenne (prototype de départ et documentation de méthode) est figé.

## Règles non négociables
- Ne jamais inventer chiffres, sources, URL, licences, dates ou données.
- Une donnée absente n'est jamais remplacée par zéro.
- Ne pas afficher de chiffre financier comme réel avant validation humaine contre sa source. Exception décidée par Lucas
  le 09/12/2026 : les données lues en direct depuis une source officielle fiable (OFGL, DGFiP, INSEE) sont considérées
  comme fiables et s'affichent sans contrôle manuel de chaque commune, avec leur source, leur date et leurs limites.
- Préserver les fichiers bruts et les libellés officiels. Séparer brut, normalisé et calculé.
- Chaque indicateur doit exposer période, périmètre, unité, statut, source, formule, limites et date de vérification.
- Aucun score politique, classement de collectivités, accusation ou conclusion de qualité de gestion.
- Distinguer budget voté, exécution, paiement, stock/flux, budget principal/annexes et commune/EPCI.
- Vérifier les licences avant réutilisation et ne jamais publier de données personnelles non nécessaires.
- Ne jamais publier automatiquement une analyse générée par IA sans validation humaine.

## Collaboration ChatGPT / Claude Code
- Lire ce fichier, `AGENTS.md`, `README.md` et `AUDIT-TECHNIQUE.md` avant chaque tâche.
- Commencer par inspecter l'arborescence, le statut Git et les fichiers déjà présents.
- Travailler par petites étapes cohérentes et documenter les décisions.
- Ne pas écraser de travail existant ni réécrire l'architecture sans justification.
- Les décisions doivent être enregistrées dans la documentation pour qu'un autre assistant puisse reprendre sans contexte de conversation.
- Dans chaque compte rendu : fichiers modifiés, vérifications/tests exécutés, résultats, limites et prochaine action.
- Si une information manque, la marquer « non vérifiée » et créer une tâche de recherche au lieu de la deviner.

## Architecture
Site statique sans étape de construction ni framework, publié par GitHub Pages (https://tuzilucas.github.io/Citoyen/), sans backend ni secret :
- Huit pages, une par porte : `index.html` (accueil), `commune.html`, `taxe-fonciere.html`, `dette.html`, `depenses-publiques.html` (où vont 1 000 € d’argent public, INSEE), `tva.html` (la TVA : ce que vous payez, où elle va ; INSEE et annexe « Voies et moyens » au budget), `verifier.html`, `en-savoir-plus.html` (anciennes ancres de `index.html` redirigées par `assets/js/anciennes-ancres.js`) ; s'y ajoutent `a-propos.html` (contact, signalement, mentions légales ; éditeur : Lucas Tuzi) et `404.html` (liens absolus `/Citoyen/`), `sitemap.xml`, et sur chaque page une CSP en `<meta>` et GoatCounter sans cookie (voir `README.md`) ; `assets/css/app.css` : styles ; `assets/fonts/` : polices auto-hébergées.
- `assets/js/citoyen-lib.js` : fonctions pures partagées par le navigateur et les tests (aucun accès au DOM ni au réseau), dont `buildCommuneDataset`, qui produit la fiche standard de chaque commune.
- `assets/js/app.js` : comportement d'interface ; `assets/js/taxe-fonciere.js` : outil « Comprendre ma taxe foncière » ; `assets/js/tva.js` : calculateur « Combien de TVA payez-vous ? » (dans les deux outils, les montants saisis restent dans le navigateur).
- `data/entities.json` et `data/entities/` : socle commun de toutes les communes ; `data/communes/finances/` : fiches de référence ; `data/indicators/` : indicateurs nationaux ; `data/sources.json` : registre des sources et de leur statut de vérification.
- `scripts/socle/` : construction du socle (`construire-socle.py`) et des fiches (`fiche-commune.cjs <code INSEE>`).
- Les fichiers servis au navigateur sont publics : aucun secret, clé privée ni outil interne dans ce dépôt public.

## Contrôles obligatoires avant publication
1. Vérifier les liens et la source originale.
2. Contrôler les identifiants officiels, l'exercice, le périmètre et la licence.
3. Tester valeurs nulles, zéros, valeurs négatives, doublons et changements de schéma.
4. Documenter les transformations et tester chaque formule.
5. Effectuer une revue humaine.
6. Mettre à jour les journaux de sources et de corrections.

## Commandes
Aucune dépendance applicative ; `npm install` n'installe que Playwright, pour les tests. Ne jamais prétendre qu'un test a été exécuté sans résultat vérifiable ; l'état de GitHub Actions doit être contrôlé séparément.
- `npm run test:unit` : fonctions pures de `assets/js/citoyen-lib.js` et cohérence des JSON (Node 22, aucune dépendance).
- `npm run test:e2e` : recette Playwright (320 à 1440 px) ; geo.api.gouv.fr, data.ofgl.fr et la DGFiP reçoivent des réponses simulées : ces tests vérifient le comportement du code, pas l'exactitude des données officielles.
- `npm test` : les deux suites ; `npm run check` : vérification rapide (cartes des dossiers).
- Le workflow `.github/workflows/tests.yml` se déclenche sur les pull requests et à la main, jamais à chaque push ; il exécute les tests unitaires et end-to-end Chromium et ne publie pas le site.

## Exigences UX et vérification citoyenne
- L'interface doit être compréhensible sans connaissance comptable : une idée par bloc, définitions simples, unités et périodes visibles.
- Les données brutes officielles doivent rester accessibles en un clic depuis chaque indicateur, avec lien, format, licence et statut de récupération.
- Présenter séparément valeur officielle source, valeur normalisée et indicateurs calculés.
- Ne jamais comparer dette/encours avec dépense annuelle, budget voté avec exécution, ni euros courants avec euros constants sans le signaler.
- Ne jamais afficher « vrai » ou « faux » si le périmètre, la période, l'unité ou la définition ne concordent pas.
- Toute donnée transcrite mais non rapprochée du fichier brut doit afficher ce statut clairement.

## Direction visuelle « La planche »
Depuis le 17 décembre 2026 (planche de direction artistique de Lucas), remplace « Le panneau » (indigo, Archivo) ;
détails dans `README.md` :
- Couleurs : marine `#16306a` (titres, liens, accent) et `#0f2350` (bande des chiffres clés), rouge `#c4000d` réservé aux boutons d'action, papier crème `#fbf9f4` ; en sombre, bleu clair `#9db7ff` pour les liens et l'accent. Le rouge et le vert ne servent jamais à juger une évolution (neutralité).
- Titres et grands chiffres en Source Serif 4, texte en Source Sans 3, polices auto-hébergées dans `assets/fonts/` (licence SIL OFL 1.1).
- Aucun symbole national, politique ou religieux ajouté par le site (logo, illustrations, décor). Seule exception, décidée par Lucas le 17/12/2026 : les blasons officiels des territoires, montrés pour identifier la commune, son département ou sa région, jamais comme décor.
- Les états de validation restent explicites et leurs couleurs sémantiques sont conservées.
- Commune demandée dès l'arrivée (décision de Lucas du 17/12/2026) : le haut de l'accueil pose la question « Quelle est votre commune ? », un bandeau sous l'en-tête de chaque page rappelle la commune choisie (blason, « Changer », « Oublier ») ou invite à l'indiquer ; la commune est gardée dans le navigateur (`localStorage`), jamais envoyée ailleurs qu'aux services publics interrogés. Aucune commune par défaut.
- Blason de la commune : index publié avec le site (`data/blasons/communes/`, construit par `scripts/blasons-communes.mjs` depuis Wikidata : propriété P94 par le code INSEE), image affichée depuis Wikimedia Commons avec son auteur et sa licence ; jamais de requête Wikidata en direct (15 s à froid le 17/12/2026). À défaut, blason du département puis de la région (WebP dans `assets/img/blasons/`), sinon écusson neutre au numéro du département. La raison du repli est toujours dite (absent, ambigu, index illisible, image non chargée) : une panne n'est jamais présentée comme une absence.
- Photos (17/12/2026) : photos libres de Wikimedia Commons en WebP (accueil et une par région dans `assets/img/regions/`), sans drapeau ni édifice religieux, créditées sous l'image et dans « À propos » (titre, auteur, lien vers l'original, licence) ; crédits et métadonnées dans `data/credits-images.json`. Les illustrations SVG d'origine restent dans le dépôt.
- L'image d'aperçu des réseaux sociaux est propre à chaque page (décision de Lucas du 09/12/2026) : un PNG 1200 × 630
  par page (`assets/img/apercu-<page>.png`, moins de 120 Ko), généré par `scripts/apercus.mjs` (texte, formes, logo et
  polices du site, sans photo), les réseaux n'affichant pas d'aperçu SVG. Toute nouvelle page reçoit la sienne.

## Socle commun (STRUCTURE-PROJET)

- Cartes des dossiers (Lucas, 26/11/2026) : chaque dossier a un `CARTE.md` (rôle, contenu décrit, liens parent et racine ; arborescence complète dans `CARTE.md` à la racine). Le lire avant de travailler ; après tout ajout, déplacement ou suppression : `npm run carte`, décrire ce qui est « À décrire », commiter avec le changement (skill `cartographier`). `npm run carte:verifier` refuse une carte périmée (c'est tout `npm run check`).
- Assistants (Claude, ChatGPT ou autre), décisions de Lucas du 25/11/2026 : jamais de commit direct sur `main`, toujours une branche puis une Pull Request ; chaque commit d'un assistant porte une ligne `Co-Authored-By:` à son nom (ex. `Co-Authored-By: ChatGPT <noreply@openai.com>`) ; GitHub Actions limité à des contrôles légers sur les PR (quota de minutes limité). Consignes pour les autres assistants : `AGENTS.md`.
- Ce projet suit le socle de `Tuzilucas/STRUCTURE-PROJET` : version et modèle dans `.claude/socle.json` (modèle : `plateforme-info`, dossier du moule : `plateforme info/`).
- Vérifier : `npm run check` (rapide) puis `npm test` avant chaque poussée ; ce dépôt n'a pas de crochet pre-push : la vérification se lance à la main. Tout projet se valide aussi par `livraison-coordonnee` (`node scripts/valider.mjs <dossier>`).
- Outils du socle copiés le 07/12/2026 dans `.claude/skills/` et `.claude/agents/`, adaptés aux commandes de ce dépôt. Incident : skill `incident-triage` (reproduction, test de non-régression, ligne dans `ERROR_LOG.md`).
- Sentinelle des sources (`scripts/sentinelle.mjs`, workflow mensuel `sentinelle.yml`, codes 0 rien / 10 changement / 20 erreur) ; mise à jour d'un jeu : skill `mise-a-jour-donnees` ; avant publication : skill `pret-a-publier`.
- Amélioration réutilisable : skill `feed-structure`, qui la reverse en version générique dans STRUCTURE-PROJET (Pull Request).
- Relecture de sécurité : agent `security-reviewer`.
- Qualité et clôture : `.claude/PROTOCOLE-QUALITE.md` (protocole v1.0, normatif, à ne pas reformuler) : anomalies classées P0 à P3, chaque modification justifiée, décision VALIDÉ / VALIDÉ AVEC RÉSERVES / NON VALIDÉ.
