# Sources : médias, discours et données — accès, licences et limites

Tous les constats datés du 10/12/2026 ont été faits ce jour-là depuis le conteneur de développement (commande
`curl`) ou par lecture de la page indiquée. Ce qui n'a pas pu être vérifié est écrit « non vérifié ».

## 1. Discours et déclarations publiques

### 1.1 DILA — « Discours publics » (vie-publique.fr) — **source recommandée pour la V1**

| Point | Constat |
|---|---|
| Fichier | `https://echanges.dila.gouv.fr/OPENDATA/DISCOURS_PUBLICS/vp_discours.json` — refait chaque jour (dernière version : 09/12/2026 06:00) ; 242 266 442 octets ; **154 115 notices** de 1959 à 2026 [Vérifié le 10/12/2026] |
| Contenu d'une notice | `id`, `titre`, `url` (vie-publique.fr), `prononciation` (date), `intervenants` (nom, qualité), `type_emetteur`, `type_document`, `type_media`, `media`, `thematiques`, `descripteurs`, `mise_en_ligne`, `mise_a_jour` ; **pas le texte intégral** [Vérifié] |
| Licence | **Licence Ouverte v2.0** : « Les métadonnées sont réutilisables gratuitement sous licence ouverte v2.0 », avec mention obligatoire de la DILA, de l'URL du fichier, de son nom et de sa date. Lu dans la description du jeu sur data.gouv.fr (`https://www.data.gouv.fr/datasets/metadonnees-des-discours-publics-de-vie-publique-fr`, champ `license: lov2`) [Vérifié par l'API data.gouv.fr ; les PDF de présentation du serveur DILA sont des images, non lus] |
| Classement | 597 thématiques ; descripteurs attribués par la DILA. Exemples de descripteurs utiles (nombre de notices, toutes années) : Déficit budgétaire 2 183 · Dette publique 789 · Endettement 448 · Dépense budgétaire 1 656 · Économie budgétaire 789 · Fiscalité 4 236 · Politique fiscale 1 021 · TVA 1 188 · Impôt sur le revenu 827 · Impôt 799 · Prélèvement obligatoire 542 · Finances locales 801 · Relations État collectivité locale 2 662 [Vérifié]. Les libellés « Dépense publique », « Déficit public » et « Prélèvements obligatoires » (pluriel) **n'existent pas** dans le fonds. |
| Volume par thème | Regroupements d'essai, 2023 T1 → 2026 T4 : dette et déficit 2 à 25 notices par trimestre ; dépense 1 à 16 ; impôts 3 à 23 [Vérifié]. **Petits nombres** : prudence de lecture obligatoire. |
| Émetteurs | En 2026 : Gouvernement 1 310, Président de la République 164, Ministère des affaires étrangères 156, Conseil des ministres 139, Présidence 109, Premier ministre 51 ; **aucune notice de parti ou de syndicat** en 2026 alors qu'il y en a sur l'ensemble du fonds (Partis 21 777 ; Syndicats Patronat 6 802) [Vérifié] |
| Délai d'indexation | Notices de 2026 : 2 jours en médiane entre la déclaration et la mise en ligne, 13 jours pour 90 % [Vérifié] |
| Limites | Fonds de l'exécutif en 2026 ; sélection faite par la DILA (critères non lus) ; descripteurs qui évoluent dans le temps ; ce n'est pas la presse. |

### 1.2 Assemblée nationale et Sénat — débats (piste V2)

- `https://data.assemblee-nationale.fr/` répond et propose les débats (`/travaux-parlementaires/debats`) [Vérifié le
  10/12/2026 : la page répond]. Licence, format et volume : **non vérifiés**. Intérêt : donner la parole à toutes
  les sensibilités parlementaires, pour équilibrer un fonds DILA limité à l'exécutif.
