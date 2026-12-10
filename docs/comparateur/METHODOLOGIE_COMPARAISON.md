# Méthodologie de comparaison — règles statistiques et éditoriales

Ces règles prolongent celles du dépôt Citoyen (CLAUDE.md) ; en cas de doute, la règle la plus prudente s'applique.
Elles sont destinées à être publiées telles quelles sur le site (section « Méthode » de la future page).

## 1. Trois objets à ne jamais confondre

| Objet | Ce qu'il mesure | Ce qu'il ne mesure pas |
|---|---|---|
| **Volume de discours** (niveau A) | Le nombre de déclarations de l'exécutif (gouvernement, présidence) indexées par la DILA sur un thème, par trimestre | Ni l'opinion du public, ni la couverture totale des médias, ni la justesse des propos |
| **Affirmation** (niveau A) | Une phrase précise, datée, attribuée, avec son lien | Ni la position générale de son auteur, ni celle de son camp |
| **Indicateur officiel** (niveau B) | Une valeur publiée par un producteur public, avec sa période, son périmètre, son unité et son statut | Ni une prévision, ni un objectif, ni une annonce |

Le site ne calcule **aucun** coefficient de corrélation, indice d'écart ou score entre discours et chiffres : deux
courbes sur le même axe du temps, et une explication écrite par un humain.

## 2. Règles de comparabilité (avant toute comparaison)

Une affirmation n'est comparée à un indicateur que si les **cinq** éléments suivants sont identifiés :

