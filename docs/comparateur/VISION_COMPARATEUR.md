# Vision — comparateur « Ce qui se dit, ce que disent les chiffres »

Mission 0 (audit et conception), rédigée le 10/12/2026 hors de tout dépôt, versée ici au début de la mission 1
(GO de Lucas du 10/12/2026).
Légende utilisée dans tous les livrables : **[Vérifié le 10/12/2026]** = constaté par une commande ou une lecture
de source ce jour-là ; **[Hypothèse]** = proposition ou estimation à confirmer.

## 1. Le besoin

Un citoyen entend tous les jours des affirmations sur l'argent public : la dette « explose », les impôts
« n'ont jamais été aussi hauts », les collectivités « dépensent sans compter », des économies « de
40 milliards » sont annoncées. Il n'a ni le temps ni les outils pour savoir :

- ce qui a été dit exactement, par qui, quand ;
- ce que montrent les données officielles sur le même sujet, la même période, le même périmètre ;
- si le sujet est plus ou moins présent dans le débat public au moment où les chiffres bougent ;
- ce qui reste impossible à établir aujourd'hui (donnée pas encore publiée, définition différente).

## 2. Positionnement

**Ni alarmiste, ni rassuriste. Factuel, documenté, indépendant.**

- Le site met côte à côte. Il ne juge pas. Il ne dit jamais « vrai », « faux », « mensonge », « exagération »,
  « manipulation ». C'est déjà la règle de la page « Vérifier un chiffre entendu » (CLAUDE.md du dépôt Citoyen) ;
  le comparateur l'étend, il ne la change pas.
- Une divergence n'est jamais présentée comme une faute : elle est **expliquée** (période, périmètre, unité,
  euros courants ou constants, donnée provisoire, décalage de publication) ou déclarée **non expliquée à ce stade**.
- Aucun score, aucun classement de médias, de personnes, de partis ou de collectivités.
- Même règle pour tout le monde : les fiches portent sur des affirmations, pas sur leurs auteurs ; aucun camp
  n'est sur- ou sous-représenté par choix éditorial (règle de sélection publiée, voir METHODOLOGIE).
- Le comparateur ne remplace pas les rubriques de vérification des médias (ils en ont) : il apporte ce qu'ils
  n'ont pas en continu, **la série officielle complète, sourcée et téléchargeable**, à côté du discours.

## 3. Ce que le comparateur montre (trois niveaux)

| Niveau | Question | Forme en V1 |
|---|---|---|
| A. Discours | Qu'est-ce qui est dit, et combien en parle-t-on ? | Affirmations relevées à la main (citation, auteur, date, lien), de tous bords ; volume trimestriel des **déclarations de l'exécutif** (gouvernement, présidence) par thème, d'après le fonds « Discours publics » de la DILA |
| B. Données | Que disent les chiffres officiels ? | Séries INSEE / Eurostat / DGFiP / OFGL déjà utilisées par le site, prolongées dans le temps |
| C. Comparaison | Où ça converge, où ça diverge, pourquoi ? | Fiche « affirmation ↔ donnée » avec statut de comparabilité, et graphique « discours » / « chiffres » côte à côte sur le même axe du temps |

**Ce que la V1 ne montre pas** (voir arbitrages) : un compteur automatique d'articles de presse. Les conditions
d'utilisation de plusieurs grands médias l'interdisent aujourd'hui (constat dans SOURCES_MEDIAS_ET_DONNEES).

## 4. Périmètre

### V1 (proposée) : trois thèmes, ceux où le site a déjà des données vérifiées

1. **Dette publique** — série trimestrielle INSEE déjà publiée sur `dette.html`.
2. **Dépense publique** — INSEE (fonctions COFOG, part du PIB) déjà sur `depenses-publiques.html`, à prolonger
   en série annuelle.
3. **Impôts et prélèvements** — impôts 1995-2025 déjà sur `tva.html`, à compléter par le taux de prélèvements
   obligatoires (INSEE).

### V2 (après bilan de la V1)

4. Budget de l'État : annonces (loi de finances) ↔ exécution (situation mensuelle budgétaire, loi de règlement).
5. Finances des collectivités : OFGL, déjà lu en direct par `commune.html`.
6. « Économies annoncées ↔ réalisées » : exige de rapprocher un chiffrage d'annonce et une exécution, souvent
   publiés à un an ou plus d'écart — à ne faire que si la V1 tient.

### Hors périmètre

- Les propositions des candidats à 2027 (elles vivent sur Pièces à l'appui ; les y comparer en pleine campagne
  pose un risque de neutralité et de droit électoral : à rouvrir après l'élection ou sur décision explicite).
- Toute mesure de « l'opinion » : le volume d'articles ou de discours ne mesure pas ce que pense le public.
- Toute génération automatique de conclusions par IA (règle du dépôt : pas de publication sans validation humaine).

## 5. Ce qui fera de ce comparateur une référence

- Chaque comparaison est **reproductible** : la donnée, le fichier source, son empreinte, le calcul et la date
  sont publiés, comme le site le fait déjà (`raw_check`, `sha256`, test des valeurs publiées).
- Chaque limite est **affichée à côté** du résultat, pas en bas de page.
- Le volume de discours vient d'une source **officielle, ouverte et classée par des documentalistes** (DILA),
  pas d'un comptage maison opaque. Ce fonds ne couvre en 2026 que l'exécutif : la courbe est nommée ainsi, et
  les autres voix (opposition, élus locaux, médias) entrent par les fiches d'affirmations relevées à la main.
- Petit périmètre, tenu à jour, plutôt qu'un grand périmètre approximatif.

## 6. Critère d'arrêt

Le comparateur est « fini » pour la V1 quand trois thèmes ont chacun : une série officielle à jour, une courbe
de discours publique, au moins cinq fiches d'affirmations relues par Lucas, et des tests qui échouent si un chiffre
change sans sa source. On n'ajoute un thème qu'après avoir mesuré que la V1 est utilisée (phase 4 du plan 90 jours).