- Pour mémoire, le dépôt Citoyen cite déjà l'Assemblée (annexe « Voies et moyens ») : documents officiels librement
  reproductibles sous conditions (avis du site de l'Assemblée, vérifié lors de la PR #28).

### 1.3 Cour des comptes

- Flux RSS : `https://www.ccomptes.fr/rss/publications`, `/rss/general`, `/rss/actualites`, et par juridiction
  `/rss/juridiction/<n>` (liste sur `https://www.ccomptes.fr/fr/flux-rss`) [lu le 10/12/2026 par l'agent de lecture
  web]. Pas de portail de données ouvertes trouvé. Conditions de réutilisation des flux : **non trouvées**.
- Usage proposé : **repérer à la main** les rapports utiles (situation et perspectives des finances publiques), les
  citer avec lien. Pas de collecte automatique sans conditions écrites.

## 2. Médias — constat et décision proposée

### 2.1 Ce qui est techniquement possible [Vérifié le 10/12/2026]

| Flux | Réponse | Articles | Période couverte |
|---|---|---|---|
| franceinfo économie | 200 | 20 | le jour même |
| Le Monde économie | 200 | 20 | le jour même |
| Le Figaro économie | 200 | 20 | 1 jour |
| BFM économie | 200 | 30 | le jour même |
| 20 Minutes économie | 200 | 20 | 6 jours |
| Libération économie | 200 | 50 | 5 jours |
| La Croix économie | 200 | 50 | 9 jours |
| Public Sénat | 200 | 60 | 2 jours |
| Les Échos économie | **403** | — | — |

Sur 270 titres, 46 contenaient un mot-clé de finances publiques ; on y trouve aussi du bruit (une nécrologie, une
taxe européenne sur les colis) et des doublons. Un flux ne donne **aucun historique**.

### 2.2 Ce qui est juridiquement possible [Vérifié le 10/12/2026]

- **franceinfo** (`https://www.franceinfo.fr/cgu.html`, article 13) : « France Télévisions s'oppose à toutes
  opérations de moissonnage et de fouille de textes et de données au sens de l'article L. 122-5-3 du code de la
  propriété intellectuelle » ; « Sauf autorisation expresse, préalable et écrite de la part de France Télévisions,
  toute forme d'accès automatisé […] dans le but d'extraire, copier, réutiliser, analyser […] est interdite », y
  compris le « scraping de contenus (textes, images, vidéos, métadonnées […]) ». Usage accordé : « uniquement
  personnel et privé » (article 8).
- **Réservation TDM déclarée** (`/.well-known/tdmrep.json`, `tdm-reservation: 1`) : franceinfo, Le Figaro,
  Ouest-France, RFI. Pas de fichier lisible pour Le Monde, Libération, 20 Minutes, La Croix, LCP, BFM (403),
  Public Sénat (403), Les Échos (403) — **l'absence de fichier ne prouve pas l'absence de réserve** (elle peut
  figurer dans les CGU, non lues pour ces médias).
- **GDELT** (`https://www.gdeltproject.org/about.html`) : usage libre « for any academic, commercial, or governmental
  use », citation et lien obligatoires. API DOC : fenêtre glissante de 3 mois par défaut ; langues traduites
  automatiquement ; limite « une requête toutes les 5 secondes » rencontrée [Vérifié].
- **INA, baromètre thématique des JT** : aucun jeu trouvé sur data.gouv.fr (deux recherches, 0 résultat) [Vérifié].

### 2.3 Décision proposée

1. **Pas de collecte automatique d'articles de presse** dans le comparateur.
2. Les articles et déclarations dans les médias entrent **à la main**, un par fiche : titre, éditeur, date, lien,
   citation courte de la phrase comparée (droit de citation, CPI L. 122-5 3° a). **Avis d'un juriste demandé**
   avant les premières fiches « média ».
3. GDELT : à réévaluer en V2 uniquement comme indicateur de contexte, avec ses limites.
4. **Hors mission** : la collecte RSS de Pièces à l'appui lisait des flux dont l'éditeur interdit l'accès automatisé.
   Inscrit en KI-024 ; décision de Lucas du 10/12/2026 : flux de franceinfo, Le Figaro, Ouest-France, France 24 et
   RFI désactivés en attendant une autorisation écrite demandée par Lucas.

## 3. Données officielles (niveau B)

| Indicateur | Source | Accès constaté le 10/12/2026 | Licence | Déjà sur le site ? |
|---|---|---|---|---|
| Dette de Maastricht trimestrielle | INSEE (Informations rapides, fichier XLSX) | fichiers téléchargés en PR précédentes | Licence Ouverte 2.0 (mentions légales INSEE, déjà au registre) | **Oui** (`dette.html`) |
| Dépense publique par fonction, % du PIB | INSEE (comptes nationaux, base 2020) | idem | idem | **Oui** pour 2025 (`depenses-publiques.html`) |
| Dépense publique totale en % du PIB, 1995-2025 | Eurostat `gov_10a_main` (TE, S13) | API JSON 200 ; 2025 = 57,3, identique à l'INSEE déjà publié [Vérifié] | « Reuse […] for commercial or non-commercial purposes is authorised provided the source is acknowledged » (https://ec.europa.eu/eurostat/web/main/help/copyright-notice, lu le 10/12/2026) | Mission 1 : `data/indicators/finances-publiques-pib-annuel.json` |
| Déficit public en % du PIB | Eurostat `gov_10dd_edpt1` (B9, S13) | API JSON 200 ; 1995 → 2025 [Vérifié] | idem | Non |
| Impôts 1995-2025 | INSEE + annexe « Voies et moyens » | déjà rapprochés (`tva.py`) | déjà au registre | **Oui** (`tva.html`) |
| Impôts et cotisations sociales obligatoires, % du PIB | Eurostat `gov_10a_taxag`, poste `D2_D5_D91_D61_M_D611V_D612_M_M_D613V_D614_M_D995`, secteur `S13_S212` (identifié en mission 1) | 1995 → 2025 [Vérifié le 10/12/2026] ; définition Eurostat, **proche mais pas identique** au taux de prélèvements obligatoires de l'INSEE | idem Eurostat | Mission 1 (même fichier) |
| Séries INSEE par identifiant | API BDM `https://api.insee.fr/series/BDM/V1/data/SERIES_BDM/<idbank>` | répond (SDMX) ; identifiants à choisir [Vérifié : l'API répond] | Licence Ouverte 2.0 | — |
| Budget de l'État (V2) | data.economie.gouv.fr (637 jeux pour « situation mensuelle budgétaire », dont lois de finances) | API 200 [Vérifié] | Licence Ouverte v2.0 (champ `license` des jeux lus) | Non |
| Collectivités (V2) | OFGL, DGFiP | lus en direct par `commune.html` | déjà au registre | **Oui** |

### Calendrier de publication (pour la règle du décalage)

- Dette trimestrielle INSEE : environ 3 mois après la fin du trimestre (T2 2026 publié le 29/09/2026 [registre du site]).
- Comptes annuels des administrations publiques : première estimation fin mai de l'année suivante (2025 publié le
  29/05/2026, Insee Première n° 2106 [registre du site]) puis révisions.
- Le calendrier exact des prochaines publications est à relever sur le site de l'INSEE en mission 1 (non vérifié).