1. **Sujet** : la même notion (dette de Maastricht ≠ dette nette ≠ dette de l'État seul).
2. **Période** : même date ou même année ; un stock (dette) se lit à une date, un flux (dépense, déficit) sur une période.
3. **Périmètre** : toutes administrations publiques (S13), État, sécurité sociale, collectivités, une commune.
4. **Unité** : euros courants, euros constants (et l'année de base), % du PIB, par habitant.
5. **Statut de la donnée** : provisoire, semi-définitive, définitive, estimée, prévision (voir § 4).

Si l'un manque dans l'affirmation, il est **noté « non précisé »** ; la fiche le dit et indique les lectures possibles.

## 3. Statuts de comparaison (jamais « vrai » / « faux »)

| Statut | Quand | Formulation type sur le site |
|---|---|---|
| **Concorde** | Même sujet, période, périmètre, unité ; écart ≤ arrondi de l'affirmation | « Le chiffre cité correspond à la donnée officielle (à l'arrondi près). » |
| **Écart chiffré** | Comparable, écart supérieur à l'arrondi | « La donnée officielle est de X ; l'écart est de Y. Explications possibles : … » |
| **Comparable sous réserve** | Une hypothèse de lecture est nécessaire (ex. période non précisée) | « Si l'affirmation vise [lecture retenue], la donnée officielle est X. » |
| **Pas comparable** | Sujet, périmètre ou unité différents, sans lecture raisonnable | « Ces deux chiffres ne mesurent pas la même chose : … » |
| **Pas encore mesurable** | La donnée officielle de la période n'est pas publiée | « La donnée sera publiée par [producteur] vers [date du calendrier officiel]. » |
| **Prévision** | L'affirmation porte sur l'avenir | « Il s'agit d'une prévision ; elle pourra être comparée à partir de [date]. » |

Une fiche n'emploie jamais : vrai, faux, mensonge, intox, exagéré, trompeur, manipulation, fake. Un test
automatique refusera ces mots dans les fiches publiées.

## 4. Statut et millésime des données officielles

- Chaque valeur porte : producteur, publication, date de publication, millésime (ex. comptes nationaux base 2020),
  statut (provisoire / semi-définitif / définitif), date de récupération, empreinte du fichier.
- Les comptes nationaux annuels sont révisés : une valeur provisoire peut changer l'année suivante. La fiche garde
  la valeur **disponible au moment de l'affirmation** et la valeur **actuelle**, si elles diffèrent.
- Une **prévision** (projet de loi de finances, programme de stabilité) n'est jamais une donnée : elle est rangée à part.

## 5. Décalage de publication

- Chaque graphique a deux repères : la **période mesurée** (axe horizontal) et la **date de publication** de chaque
  point (dans l'info-bulle et le tableau). Exemple : la dette du 2e trimestre 2026 a été publiée le 29/09/2026.
- Une déclaration n'est comparée qu'aux données **déjà publiées à sa date**, sauf mention « comparée à la donnée
  publiée depuis ».

## 6. Volume de discours (DILA)

- Unité : **une notice DILA** (un discours, une interview, un communiqué, une déclaration), comptée une fois.
- Thème : uniquement les **descripteurs et thématiques attribués par la DILA** (liste publiée, versionnée). Pas de
  classement par mots-clés maison, pas d'IA : la règle est celle des documentalistes, vérifiable notice par notice.
- Période : **trimestre** de prononciation (`prononciation`), pas de mise en ligne. Le trimestre en cours est marqué
  « incomplet » (délai d'indexation constaté en 2026 : 2 jours en médiane, 13 jours pour 90 % des notices).
- Petits nombres [Vérifié le 10/12/2026] : de 2 à 25 notices par trimestre et par thème entre 2023 et 2026. En
  dessous de **10 notices**, le trimestre est affiché mais marqué « trop peu de déclarations pour comparer » ;
  aucune hausse ou baisse n'est commentée sur moins de 10 notices.
- Émetteurs [Vérifié le 10/12/2026] : en 2026, les notices viennent du gouvernement, de la présidence, du Premier
  ministre et du ministère des affaires étrangères ; plus de partis ni de syndicats (présents les années
  précédentes). Le titre de la courbe le dit : « Déclarations de l'exécutif ». Une comparaison sur plusieurs
  années signale ce changement de composition du fonds.
- Toujours afficher : la part de ces notices dans le total du mois (une hausse peut venir d'une hausse générale).
- Doublons : une notice = un identifiant DILA. Les reprises d'une même interview sont rares dans ce fonds ; si deux
  notices ont même orateur, même date et même titre, la seconde est signalée comme doublon probable, pas supprimée.
- Ruptures : tout changement du thésaurus DILA ou de la liste de descripteurs retenue est daté et affiché sur la courbe.
- Limite affichée en permanence : « Ce fonds recense des déclarations de l'exécutif (gouvernement, présidence).
  Il ne mesure ni la couverture des médias, ni le discours de l'opposition, ni l'opinion. »

## 7. Sélection des affirmations (neutralité)

- Une affirmation entre dans le comparateur si elle remplit **toutes** ces conditions : chiffrée ou vérifiable
  par un chiffre ; publique ; datée ; source accessible (lien) ; sur un des thèmes ouverts.
- Sources de repérage : fonds DILA (déclarations), comptes rendus de l'Assemblée et du Sénat (open data), demandes
  des lecteurs via « Vérifier un chiffre entendu ». Les médias sont **cités** (titre, lien, date, éditeur, saisis à la
  main), jamais aspirés.
- Équilibre : un tableau public compte les fiches par type d'émetteur (gouvernement, opposition, élus locaux, médias,
  institutions) ; un déséquilibre durable est expliqué ou corrigé. Aucun candidat ou parti n'est ciblé.
- Pendant la campagne présidentielle 2027 : pas de fiche sur une déclaration d'une personne candidate sans décision
  écrite de Lucas (risque de neutralité ; les propositions vivent sur Pièces à l'appui).

## 8. Validation et traçabilité

- Chaque fiche passe par : saisie → contrôle automatique (champs, sources, mots interdits, valeurs) → **relecture et
  visa de Lucas** (`publication_approval`, comme les jeux actuels) → publication.
- Historique : chaque modification d'une fiche publiée est datée et visible (« Mise à jour le … : … »), et inscrite
  dans `data/JOURNAL.md`. Une correction suit la procédure `ERROR_LOG.md`.
- Reproductibilité : pour chaque fiche, le lien vers le fichier officiel, la cellule ou la série lue, le calcul.

## 9. Limites à afficher sur chaque comparaison

Au minimum : période et périmètre exacts ; statut de la donnée ; ce que l'indicateur ne dit pas ; date de la
dernière vérification ; « une comparaison ne dit rien des intentions de l'auteur de l'affirmation ».
