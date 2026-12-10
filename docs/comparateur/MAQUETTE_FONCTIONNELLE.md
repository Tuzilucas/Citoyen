# Maquette fonctionnelle — parcours et présentation

Cohérente avec la direction visuelle « Le panneau » (indigo, lilas, Archivo / Source Sans 3, cartes arrondies,
une idée par bloc, unités et périodes visibles, mobile d'abord à 320 px).

## 1. Nom et place dans le site

- Titre proposé : **« Ce qui se dit, ce que disent les chiffres »** (menu : « Discours et chiffres »).
  Alternative plus sobre : « Débats et données ». *Choix de Lucas.*
- Adresse : `discours-et-chiffres.html`. Ajout au menu commun entre « Dette publique » et « En savoir plus ».
- Accès : depuis `verifier.html` (« Voir ce qui se dit sur ce sujet dans le temps »), depuis chaque page de thème
  (encadré « Ce qui se dit sur la dette », etc.), depuis l'accueil (quatrième porte, à valider).

## 2. Parcours principal

1. **Choisir un thème** : trois grosses cartes (Dette publique · Dépense publique · Impôts et prélèvements).
2. **Lire la réponse courte** (un bloc, trois lignes) :
   « Dette publique : 3 595,5 Md€ fin juin 2026 (INSEE, publié le 29/09/2026). Déclarations de l'exécutif
   sur la dette et le déficit : N au 3e trimestre 2026 (DILA). »
   (Chiffres de discours **à calculer en mission 1** ; l'exemple montre la forme, pas un résultat.)
3. **Voir les deux courbes** sur le même axe du temps (5 ans par défaut) :
   - en haut, « Ce que disent les chiffres » : l'indicateur officiel (points trimestriels ou annuels), avec le
     statut de chaque point (provisoire en pointillé) ;
   - en bas, « Combien l'exécutif en parle » : barres trimestrielles des déclarations DILA sur le thème, avec la
     part dans le total du trimestre (pour voir si c'est le sujet qui monte ou tout le discours) ; les trimestres
     de moins de 10 notices sont hachurés et marqués « trop peu pour comparer ».
   - Deux graphiques séparés, **jamais deux axes verticaux sur le même graphique** (lecture trompeuse).
   - Sous chaque graphique : tableau des valeurs dépliable, source, date, lien vers le fichier.
4. **Lire les affirmations relevées** : cartes « fiche », de la plus récente à la plus ancienne, filtrables par
   type d'émetteur et par statut de comparaison.
5. **Ouvrir une fiche** (bloc dépliant ou ancre partageable) :

```
┌───────────────────────────────────────────────────────────────┐
│ CE QUI A ÉTÉ DIT                                               │
│ « … citation exacte … »                                        │
│ Auteur, qualité — date — lieu  [lien vers l'original ↗]       │
├───────────────────────────────────────────────────────────────┤
│ CE QUE DISENT LES CHIFFRES                                     │
│ 3 595,5 Md€  · dette de Maastricht, toutes administrations      │
│ fin juin 2026 · INSEE, publié le 29/09/2026 · provisoire       │
├───────────────────────────────────────────────────────────────┤
│ COMPARAISON : Comparable sous réserve                          │
│ L'affirmation ne précise pas la date. Si elle vise …           │
├───────────────────────────────────────────────────────────────┤
│ ▸ Limites   ▸ Calcul et fichier source   ▸ Historique          │
│ [Partager cette fiche]  [Signaler une erreur]                  │
└───────────────────────────────────────────────────────────────┘
```

   Le statut de comparaison est une étiquette **neutre** (pas de rouge/vert) : indigo plein pour « Concorde »
   et « Écart chiffré », contour pour « Sous réserve » et « Pas comparable », gris pour « Pas encore mesurable »
   et « Prévision ». Le texte porte le sens ; la couleur ne fait que repérer.

6. **Proposer une affirmation à vérifier** : lien vers le formulaire existant de `verifier.html` et vers le
   signalement (courriel, issue GitHub) déjà en place.

## 3. Méthode visible

- Bandeau permanent en haut de page (une phrase) : « On met côte à côte. On ne juge pas. »
- Section « Comment lire cette page » (dépliable) : les trois objets (§ 1 de la méthodologie), les statuts, les
  limites du fonds DILA, la règle de sélection des affirmations, le tableau d'équilibre par type d'émetteur.
- Lien vers la méthodologie complète dans `en-savoir-plus.html#methode`.

## 4. Accessibilité et mobile

- Graphiques SVG avec titre et description, tableau équivalent toujours disponible, aucune information portée
  par la seule couleur, contraste ≥ 4,5:1 en clair et en sombre, cibles ≥ 44 px, aucun débordement à 320 px
  (contrôles déjà automatisés dans `tests/e2e/audit.spec.cjs`, à appliquer à la nouvelle page).
- Impression / PDF : réutilise `printReport` (rapport avec liens vers les sources).
- Image d'aperçu propre à la page (`assets/img/apercu-discours-et-chiffres.png`, règle du 09/12/2026).

## 5. Ce que la page ne fait pas

- Pas de « baromètre » ni de jauge, pas de classement des orateurs ou des médias.
- Pas de flux d'actualité en direct.
- Pas de commentaire libre des visiteurs.
