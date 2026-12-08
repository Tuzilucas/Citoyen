> **Statut : EN ATTENTE** (cadrage du 08/12/2026, décision de Lucas). Rien n'est lancé : ce chantier démarrera
> sur demande explicite du propriétaire. Le plan ci-dessous est celui fourni par le propriétaire, recopié sans
> modification après cette note.

## État connu au 08/12/2026 (pour éviter de refaire l'audit de ce qui est établi)

Déjà opérationnel, à vérifier rapidement plutôt qu'à reconstruire :
- Site statique en 6 pages (accueil, `commune.html`, `taxe-fonciere.html`, `dette.html`, `verifier.html`,
  `en-savoir-plus.html`), direction visuelle « Le panneau », anciennes ancres redirigées (PR #17).
- Registre des sources : `data/sources.json` (licences vérifiées le 07/12/2026, preuve et date ; Ville de Fameck
  « non établi »). Point de départ du registre demandé en phase B.
- Dette nationale : XLSX INSEE rapproché automatiquement (12/12), empreinte SHA-256 consignée, publication validée.
  La composition du T2 2026 n'est pas encore rapprochée de son XLSX.
- Fiches communes : statut, limites et dates par indicateur (lecture OFGL au moment de l'affichage, aucune
  vérification à la main consignée).
- Outil taxe foncière refait (« Où va votre argent ? »), règles sourcées dans l'historique de la PR #16.
- Tests : unitaires (`npm run test:unit`) et recette Playwright (`npm run test:e2e`, 204 contrôles) ;
  CI GitHub `tests.yml` sur les PR ; porte `livraison-coordonnee` au vert.
- Outils du socle : skills `cartographier`, `feed-structure`, `incident-triage`, agent `security-reviewer`,
  `PROTOCOLE-QUALITE.md`, `ERROR_LOG.md`.

Absent ou incomplet (repéré, non audité en détail) : sentinelle et réconciliation planifiées, alertes,
`sitemap.xml`, Search Console, mesure d'audience, page contact / presse / signaler une erreur, aperçus de partage
par page, fiche data.gouv.fr, sujet carburants.

Contraintes à respecter au lancement :
- Budget : le propriétaire veut limiter la consommation. Démarrer par l'audit seul, avec peu d'agents (2 ou 3 au
  plus, pas de recherche web large), et présenter le plan réécrit avant toute exécution.
- GitHub Actions : quota de minutes limité (CLAUDE.md) ; préférer des tâches planifiées courtes et rares.
- Wikimedia Commons limite le débit des requêtes (erreur 429 constatée le 08/12/2026).

## Plus tard (hors chantier, idées notées)
- Photographies libres de droits pour le bandeau d'accueil et les 3 portes, dans le style de Pièces à l'appui
  (photo assombrie, texte blanc). Piste trouvée : « Front de Seine as seen from Pont Mirabeau » (Wikimedia Commons,
  photo primée, CC BY-SA 3.0), à regarder avant de la retenir. Méthode économe : 1 requête par emplacement dans les
  sélections « Featured / Quality pictures », ou liens fournis par le propriétaire.

---

# Chantier de finalisation — Information citoyenne

## Mission

Amener **Information citoyenne** à un état de finition professionnelle, fiable, maintenable et largement automatisé, puis définir des critères objectifs d'arrêt.

Le but n'est pas d'ajouter un maximum de fonctionnalités. Le but est de garantir :
- des données exactes, sourcées, datées et compréhensibles ;
- une détection rapide des nouvelles publications officielles ;
- des mises à jour régulières, contrôlées et traçables ;
- une expérience simple, pédagogique, rapide et partageable ;
- un référencement propre et une diffusion mesurable ;
- une maintenance nécessitant le moins d'intervention humaine possible.

**Règle absolue : auditer avant de modifier.** Ne rien reconstruire qui existe déjà et fonctionne. Ne pas développer pour développer.

---

## 1. Organisation de la mission : orchestration multi-experts

Commence par lire intégralement la structure, la documentation, les workflows, les scripts, les sources de données et l'historique Git utile du dépôt Information citoyenne.

Si le dépôt **Pièces à l'appui** est accessible dans l'environnement, audite également ses mécanismes de maintenance, ses skills, agents, routines, workflows, SEO, partage et publication. Il sert de référence pour réutiliser les bonnes pratiques, pas de modèle à copier aveuglément.

Avant toute modification, constitue une équipe d'analyse (agents ou sous-agents si disponibles) et fais travailler les expertises en parallèle :

1. **Architecte logiciel / DevOps** : architecture, GitHub Actions, automatisation, sécurité, fiabilité et coûts d'exécution.
2. **Expert finances publiques** : exactitude des notions, périmètres, sources, calendriers budgétaires et limites d'interprétation.
3. **Data engineer / qualité des données** : collecte, versions, contrôles, provenance, cohérence et reproductibilité.
4. **Expert UX / vulgarisation** : compréhension par un citoyen non spécialiste, hiérarchie de l'information, exemples et visualisations.
5. **Expert SEO / diffusion** : indexation, données structurées, partage social, analytics et découvrabilité.
6. **Auditeur contradicteur** : recherche les erreurs, les angles morts, les risques de sur-ingénierie et les fonctionnalités inutiles.

### Revue contradictoire obligatoire

Après l'audit initial :
- chaque expert formule ses constats, risques et recommandations ;
- l'orchestrateur confronte les avis et élimine les propositions redondantes ou disproportionnées ;
- un second passage de contre-expertise vérifie les choix retenus ;
- l'orchestrateur réécrit et optimise le présent plan en un plan d'exécution court, priorisé et adapté au dépôt réel.

Ne lance pas tous les développements en même temps. Présente d'abord le diagnostic, les écarts constatés, les solutions proposées, les dépendances et les risques. Puis exécute par phases, avec validation des tests à chaque étape.

Si les agents ne sont pas disponibles, simule explicitement ces rôles dans des analyses séparées. Ne prétends jamais avoir utilisé des agents qui n'existent pas.

---

## 2. Phase A — Audit et état des lieux

Produire un audit factuel, sans modification initiale, couvrant :

- architecture du site et technologies ;
- pages, fonctionnalités et parcours utilisateur ;
- jeux de données, sources, licences, dates de référence et fréquence de publication ;
- scripts de collecte, transformation et calcul ;
- workflows CI/CD et hébergement ;
- documentation, méthodologie et traçabilité ;
- SEO existant, sitemap, robots.txt, métadonnées et indexation ;
- partage social, cartes Open Graph et liens entre les deux sites ;
- formulaires ou moyens de contact existants ;
- sécurité, secrets, dépendances, accessibilité, performances et affichage mobile ;
- tests automatisés, gestion des erreurs et procédures de reprise.

Pour chaque point, classer : **déjà opérationnel / incomplet / absent / à vérifier**.

Comparer les mécanismes de Pièces à l'appui uniquement lorsqu'ils sont pertinents. Réutiliser les composants et conventions déjà éprouvés plutôt que créer un deuxième système.

Livrable : `AUDIT_FINALISATION.md`, avec une liste priorisée P0/P1/P2 et une estimation d'effort.

---

## 3. Phase B — Automatisation des données et sentinelle

### Principe de fonctionnement

Mettre en place une maintenance à deux niveaux :

**A. Sentinelle légère quotidienne**
- Vérifier les sources prioritaires et leurs pages de publication, API, flux RSS/Atom ou fichiers téléchargeables lorsqu'ils existent.
- Détecter les nouvelles publications, changements de fichiers, dates, empreintes ou versions.
- Ne pas télécharger/recalculer l'intégralité des données si rien n'a changé.
- Enregistrer les détections et signaler les erreurs.
- Déclencher une mise à jour anticipée uniquement lorsqu'une nouvelle source pertinente est réellement détectée.

**B. Réconciliation hebdomadaire**
- Exécuter un contrôle complet des sources et des données.
- Recalculer les indicateurs concernés.
- Vérifier la cohérence entre données, graphiques, textes, dates et pages.
- Publier automatiquement uniquement si tous les contrôles requis passent.

La fréquence quotidienne de la sentinelle et hebdomadaire de réconciliation est une proposition initiale. L'ajuster selon les calendriers réels de publication, la stabilité des sources, les quotas et les coûts. Les données annuelles ou trimestrielles ne doivent pas être artificiellement rafraîchies chaque jour.

### Sources et calendriers

Créer un registre centralisé des sources, par exemple `sources.yml` ou équivalent, contenant pour chaque source :
- nom et organisme producteur ;
- URL/API/flux réellement vérifié ;
- données et indicateurs concernés ;
- fréquence de publication connue ;
- dernière date de vérification et dernière version intégrée ;
- licence et conditions de réutilisation ;
- méthode de détection et de téléchargement ;
- statut, niveau de criticité et solution de repli.

Examiner en priorité les sources déjà utilisées dans le projet : INSEE, DGFiP, OFGL, administrations et portails officiels pertinents. N'ajouter une source que si elle est officielle ou suffisamment fiable, utile, accessible et documentée.

Ne pas inventer de flux RSS. Lorsqu'aucun flux n'existe, utiliser une méthode raisonnable : API, page officielle, fichier publié, en-tête HTTP, date de modification ou empreinte cryptographique. Respecter les conditions d'utilisation, les limites d'accès et les licences.

### Contrôles qualité obligatoires

Avant publication, contrôler au minimum :
- présence et lisibilité des fichiers ;
- schéma, colonnes, types et valeurs attendus ;
- doublons, valeurs manquantes et ruptures de séries ;
- unités, périmètres, années et populations de référence ;
- cohérence des totaux et des ratios ;
- évolution anormale par rapport à la version précédente ;
- concordance des chiffres affichés avec les données sources ;
- mise à jour des dates de référence et de collecte.

Une anomalie importante doit **bloquer la publication automatique** et générer une alerte explicite. Ne jamais remplacer silencieusement une donnée manquante par zéro, extrapoler sans le signaler ou publier un chiffre douteux.

### Traçabilité et reprise

Conserver :
- version/empreinte des sources ;
- date de collecte, date de traitement et date de publication ;
- journal des changements ;
- résultat des contrôles ;
- historique des versions publiées ;
- motif des échecs et procédure de reprise.

Prévoir des exécutions idempotentes, des verrous contre les lancements simultanés, des reprises sans doublons et une possibilité de revenir à la dernière version saine.

Créer des alertes exploitables en cas d'échec (canal déjà disponible dans le projet, sinon solution simple). Ne pas introduire de service payant ou de nouvelle dépendance sans justification.

---

## 4. Phase C — Skills, agents et routines de maintenance

Créer des **skills réutilisables** adaptés à l'environnement Claude Code réellement présent dans le dépôt. Ne pas créer de skills décoratifs ou redondants.

Skills à envisager après audit :

1. `audit-sources` : vérifier les sources, leur disponibilité, leur fraîcheur et leurs licences.
2. `update-public-data` : collecter et intégrer les nouvelles versions de données.
3. `validate-public-data` : exécuter les contrôles qualité et expliquer les anomalies.
4. `public-finance-review` : vérifier les définitions, périmètres, calculs et formulations financières.
5. `citizen-explanation-review` : tester la compréhension des pages par un non-spécialiste.
6. `seo-audit` : contrôler indexabilité, métadonnées, sitemap, liens et données structurées.
7. `release-readiness` : vérifier tests, build, données, liens et conditions de publication.

Créer un orchestrateur de maintenance qui appelle les skills dans le bon ordre et sait s'arrêter en cas d'échec bloquant.

Documenter clairement :
- le rôle de chaque skill ;
- ses entrées et sorties ;
- les outils autorisés ;
- les contrôles à effectuer ;
- les cas où il doit demander une intervention humaine.

**Important :** les skills Claude ne tournent pas seuls en production. Les tâches planifiées doivent être exécutées par un mécanisme réel et disponible (par exemple GitHub Actions). Les skills peuvent aider à concevoir, auditer ou intervenir, mais ne doivent pas être présentés comme des services autonomes s'ils ne sont pas effectivement exécutés.

Éviter de multiplier les agents permanents, plugins et services externes. Préférer des scripts déterministes, testables et peu coûteux pour les tâches récurrentes.

---

## 5. Phase D — Vulgarisation et qualité éditoriale

L'objectif est qu'un citoyen sans formation en économie ou finances publiques comprenne rapidement :
1. de quoi parle l'indicateur ;
2. ce qu'il mesure exactement ;
3. comment il est calculé ;
4. ce qu'il permet de conclure ;
5. ce qu'il ne permet pas de conclure ;
6. d'où vient le chiffre et de quand il date.

Auditer les pages existantes et ne corriger que les lacunes réelles.

Privilégier :
- définitions courtes en langage courant ;
- exemples chiffrés réalistes et clairement identifiés comme exemples ;
- unités et périmètres visibles ;
- comparaisons pertinentes (même strate, même période, même périmètre) ;
- graphiques lisibles avec explication de leur lecture ;
- encadrés « À retenir » et « Attention à l'interprétation » lorsque cela apporte réellement quelque chose ;
- liens directs vers les sources primaires.

Ne pas transformer le site en encyclopédie, ne pas multiplier les textes longs et ne pas ajouter de jargon. Ne jamais présenter une corrélation comme une causalité ni tirer de conclusion politique d'un indicateur isolé.

### Nouveau sujet : comprendre le prix des carburants

Étudier la création d'une page ou rubrique autonome intitulée provisoirement **« Comprendre ce que l'on paie réellement »**, en commençant par le prix des carburants.

Avant développement, vérifier la disponibilité et la qualité des données publiques : prix à la pompe, cotations du pétrole, raffinage/marges lorsque disponibles, accises, TVA et autres composantes pertinentes.

La page devra distinguer clairement :
- prix du pétrole brut ;
- raffinage et coûts industriels ;
- transport, stockage et distribution ;
- accise sur les produits énergétiques ;
- TVA et son assiette ;
- marges et éléments non observables précisément.

Expliquer le mécanisme de TVA déductible pour les entreprises et le fait que la TVA à la pompe s'applique sur une assiette incluant l'accise, lorsque c'est applicable.

Ne pas prétendre reconstituer exactement le coût de chaque étape si les données publiques ne le permettent pas. Afficher les dates, hypothèses, fourchettes et limites. Un simulateur pédagogique n'est acceptable que si ses paramètres sont documentés et si les résultats sont explicitement présentés comme une simulation, pas comme une décomposition officielle.

**Ne pas lancer simultanément les sujets eau, gaz et électricité.** Les garder dans une liste d'évolutions possibles. Pour l'eau, tenir compte de la diversité des autorités organisatrices et des modes de gestion ; distinguer prix, assainissement et qualité sanitaire. Ne pas agréger des situations incomparables.

---

## 6. Phase E — SEO, indexation et mesure

Vérifier et mettre en place, sans doublons :

- propriété du site dans Google Search Console, si l'accès et les identifiants sont disponibles ;
- vérification de propriété sans exposer de secrets ;
- sitemap XML complet, valide et automatiquement actualisé ;
- robots.txt cohérent ;
- URLs canoniques ;
- titres et descriptions uniques ;
- métadonnées Open Graph et cartes X ;
- données structurées pertinentes (Organization, WebSite, BreadcrumbList, Article/Dataset uniquement si justifiées) ;
- pages utiles accessibles aux robots et liens internes propres ;
- gestion des erreurs 404 et redirections ;
- performance mobile, Core Web Vitals et accessibilité de base.

Ne pas promettre l'indexation : soumettre le sitemap et suivre les résultats dans Search Console. Ne pas créer de pages quasi identiques uniquement pour capter des mots-clés.

Installer une mesure d'audience respectueuse de la vie privée, en privilégiant une solution légère et déjà disponible. Mesurer au minimum :
- visiteurs et pages consultées ;
- pages et outils les plus utilisés ;
- recherches ou consultations de communes si mesurables sans données personnelles ;
- provenance du trafic ;
- clics sortants et partages si possible.

Ne pas ajouter de compteur public par défaut : il n'est pas nécessaire à la qualité du service.

---

## 7. Phase F — Partage, presse et retours citoyens

Réutiliser les mécanismes déjà éprouvés sur Pièces à l'appui, après vérification de leur pertinence :

- aperçus de partage propres pour chaque page ;
- boutons de partage utiles et non intrusifs ;
- liens partageables vers une commune ou un indicateur précis ;
- modèles de publications adaptés à X, LinkedIn et autres réseaux réellement utilisés ;
- visuels générés à partir de chiffres vérifiés, avec source et date ;
- mécanisme de préparation de publications, sans publication automatique non contrôlée.

Prévoir une page ou un espace **« À propos / Méthodologie / Presse / Signaler une erreur »**, selon ce qui existe déjà. Il doit expliquer l'indépendance du projet, les sources, la méthode, les limites et les dates de mise à jour.

Prévoir un moyen simple de :
- signaler une erreur ;
- proposer une correction ou une source ;
- poser une question ;
- contacter le responsable du projet ;
- faire une demande presse.

Réutiliser strictement l'adresse de contact déjà utilisée par Pièces à l'appui si elle est présente et confirmée dans le dépôt ou sa configuration. **Ne jamais inventer d'adresse.** Ne pas exposer d'adresse personnelle ou de secret dans le code public.

Les liens entre Information citoyenne et Pièces à l'appui doivent être visibles, réciproques et cohérents, sans perturber la navigation ni faire croire qu'il s'agit d'un seul site.

---

## 8. Phase G — Data.gouv.fr : décision fondée sur l'utilité

Évaluer si le projet produit réellement un jeu de données dérivé, structuré, documenté et réutilisable.

- Si Information citoyenne ne fait que visualiser des données déjà publiées, privilégier une fiche de présentation/réutilisation qui référence les jeux sources.
- Si le projet produit des données transformées ou calculées ayant une valeur autonome, envisager leur publication sur data.gouv.fr, avec dictionnaire de données, méthode, sources, dates, licence compatible et procédure de mise à jour.
- Ne pas publier un jeu de données artificiel ou redondant simplement pour être présent sur la plateforme.

La publication doit être reproductible et, si possible, automatisée après validation.

---

## 9. Sécurité, fiabilité et règles de publication

- Aucun secret, jeton ou identifiant privé dans le dépôt.
- Permissions minimales pour les workflows.
- Dépendances limitées et maintenues.
- Pas de scraping agressif ni de contournement de protections.
- Pas de publication si les contrôles critiques échouent.
- Pas de modification silencieuse des chiffres ou des méthodes.
- Pas de suppression d'historique utile.
- Pas de changement massif de design ou d'architecture sans nécessité démontrée.
- Toute modification doit être testée, documentée et réversible.

Avant chaque mise en production : tests, build, contrôles des données, liens, sitemap et affichage mobile.

---

## 10. Définition de « terminé » — critères d'arrêt

Le projet est considéré comme finalisé lorsque :

1. Toutes les sources critiques sont recensées, documentées et contrôlées.
2. La sentinelle et la réconciliation planifiée fonctionnent réellement.
3. Une nouvelle publication officielle pertinente peut déclencher une mise à jour anticipée.
4. Les anomalies bloquantes empêchent une publication incorrecte et déclenchent une alerte.
5. Les dates de référence, de collecte et de mise à jour sont fiables et visibles.
6. Les skills et routines sont documentés et exécutables.
7. Les pages principales sont compréhensibles par un non-spécialiste.
8. Le sujet carburants est soit livré proprement, soit écarté avec une justification documentée.
9. SEO, sitemap, Search Console et partage sont opérationnels ou les dépendances externes restantes sont clairement identifiées.
10. Le contact, les retours citoyens et les informations presse fonctionnent.
11. Les tests, builds et contrôles passent.
12. La documentation permet à une autre personne de comprendre et maintenir le système.

À ce stade, **geler les nouvelles fonctionnalités**. Ne rouvrir le développement que pour :
- une erreur factuelle ou technique ;
- une source devenue indisponible ou modifiée ;
- une faille de sécurité ;
- un défaut bloquant d'accessibilité ou d'utilisation ;
- une évolution réglementaire ou statistique nécessitant une correction ;
- un besoin utilisateur démontré par des retours ou des données d'usage.

Tout autre ajout doit être placé dans un backlog « plus tard », sans retarder la mise en service.

---

## 11. Livrables attendus

À la fin, fournir :

- `AUDIT_FINALISATION.md` : état initial et écarts ;
- `PLAN_EXECUTION.md` : actions réalisées, restantes, priorités et dépendances ;
- `SOURCES.md` ou registre structuré équivalent ;
- documentation des workflows et calendriers ;
- documentation des skills et de l'orchestrateur ;
- procédure de reprise après échec ;
- `METHODOLOGIE.md` actualisée ;
- `RUNBOOK_MAINTENANCE.md` : fonctionnement quotidien/hebdomadaire et intervention humaine ;
- bilan SEO et indexation ;
- bilan de tests et de sécurité ;
- liste courte des limites connues et des évolutions volontairement reportées.

À chaque étape, indiquer ce qui est réellement opérationnel, ce qui a été testé, ce qui nécessite une action manuelle (accès Search Console, compte data.gouv.fr, adresse de contact, secrets GitHub, etc.) et ce qui reste bloqué.

---

## Consigne finale à l'orchestrateur

Travaille comme une équipe senior responsable d'un service public d'information indépendant : rigueur des chiffres, neutralité, transparence, sobriété technique et priorité à l'utilisateur.

**Ne confonds pas sophistication et qualité.** Préfère une automatisation simple et robuste à une architecture d'agents complexe. Ne multiplie ni les outils, ni les pages, ni les tâches planifiées sans bénéfice mesurable.

Commence par l'audit. Fais ensuite la revue multi-experts et la contre-expertise. Réécris le plan en fonction du dépôt réel. Puis exécute les phases par ordre de priorité, en conservant un journal clair des décisions.

Ne déclare jamais le projet terminé sur la seule base d'un build réussi : applique les critères d'arrêt ci-dessus et vérifie que les mécanismes fonctionnent réellement dans leur environnement d'exécution.
