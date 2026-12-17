# Information citoyenne — site public

Ce dépôt contient l’Observatoire citoyen : interface HTML/CSS/JavaScript, jeux de données affichés, scripts de construction du socle des communes et tests. Depuis le 23 octobre 2026, c’est le dépôt vivant du projet ; le dépôt privé Information-citoyenne (prototype de départ et documentation de méthode) est figé.

## Pilotage (10 décembre 2026 au 9 mars 2027)

Les deux plateformes (Information citoyenne et Pièces à l'appui) sont en phase de consolidation et de valorisation :
voir `PLAN_ACTION_90_JOURS.md` (feuille de route, indicateurs, règles de gestion, journal). Aucun nouveau module
sans besoin utilisateur démontré.

## Direction visuelle

Depuis le 17 décembre 2026, l’interface suit la direction « La planche », tirée de la planche de direction
artistique de Lucas (elle remplace « Le panneau », indigo et Archivo, du 7 décembre 2026) : marine `#16306a` pour
les titres, les liens et l’accent, marine profond `#0f2350` pour l’unique bande sombre (chiffres clés) et le panneau
de l’accueil, rouge `#c4000d` réservé aux boutons d’action, papier crème `#fbf9f4` (en sombre : fond `#0b1222`, liens
`#9db7ff`). Titres et grands chiffres en Source Serif 4, texte en Source Sans 3 (polices auto-hébergées dans
`assets/fonts/`, licence SIL OFL 1.1). Le rouge et le vert ne jugent jamais une évolution. Le logo (loupe blanche
posée sur une pièce dorée marquée du symbole euro, sur carré marine : vérifier l’argent public) reste sans symbole
national, politique ou religieux ; seule exception, décidée par Lucas le 17/12/2026 : les blasons officiels des
territoires, montrés pour identifier une commune, un département ou une région. Les états de validation restent
explicites et leurs couleurs sémantiques sont conservées.

Accueil (17 décembre 2026) : la première question est « Quelle est votre commune ? », dans un panneau marine posé sur
une photo de paysage (le puy de Dôme, puis la photo de la région de la commune choisie). À droite, la carte
d’identité de la commune : blason, département, région, population municipale (INSEE, 1er janvier 2026) et lien vers
sa fiche. Aucune commune n’est choisie par défaut. Sous l’en-tête de chaque page, un bandeau rappelle la commune
choisie (blason, « Changer de commune », « Oublier ma commune ») ou invite à l’indiquer ; sur l’accueil, l’invitation
flotte en bas de l’écran dès que la recherche sort de la vue.

Blasons : celui de la commune vient d’un index publié avec le site (`data/blasons/communes/<département>.json`,
19 726 communes au relevé du 17/12/2026), construit par `node scripts/blasons-communes.mjs` à partir de Wikidata
(propriété P94 de l’élément portant le code INSEE, P374, hors commune dissoute) ; l’image, son auteur et sa licence
viennent de Wikimedia Commons. Le site n’interroge plus Wikidata en direct : une requête à froid a pris 15 s le
17/12/2026 et le délai dépassé passait pour une absence de blason. Sans blason : blason du département, puis de la
région (107 fichiers WebP dans `assets/img/blasons/`), sinon écusson neutre au numéro du département ; la légende dit
toujours pourquoi (aucun blason référencé, plusieurs blasons pour une même commune, index illisible ou image non
chargée). Relancer le script de temps en temps pour suivre les ajouts de Wikidata.

Photos : une photo libre de Wikimedia Commons par région (`assets/img/regions/`) et pour l’accueil, sans drapeau ni
édifice religieux. Titre, auteur, lien vers l’original et licence de chaque photo et de chaque blason sont dans
`data/credits-images.json` (métadonnées relevées le 17/12/2026) ; `node scripts/credits-images.mjs` recopie ces
crédits dans « À propos » (un test vérifie qu’ils sont à jour). Les photos des trois portes (Flickr, CC BY 2.0)
restent créditées sous chaque image.

Chaque page a sa propre image d’aperçu pour les réseaux sociaux : un PNG 1200 × 630 (`assets/img/apercu-<page>.png`,
moins de 120 Ko), les réseaux n’affichant pas d’aperçu SVG. Les images sont produites par `node scripts/apercus.mjs`
(Playwright, polices et couleurs du site, logo, titre et sous-titre de la page ; ni photo ni symbole) : relancer le
script après un changement de titre, puis vérifier les images.

## Structure du site

Depuis le 7 décembre 2026 (décision du propriétaire), le site n’est plus une page unique de 11 500 px : une page par
grande porte, au même en-tête, au même pied de page et au même thème clair et sombre.

| Page | Contenu |
|---|---|
| `index.html` (accueil) | Titre, recherche de commune, lien secondaire « Vérifier un chiffre entendu », bandeau de chiffres clés, trois grandes portes (Ma commune, Ma taxe foncière, la dette de la France). |
| `commune.html` | Recherche de commune, analyse détaillée (`#analyse-communale` : la commune sur plusieurs années, « <Commune> en 5 chiffres » à partager, chiffres clés, tableau annuel, « Votre intercommunalité »), comparaison avec la strate (`#comparaison-strate`). |
| `taxe-fonciere.html` | Recherche de commune, outil « Comprendre ma taxe foncière » (`#taxe-personnelle` : qui reçoit, pourquoi l’impôt change, taux comparé, usage des € de la commune et de l’intercommunalité), tableau replié des taux par bénéficiaire (`#taux-fonciers`). |
| `depenses-publiques.html` | « Où vont 1 000 € d’argent public » (9 décembre 2026) : réponse en une phrase et liste « sur 1 000 € » par grande fonction (`#mille-euros`), détails repliés (total, % du PIB, sous-fonctions, limites, source), liens vers la dette et « Ma taxe foncière » (`#liens-depenses`). |
| `tva.html` | « La TVA : ce que vous payez, où elle va » (10 décembre 2026) : principaux impôts 2025 (`#tva-en-bref`), calculateur « Combien de TVA payez-vous ? » (`#calculateur`), partage de 100 € de TVA (`#ou-va-la-tva`), quatre taux (`#taux`), qui la paie et qui la verse (`#comment-ca-marche`), TVA de 1995 à 2025 (`#evolution`), liens vers la dépense publique et « Ma commune » (`#liens-tva`). |
| `dette.html` | Dette publique (`#indicateur-dette`) et sa répartition (`#composition-dette`). |
| `verifier.html` | Vérification d’un chiffre entendu (`#verifier`). |
| `en-savoir-plus.html` | Données brutes (`#explorer`), glossaire (`#glossaire`), méthode (`#methode`), limites (`#limites`). |
| `a-propos.html` | Projet (`#projet`), méthode en bref, contact et presse (`#contact`), signaler une erreur (`#signaler` : courriel et issues GitHub), mentions légales (`#mentions-legales`) et données personnelles. |
| `404.html` | Page d’erreur servie par GitHub Pages pour toute adresse inconnue : liens absolus `/Citoyen/`, non indexée. |

- Menu commun : Ma commune · Ma taxe foncière · Dépenses publiques · TVA · Dette publique · En savoir plus · À propos ; la page courante porte
  `aria-current="page"`. Le pied de page mène à toutes les pages.
- Les sections ont été déplacées telles quelles (chiffres, textes, sources, statuts et licences inchangés) ; seuls les
  titres de page, descriptions et liens internes ont changé.
- La commune choisie suit le visiteur d’une page à l’autre : paramètre d’adresse `?commune=<code INSEE>` (prioritaire),
  porté par les liens entre pages, et rappel dans le navigateur (`sessionStorage` et `localStorage`, effacé par
  « Oublier ma commune » ; rien n’est envoyé).
- Les anciennes adresses (`index.html#glossaire`, `#indicateur-dette`, `#taxe-personnelle`, une définition du
  glossaire…) sont redirigées vers la bonne page et la bonne ancre par `assets/js/anciennes-ancres.js`.
- Chaque page a son titre, sa description, son adresse canonique et ses métadonnées Open Graph et Twitter (même image
  d’aperçu) ; `taxe-fonciere.js` n’est chargé que par « Ma taxe foncière ».
- Référencement (9 décembre 2026) : `sitemap.xml` liste les adresses canoniques de toutes les pages publiques
  (https://tuzilucas.github.io/Citoyen/sitemap.xml). Il est à soumettre à la main dans Google Search Console, sur une
  propriété « préfixe d’URL » `https://tuzilucas.github.io/Citoyen/` (fichier de vérification `google4f0190cbdc2a66a9.html`,
  fourni par Lucas et publié le 9 décembre 2026). Pas de `robots.txt` : placé sous `/Citoyen/`, il ne serait pas lu par les moteurs (il doit être à la
  racine du domaine, qui n’appartient pas à ce dépôt) ; le sitemap se déclare donc dans Search Console.
- Mesure d’audience : GoatCounter, sans cookie ni identifiant persistant, compteur dédié à ce site `citoyen-info`
  (créé par Lucas le 10 décembre 2026 ; jusque-là, compteur `observatoire2027` partagé avec Pièces à l’appui, dont
  l’historique reste consultable), script `https://gc.zgo.at/count.js` chargé en `async` sur chaque page. La page vue
  est enregistrée sous son adresse canonique (sans `?commune=`). Pendant les tests, le script est remplacé par un
  script vide.
- Demandes du 10 décembre 2026 (Ma commune) : bouton « Télécharger le rapport complet (PDF) » (impression de la
  page par le navigateur, « Enregistrer au format PDF » : en-tête du rapport, blocs dépliés, adresse écrite après
  chaque lien, liste « Sources et liens » vers la fiche en ligne, la méthode, les limites, le contact et les sources
  OFGL, DGFiP, Insee, DGCL ; aucune bibliothèque) ; bloc « Lire les comptes » en fiches (montant, une phrase,
  « À savoir » replié) ; partage vers Facebook, X, LinkedIn, WhatsApp, Telegram, Bluesky, Reddit et e-mail (simples
  liens de partage, aucun script tiers), Instagram par le partage du téléphone ou le lien copié, pour toute la page
  (pied de page) ou pour une partie (« Partager cette partie », adresse avec l'ancre de la section).
- Compteur visible (9 décembre 2026, branché le 10) : `assets/js/compteur.js` lit en une seule demande le total public
  du compteur dédié (`https://citoyen-info.goatcounter.com/counter/TOTAL.json`, réglage « Allow adding visitor counts
  on your website » activé) et l'affiche en pied de page ; caché si GoatCounter ne répond pas. Vider `SITE` désactive
  la lecture (aucune demande). L'ancienne lecture page par page du compteur partagé provoquait une erreur 404 dans la
  console pour chaque page jamais visitée. Pour ne pas compter un navigateur (téléphone de l'éditeur) : ouvrir une
  fois `https://tuzilucas.github.io/Citoyen/#toggle-goatcounter` dans ce navigateur.
- Sécurité : politique CSP en balise `<meta http-equiv>` identique sur toutes les pages. Elle n’autorise que le site,
  les services appelés par le navigateur (geo.api.gouv.fr, data.ofgl.fr, data.economie.gouv.fr ; commons.wikimedia.org pour l’auteur et la licence du blason de la commune, dont l’image est servie par commons.wikimedia.org, thumb.wikimedia.org ou upload.wikimedia.org) et GoatCounter
  (gc.zgo.at, citoyen-info.goatcounter.com). Tout nouveau service appelé doit y être ajouté, sur toutes les pages
  (contrôlé par `tests/unit/pages.test.cjs` et la recette `SEC-CSP`, `SEC-CSP-PARCOURS`).
- Partage : en pied de page, « Copier le lien », partage du système (mobile) et courriel, sans service tiers. Le lien
  partagé est l’adresse canonique de la page, avec la commune choisie (`?commune=<code INSEE>`).
- Données structurées : JSON-LD `WebSite` et éditeur (`Person`, Lucas Tuzi) sur l’accueil et « À propos ».
- Contrôles : `tests/unit/pages.test.cjs` et, dans la recette, `PAGE-LOAD`, `PAGE-H1`, `PAGE-320` (chaque page en
  clair et en sombre à 320 px), `NAV-PAGES`, `NAV-COMMUNE`, `NAV-REDIRECT`, `DARK-CONTRAST` par page, `SEC-CSP`,
  `AUDIENCE-GOATCOUNTER`, `PARTAGE`, `APROPOS`, `PAGE-404`.

## Chiffres disponibles

La publication INSEE du 29 septembre 2026 indique qu’au T2 2026 la dette publique brute atteint **3 595,5 Md€**, soit **119,0 % du PIB**. La dette publique nette s’établit à **3 366,8 Md€** (111,4 % du PIB). La dette brute augmente de **59,6 Md€** sur le trimestre ; la contribution de l’État progresse de 53,0 Md€, tandis que celle des administrations publiques locales baisse de 1,7 Md€. La série trimestrielle (montants et % du PIB) a été rapprochée automatiquement du fichier XLSX de l’INSEE le 7 décembre 2026 (12 trimestres identiques) et sa publication validée par le propriétaire ; la répartition par administration reste transcrite de la publication, sans rapprochement automatique de son fichier XLSX. Les données de détail sont dans `data/indicators/dette-publique-composition-2026-T2.json`.

## Où vont 1 000 € d’argent public (9 décembre 2026)

Page `depenses-publiques.html`, demandée par Lucas : la dépense de toutes les administrations publiques (État,
organismes, collectivités locales, sécurité sociale) en 2025, consolidée, répartie selon la classification COFOG.

- Données : tableau 3.301 de l’INSEE (« Dépenses des administrations publiques (S13) ventilées par fonction »,
  comptes nationaux annuels base 2020, publié le 3 décembre 2026, fichier `T_3301_fr.xlsx` consulté le 9 décembre
  2026, empreinte dans `data/sources.json`), Licence Ouverte 2.0. Total 2025 : 1 714,1 Md€, soit 57,3 % du PIB
  (Insee Première n° 2106).
- Jeu : `data/indicators/depenses-publiques-fonctions-2025.json` (valeurs du fichier en Md€, dix fonctions et leurs
  sous-fonctions, calculs « sur 1 000 € » avec leur formule). Il est produit et rapproché par
  `scripts/depenses-publiques.py` (openpyxl) : chaque valeur est relue dans le fichier, et le total et les dix
  fonctions sont aussi comparés à l’Insee Première n° 2140 ; 80 valeurs sur 80 concordent. Statut « rapproché du
  fichier officiel », publication validée selon la décision de Lucas du 9 décembre 2026 (sources officielles fiables).
- Regroupements du site, décrits sur la page : « Vieillesse et survivants » (10.2 + 10.3), « Autres aides sociales »
  (reste de 10), « Intérêts de la dette publique » (01.7, retirée des services généraux 01).
- Contrôle : `tests/unit/depenses-publiques.test.cjs` (étiquette `demande:ou-vont-1000-euros`) : somme des fonctions
  égale au total, chaque valeur affichée (marquée `data-champ`) égale au jeu, rapprochement complet, source datée et
  liée. Mise à jour annuelle : retélécharger les trois fichiers depuis les pages INSEE consignées dans le script,
  changer l’année, relancer le script avec `--ecrire`, puis la page.

## La TVA (10 décembre 2026)

Page `tva.html`, demandée par Lucas (« Ajoute toute une section tva ») : ce que la TVA rapporte, ce que chacun en paie,
qui la reçoit, en langage simple.

- Données : INSEE, « Impôts — données annuelles de 1995 à 2025 » (comptes nationaux annuels base 2020, paru le
  28 août 2026, fichier `econ-fin-pub-impots-categ.xlsx` consulté le 10 décembre 2026, Licence Ouverte 2.0) : TVA de
  1995 à 2025 (208,8 Md€ en 2025, provisoire) et cinq autres impôts 2025. Annexe au PLF 2026 « Évaluation des voies et
  moyens », tome I (PDF, p. 31 et 33) : tableau de passage TVA brute → TVA nette → part de l’État (exécution 2024,
  prévisions 2025 et 2026), quatre taux et assiette (citations de l’encadré méthodologique). Licence de l’annexe :
  reproduction non commerciale autorisée par les mentions légales de l’Assemblée nationale (/dyn/info-site, consultées
  le 10/12/2026), avec l’auteur (le Gouvernement), la source et un lien vers le document original.
- Jeu : `data/indicators/tva.json`, produit et rapproché par `scripts/tva.py` (openpyxl, pdftotext) : 58 valeurs sur
  58 identiques aux fichiers ; citations retrouvées mot pour mot. Le partage « sur 100 € » est celui de 2024
  (exécution), jamais une prévision.
- Calculateur (`assets/js/tva.js`) : une ligne par dépense, avec un type choisi dans une liste (19 types : carburant,
  électricité et gaz, courses, restaurant, vêtements, transports, médicaments…) et un montant mensuel ; lignes ajoutées ou
  retirées à la demande. TVA comprise dans un prix = prix × taux ÷ (100 + taux), détail par type, puis partage du total
  annuel selon les parts 2024 ; rien n’est envoyé ni enregistré. Chaque taux est cité mot pour mot d’un texte officiel
  (BOFiP-Impôts : BOI-TVA-LIQ-20, BOI-TVA-LIQ-20-10, BOI-TVA-LIQ-30-10-10, BOI-TVA-CHAMP-40-40, BOI-RES-TVA-000209 ;
  sinon l’annexe « Voies et moyens »), bloc « D’où viennent ces taux » sur la page. Taux de France métropolitaine.
- Deux comptabilités distinguées sur la page : comptes nationaux (INSEE) pour le montant annuel, comptabilité
  budgétaire de l’État pour le partage.
- Contrôle : `tests/unit/tva.test.cjs` (étiquette `demande:section-tva`). Mise à jour : §2.5 de
  `RUNBOOK_MAINTENANCE.md`.

## État du prototype

- Indicateur présenté : dette publique française au sens de Maastricht, par trimestre.
- Les sources et limites sont documentées dans `data/sources.json` et dans l’interface.
- La recherche de commune interroge le référentiel national geo.api.gouv.fr (nom ou code postal seulement, décision de Lucas du 10/12/2026 : un nombre à 5 chiffres n'est plus cherché comme code INSEE, ce qui faisait apparaître une commune sans rapport, par exemple Hampont pour 57290) ; chaque commune reste identifiée en interne par son code INSEE (adresse `?commune=`, sources), qui n'est plus affiché dans les résultats. La requête OFGL utilise les champs documentés dans les exemples officiels indexés du jeu « Comptes des communes » : `com_code`, `exer`, `type_de_budget="Budget principal"`, `agregat`, `montant` et `euros_par_habitant`. Le test HTTP réel depuis le site déployé et le rapprochement ligne à ligne des montants restent à faire ; les données locales restent donc marquées « non rapprochées » (voir `AUDIT-TECHNIQUE.md`).
- La section locale n’est plus figée sur Fameck : elle se remplit avec la commune recherchée, présente les agrégats reconnus, calcule des ratios quand les données nécessaires sont disponibles, explique les indicateurs en langage courant et affiche une série annuelle. Les montants OFGL restent à rapprocher de la documentation officielle ; une donnée absente n’est jamais assimilée à zéro.
- Série de dette nationale : rapprochée du fichier XLSX brut de l’INSEE le 7 décembre 2026 (empreinte SHA-256 consignée dans `data/indicators/dette-publique-france.json`) et publication validée par le propriétaire. La répartition par administration (`dette-publique-composition-2026-T2.json`) n’est pas encore rapprochée de son fichier XLSX.

## Publication

Les corrections d’interface et de navigation mobile sont intégrées à `main`. Le site statique est configuré pour GitHub Pages à l’adresse https://tuzilucas.github.io/Citoyen/ ; l’accès direct au site déployé n’a pas pu être vérifié depuis l’environnement d’audit. Aucun backend ni secret n’est requis pour ce prototype.

Important : les fichiers HTML, CSS et JavaScript exécutés dans le navigateur sont nécessairement consultables par le public. Les secrets, clés privées, outils internes, tests et documentation de développement ne doivent pas être copiés dans ce dépôt public.

## Analyse personnelle de la taxe foncière

L’outil « Comprendre ma taxe foncière » (refait le 7 décembre 2026) répond en une minute à « Où va mon argent ? ».

- **Trouver les chiffres** : un schéma simplifié du tableau de l’avis (« schéma simplifié, pas un vrai avis », sans logo) montre la case « Montant de votre impôt », la ligne « Base » et la ligne « Cotisation » de la colonne « Commune ». L’avis se consulte sur impots.gouv.fr, espace particulier, rubrique « Documents ». Les libellés des champs sont ceux de l’avis (le libellé « Base nette imposable », absent de l’avis, est abandonné).
- **Saisie minimale** : seul « Montant de votre impôt » est obligatoire ; « Base » (colonne Commune) est facultative et mise en avant ; le détail replié accepte les cotisations par colonne (Commune, Intercommunalité, Taxe ordures ménagères, Syndicat de communes, Taxes spéciales, Taxe GEMAPI), les frais de gestion et le montant de l’an dernier.
- **Résultat** : une barre empilée (Commune, Intercommunalité, Ordures ménagères, Autres, Frais de gestion de l’État, part non détaillée), doublée d’une liste en euros et en %, puis une phrase sur la méthode et une sur l’écart avec le montant de l’avis.
- **Règles de calcul, colonne par colonne et dans cet ordre** : 1) cotisation recopiée de l’avis ; 2) sinon « Base » × taux publié par la DGFiP ; 3) sinon part du montant non recopié répartie selon les taux publiés, avec une base estimée = montant ÷ Σ taux × (1 + frais). Frais de gestion de l’État (art. 1641 du CGI) : 3 % commune, intercommunalité, GEMAPI ; 8 % syndicats, ordures ménagères, TASA ; 9 % taxes spéciales. Un taux non publié est signalé et n’est jamais compté comme zéro.
- **Contrôle** (base et cotisation communale saisies) : « Base » × taux voté publié comparé à la cotisation, à ± 1 € (arrondis de l’avis) : « conforme au taux voté » ou « écart de N €, à vérifier » avec les causes possibles (harmonisation des taux, locaux professionnels, année différente). Si l’année de l’avis diffère de celle des taux, le contrôle n’est pas fait. Aucun verdict sur le niveau de la taxe.
- Les montants saisis restent dans le navigateur ; le résultat cite la source des taux (DGFiP, « Fiscalité locale des particuliers », exercice et date de consultation). Calculs testés dans `tests/unit/taxe-fonciere.test.cjs`, parcours complet (Fameck, 320 px, clair et sombre) dans la recette (`TAXE-CLAIR`, `TAXE-SOMBRE`). Page dédiée : `taxe-fonciere.html`.

### Repères ajoutés le 9 décembre 2026 (retour de Lucas : « redécouper mes chiffres n’apprend rien »)

Le résultat répond désormais à quatre questions, en phrases courtes, détails repliés (`<details>`) :

1. **Où va votre argent ?** (la barre ci-dessus ; méthode et écart repliés sous « Comment ce partage est calculé »).
2. **Pourquoi votre impôt change** (montant de l’an dernier saisi) : impôt de l’an dernier × revalorisation forfaitaire
   nationale de l’année (CGI, art. 1518 bis ; 2023 +7,1 %, 2024 +3,9 %, 2025 +1,7 %, 2026 +0,8 %, sources officielles
   dans `data/indicators/revalorisation-valeurs-locatives.json` et `data/sources.json`) ; puis, pour la commune,
   l’intercommunalité et les ordures ménagères, « Base » × écart de taux entre les deux années, frais compris (taux de
   l’année tiré de la DGFiP, ou à défaut de l’avis : cotisation ÷ base) ; le reste n’est pas attribué. Pour une année
   sans pourcentage consigné, la page dit que la décomposition est impossible. Le taux de la commune est aussi donné
   sur plusieurs années (DGFiP, exercices 2021 à 2025 servis par l’API le 09/12/2026).
3. **Le taux de la commune, comparé** : position parmi les communes du département (taux communal et taux global,
   « Fiscalité locale des particuliers ») et parmi les communes de la même strate en France (taux voté des comptes
   individuels 2025), en dixièmes, avec médiane, minimum et maximum. Deux agrégats Opendatasoft par comparaison
   (`select=count/min/max/median`, `group_by=range(...)`) : aucune liste de communes n’est téléchargée. Situer, pas juger.
4. **À quoi servent vos € de la part « Commune »** : la cotisation « Commune » répartie selon sept postes de dépenses
   du budget principal (OFGL, dernier exercice : personnel, achats et charges externes, dépenses d’intervention,
   intérêts, autres dépenses courantes, investissement hors remboursements, remboursement du capital), dont la somme
   retombe sur « Dépenses totales » de l’OFGL (à 1 % près, sinon rien n’est affiché). Approximation proportionnelle,
   dite comme telle : l’impôt n’est affecté à aucune dépense.

Le grand tableau des taux par bénéficiaire et le tableau des taux par année sont repliés. Fonctions pures dans
`citoyen-lib.js` (`readTauxHistory`, `buildRepartitionParams`, `readRepartition`, `buildDepensesParams`,
`readDepenses`, `REVALORISATION`) et `taxe-fonciere.js` (`explainChange`, `changeLines`, `situer`, `compareText`,
`shareCommune`), testées par `tests/unit/taxe-reperes.test.cjs` ; parcours de l’avis 2026 de Fameck dans la recette
(`TAXE-REPERES`, 320, 390 et 1280 px). Aucun nouveau domaine : la CSP est inchangée.

### Demandes du 9 décembre 2026 : tracer l’argent payé, pages lisibles

- **La commune sur plusieurs années** (`commune.html`, `#commune-tendance`, en haut de l’analyse) : une phrase simple
  (« La dette de Fameck a augmenté de 2,0 % entre 2020 et 2025 (euros courants). »), puis quatre petits graphiques en
  barres (dette en fin d’année, dépenses d’investissement, épargne brute, recettes de fonctionnement) sur les cinq
  dernières années d’écart, avec la phrase de chaque série ; montants année par année repliés. L’OFGL sert les exercices
  2018 à 2025 (vérifié dans l’API le 09/12/2026) : les six derniers (2020 à 2025) sont retenus. Euros courants, dits
  comme tels. Aucun appel de plus : les lignes déjà reçues pour la fiche standard suffisent (`communeTrend`).
- **Votre intercommunalité** (`commune.html`, `#commune-epci`) et **« À quoi servent vos € versés à
  l’intercommunalité »** (5e réponse de l’outil de la taxe foncière) : jeu OFGL « Comptes des groupements à fiscalité
  propre 2018-2025 » (`ofgl-base-gfp`, Licence Ouverte v2.0), un seul appel filtré sur le code SIREN de
  l’intercommunalité, le budget principal et neuf agrégats (sept postes de dépenses, total, encours de dette). Le code
  vient des lignes OFGL de la commune (`epci_code`, intercommunalité au 1er janvier 2025, comme les comptes) ; si elle
  a changé au 1er janvier 2026 (socle DGCL : Fameck est dans CA Thionville Fensch Agglomération), la page le dit. Même
  règle que pour la commune : répartition proportionnelle, approximation signalée, l’impôt n’est affecté à aucune
  dépense ; les attributions de compensation reversées aux communes sont déduites des recettes par l’OFGL et ne sont
  pas des dépenses (nouvelle entrée du glossaire). `data.ofgl.fr` était déjà autorisé par la CSP.
- **Année de l’avis par défaut** (`taxe-fonciere.html`) : celle de l’avis en cours, et non plus celle des derniers taux
  publiés. Règle (`defaultAvisYear`) : l’avis de l’année N arrive fin août ou en septembre de l’année N ; à partir du
  1er septembre, l’année du calendrier (2026 le 9 décembre 2026) ; de janvier à août, l’année précédente.
- **« <Commune> en 5 chiffres »** (`commune.html`, `#commune-fiche`) : dette par habitant, épargne brute,
  investissement par habitant (OFGL, dernier exercice), taux de foncier bâti voté par la commune (DGFiP, comptes
  individuels), population municipale (DGCL, 1er janvier 2026), chacun avec son année et sa source ; un chiffre absent
  est dit « Non disponible » et n’entre ni dans le texte ni dans l’image. « Copier le texte » : texte prêt à coller,
  terminé par le lien `commune.html?commune=<INSEE>`. « Télécharger l’image » : PNG 1080 × 1080 dessiné dans le
  navigateur (`<canvas>`, polices et couleurs du site, sources et adresse du site), sans service tiers.

Fonctions pures dans `citoyen-lib.js` (`communeTrend`, `epciOfCommune`, `buildEpciParams`, `readEpci`, `ficheCommune`,
`ficheTexte`) et `taxe-fonciere.js` (`defaultAvisYear`), testées par `tests/unit/demandes-commune.test.cjs` ; parcours
dans la recette (`DEMANDE-*`, `TAXE-REPERES`), réponses OFGL et DGFiP simulées.

## Tests

Aucune étape de construction : le site reste un ensemble de fichiers statiques.

- `npm run test:unit` : fonctions pures de `assets/js/citoyen-lib.js` et cohérence des JSON (Node 22, aucune dépendance).
- `npm run test:e2e` : recette Playwright (320 à 1440 px). Le dépôt est servi par un serveur Node intégré ; geo.api.gouv.fr et data.ofgl.fr reçoivent des réponses **simulées** : ces tests vérifient le comportement du code, pas l’exactitude des données officielles.
- Le workflow `.github/workflows/tests.yml` se déclenche sur les pull requests et manuellement (`workflow_dispatch`) ; plus à chaque push (décision du 25/11/2026 : contrôles légers, quota de minutes GitHub Actions limité). Il exécute les tests unitaires et end-to-end Chromium ; il ne publie pas le site. `npm install` est nécessaire pour Playwright. Le dernier run observé sur `main` est vert (06/11/2026) ; relancer la suite après toute modification récente avant de considérer le dépôt validé.

Audit et plan de correction : `AUDIT-TECHNIQUE.md`.

Documents de travail (`docs/`) : `DATAGOUV-REUTILISATION.md` (texte prêt à coller et marche à suivre pour déclarer le
site comme réutilisation sur data.gouv.fr) ; `ETUDE-CARBURANTS.md` (faisabilité d'un volet « prix des carburants » :
source, licence, poids, risques ; recommandation : plus tard).

## Sources

Les sources officielles et les limites de chaque série sont répertoriées dans `data/sources.json` : adresse de l’API
réellement appelée par le navigateur (OFGL, DGFiP, geo.api.gouv.fr), usage par le site, fréquence de publication et
dernière version utilisée. Les versions des données publiées dans le dépôt sont tenues dans `data/JOURNAL.md` ; les
procédures de mise à jour, de changement de millésime et de retour à une version saine sont dans
`RUNBOOK_MAINTENANCE.md`. Si une API répond sans les champs ou agrégats attendus, le site affiche une alerte « Format
inattendu » au lieu de « Non disponible » partout sans explication.


## Analyse territoriale dynamique

La recherche communale pilote désormais la section d’analyse locale : le titre, les indicateurs, les explications, les ratios et le tableau historique se mettent à jour après sélection de la commune. Les explications distinguent flux annuels et stocks, détaillent les formules et signalent les limites des comparaisons. La fiche de Fameck a servi de modèle : sa structure (indicateurs, ratios, série annuelle, provenance) est désormais produite pour **chacune des 34 875 communes** par une seule fonction, `buildCommuneDataset` (`assets/js/citoyen-lib.js`), à partir de l'API officielle de l'OFGL. La même fonction alimente l'écran, le bouton « Télécharger la fiche standard (JSON) » et le script `scripts/socle/fiche-commune.cjs <code INSEE>` (fiches de référence dans `data/communes/finances/`).

**Statut, limites et dates de chaque indicateur** (depuis le 7 décembre 2026, fiche standard en schéma 2.1.0) : chaque
indicateur de la fiche d’une commune (cartes, ratios calculés, colonnes du tableau annuel) affiche son statut de
vérification, la date à laquelle la source a été consultée, la date de vérification à la main et « ce que ce chiffre
ne dit pas ». Toutes les communes étant lues en direct dans l’API de l’OFGL, ces métadonnées viennent d’une seule
fonction, `indicatorQuality` (`assets/js/citoyen-lib.js`), et valent pour les 34 875 communes. Seul ce que les données
permettent d’affirmer est écrit : statut « Repris de la source officielle (OFGL) par lecture automatique, non vérifié à
la main » (ou « Calculé par le site… » pour un ratio), date de consultation = date réelle de lecture de l’API (ou
`provenance.retrieved_at` des fiches de référence), date de vérification à la main « Non consignée » (`null` dans le
JSON) tant qu’aucune vérification n’est enregistrée. Aucun montant ni texte existant n’a été modifié.

## Socle commun des territoires

`data/entities.json` et `data/entities/` décrivent toutes les communes de France avec la même structure : code INSEE, nom, département, région, codes postaux, intercommunalité de rattachement et population légale. Sources : INSEE (Code officiel géographique au 1er janvier 2026) et DGCL (composition des intercommunalités au 1er janvier 2026) ; codes postaux de geo.api.gouv.fr, pour la recherche seulement. Régénération : `python3 scripts/socle/construire-socle.py [--millesime 2026] [--essai] [--rafraichir]` (nécessite `openpyxl`) : empreintes SHA-256 des fichiers sources consignées dans `data/entities.json`, avertissement quand un fichier en cache est réutilisé, contrôles bloquants (nombre de communes, champs vides, doublons, écart avec le socle publié) avant toute écriture, statut `ingestion_automatique_cog_2026` (lecture automatique, et non vérification à la main) ; voir `RUNBOOK_MAINTENANCE.md`. Le socle sert à afficher l'intercommunalité à jour, à rechercher une commune quand geo.api.gouv.fr ne répond pas, et à reconnaître n'importe quelle commune dans « Vérifier une affirmation ».

Recherche de secours allégée (09/12/2026) : l'ancien index unique `data/entities/recherche.json` (1 400 131 octets,
environ 362 Ko compressés, téléchargé en entier au premier clic dans « Vérifier une affirmation » et à chaque
recherche de secours) est découpé dans `data/entities/recherche/` : `index.json` (manifeste, 1,9 Ko : départements et,
pour chaque début de code postal, les départements à lire), un fichier par département (`57.json` : 28 Ko, 7 Ko
compressés ; le plus gros, `62.json`, 35 Ko) et `noms.json` (noms seuls, 525 Ko, environ 186 Ko compressés). Une
recherche par code postal (ou la réouverture d'une adresse `?commune=<code INSEE>`) ne lit que le manifeste et le ou les départements concernés (au plus
14 Ko compressés, mesuré sur tous les débuts de code postal, au lieu de 362 Ko) ; une recherche par nom lit les noms puis les départements des communes trouvées ;
« Vérifier une affirmation » ne précharge plus que les noms. Les résultats sont ceux de l'ancien index, contrôlés
sur 58 requêtes (noms, accents, homonymes, codes postaux partagés entre départements, Corse, outre-mer) enregistrées
avant le découpage (`tests/fixtures/recherche-legere-attendu.json`, test `tests/unit/recherche-legere.test.cjs`).
Reconstruction sans téléchargement à partir du socle publié : `python3 scripts/socle/construire-socle.py --index-recherche`.

**Limite explicite :** le fonctionnement réel de l’API OFGL depuis le navigateur et le rapprochement des champs/montants avec les fiches méthodologiques doivent encore être validés. L’analyse ne doit pas être lue comme un audit certifié des comptes ni comme un jugement sur la gestion d’une équipe municipale.
