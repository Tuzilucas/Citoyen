# Déclarer Information citoyenne comme « réutilisation » sur data.gouv.fr

Rédigé le 09/12/2026, mis à jour le 10/12/2026 (pages « Où vont 1 000 € d'argent public » et « La TVA »). Texte prêt à coller dans le formulaire de data.gouv.fr, puis marche à suivre pour Lucas.
Aucun compte n'a été créé et rien n'a été publié : la déclaration se fait à la main, par Lucas.

Limite : depuis l'environnement de rédaction, data.gouv.fr n'était pas joignable (09/12 et de nouveau le 10/12/2026). Seules deux fiches
data.gouv.fr ont pu être vérifiées (la DGFiP, citée dans `data/sources.json`, et le flux des carburants, hors site).
Pour les autres jeux, l'adresse donnée est celle du producteur ; la fiche data.gouv.fr correspondante est à
retrouver au moment de la déclaration (étape 5), sans la deviner.

## 1. Texte à coller

**Titre** (court, sans sigle) :

> Information citoyenne : les finances de votre commune et de la France

**Lien (URL)** : `https://tuzilucas.github.io/Citoyen/`

**Type** : « Application » (site web consultable gratuitement). Si la liste proposée ne contient pas ce libellé,
choisir le type le plus proche d'un site ou d'une visualisation.

**Thème** : choisir dans la liste proposée le thème le plus proche des finances publiques ou des collectivités
territoriales (la liste des thèmes n'a pas pu être consultée : libellé non vérifié).

**Mots-clés** : finances locales, communes, budget communal, taxe foncière, dépense publique, TVA, dette publique,
OFGL, DGFiP, INSEE.

**Image** : `assets/img/apercu-accueil.png` du dépôt (PNG 1200 × 630, sans photo ni symbole), aussi en ligne à
`https://tuzilucas.github.io/Citoyen/assets/img/apercu-accueil.png`. data.gouv.fr peut recadrer l'image : vérifier
l'aperçu avant de valider.

**Description courte** (une phrase) :

> Site gratuit et sans publicité qui explique simplement les comptes officiels des 34 875 communes de France, la
> taxe foncière, la dépense publique, la TVA et la dette publique, avec un lien vers chaque donnée brute.

**Description longue** :

> Information citoyenne est un site statique, gratuit, sans compte ni cookie, qui rend lisibles les finances
> publiques à partir des données ouvertes officielles.
>
> - **Ma commune** : pour chacune des 34 875 communes (Code officiel géographique de l'INSEE au 1er janvier 2026),
>   les comptes publiés par l'OFGL et la DGFiP, lus en direct : chiffres clés, évolution annuelle, comparaison avec
>   les communes de même taille, intercommunalité de rattachement (DGCL).
> - **Ma taxe foncière** : qui perçoit quoi sur l'avis, les taux votés par la commune et leur évolution (fiscalité
>   locale des particuliers, DGFiP), la part due à la revalorisation nationale des valeurs locatives.
> - **Où vont 1 000 € d'argent public** : la dépense des administrations publiques en 2025 ventilée par fonction
>   (santé, retraites, éducation…), d'après l'INSEE.
> - **La TVA** : combien de TVA on paie selon ses dépenses (carburant, courses, énergie, restaurant…), avec chaque
>   taux cité depuis le BOFiP-Impôts, et où va la TVA (État, sécurité sociale, collectivités), d'après l'INSEE et
>   l'annexe « Évaluation des voies et moyens » au projet de loi de finances pour 2026.
> - **Dette publique** : la dette des administrations publiques au sens de Maastricht, trimestre par trimestre
>   (INSEE).
> - **Vérifier un chiffre** : comparer un chiffre entendu à la donnée officielle de même sujet, même période et même
>   périmètre, sans verdict.
>
> Chaque indicateur affiche sa source, sa période, son périmètre, son unité et ses limites, avec un lien vers la
> donnée brute. Le site ne produit ni classement de collectivités ni appréciation de leur gestion. Code source
> public (GitHub : Tuzilucas/Citoyen). Éditeur : Lucas Tuzi.

## 2. Jeux de données utilisés (à lier à la réutilisation)

| Jeu de données | Producteur | Adresse vérifiée | Usage sur le site |
| --- | --- | --- | --- |
| Comptes des communes 2018-2025 (`ofgl-base-communes`) | OFGL | Producteur : https://data.ofgl.fr/explore/dataset/ofgl-base-communes/ | Ma commune (lecture en direct) |
| Comptes consolidés des communes 2018-2025 | OFGL | Producteur : https://data.ofgl.fr/explore/dataset/ofgl-base-communes-consolidee/ | Ma commune |
| Comptes individuels des communes (fichier global) 2025 | DGFiP | data.gouv.fr : https://www.data.gouv.fr/datasets/comptes-individuels-des-communes-fichier-global-2025 | Ma commune (lecture en direct) |
| Fiscalité locale des particuliers | DGFiP | Producteur : https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/ | Ma taxe foncière (taux) |
| Code officiel géographique au 1er janvier 2026 | INSEE | Producteur : https://www.insee.fr/fr/information/8740222 | Liste des communes |
| Composition communale des EPCI à fiscalité propre 2026 | DGCL | Producteur : https://www.collectivites-locales.gouv.fr/etudes-et-statistiques/acces-aux-statistiques-par-thematique/perimetre-des-intercommunalites/liste-et-composition-des-epci-fiscalite-propre | Intercommunalité, population |
| Dette des administrations publiques au sens de Maastricht (trimestrielle) | INSEE | Producteur : https://www.insee.fr/fr/statistiques/2830301 | Dette publique |
| API Découpage administratif | DINUM (Etalab) | Producteur : https://geo.api.gouv.fr/decoupage-administratif | Recherche de commune (codes postaux) |
| Comptes des groupements à fiscalité propre 2018-2025 (`ofgl-base-gfp`) | OFGL | Producteur : https://data.ofgl.fr/explore/dataset/ofgl-base-gfp/ | Ma commune (intercommunalité), Ma taxe foncière |
| Dépenses des administrations publiques par fonction en 2025 (tableau 3.301) | INSEE | Producteur : https://www.insee.fr/fr/statistiques/8988847 | Où vont 1 000 € d'argent public |
| Impôts — données annuelles de 1995 à 2025 | INSEE | Producteur : https://www.insee.fr/fr/statistiques/2381408 | La TVA |

Deux sources de la page « La TVA » ne sont pas des jeux de données et n'ont donc pas de fiche à lier : l'annexe
« Évaluation des voies et moyens », tome I, au PLF 2026 (PDF publié par l'Assemblée nationale) et la doctrine
BOFiP-Impôts sur les taux de TVA. Elles sont citées dans la description longue.

Le registre complet (licences, dates de vérification, limites) est `data/sources.json`.

## 3. Marche à suivre (Lucas)

1. **Compte** : aller sur https://www.data.gouv.fr, « Se connecter », puis créer un compte (ou se connecter avec
   un compte existant). Utiliser l'adresse de contact du site, pas une adresse professionnelle. Confirmer l'adresse
   électronique par le lien reçu.
2. **Profil** : renseigner un nom d'affichage (par exemple « Information citoyenne » ou « Lucas Tuzi »). Une
   organisation n'est pas nécessaire pour un projet personnel.
3. **Nouvelle réutilisation** : depuis l'espace personnel, choisir « Publier » ou « Ajouter une réutilisation »
   (libellé exact non vérifié ; le formulaire se trouve aussi en bas de la fiche de chaque jeu de données, rubrique
   « Réutilisations »).
4. **Formulaire** : coller le titre, le lien, la description (partie 1), choisir le type et le thème, ajouter les
   mots-clés et téléverser l'image `apercu-accueil.png`.
5. **Jeux de données** : ajouter un à un les jeux de la partie 2. Dans le champ de recherche du formulaire, taper
   le titre du jeu et choisir la fiche dont le producteur est le bon (OFGL, DGFiP, INSEE, DGCL). Si un jeu n'a pas
   de fiche sur data.gouv.fr, le citer seulement dans la description longue.
6. **Relire et publier** : vérifier l'aperçu (image, liens), puis publier. La réutilisation apparaît alors sur la
   fiche de chaque jeu lié.
7. **Après publication** : noter l'adresse de la réutilisation dans `README.md` (rubrique « Sources » ou « À
   propos ») et la mettre à jour quand une page ou une source est ajoutée.
