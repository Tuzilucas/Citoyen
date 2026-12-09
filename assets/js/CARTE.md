# assets/js/ — carte du dossier

[↑ dossier parent](../CARTE.md) · [⌂ racine](../../CARTE.md)

## Rôle

Scripts exécutés dans le navigateur.<!--a-->

## Fichiers

| Fichier | Description |
|---|---|
| `anciennes-ancres.js` | Redirige les anciennes adresses de la page unique (index.html#glossaire, #taxe-personnelle…) vers la page et l’ancre qui portent la section ; chargé par l’accueil. |
| `app.js` | Interface du site : recherche d'une commune, affichage des indicateurs et des sources. |
| `citoyen-lib.js` | Fonctions pures partagées par app.js (navigateur) et par les tests unitaires (Node). Aucune dépendance, aucun accès au DOM ni au réseau.<!--a--> |
| `citoyen-lib.js` | Fonctions pures partagées par app.js (navigateur) et par les tests unitaires (Node). Aucune dépendance, aucun accès au DOM ni au réseau.<!--a--> |
| `citoyen-lib.js` | Fonctions pures partagées par app.js (navigateur) et par les tests unitaires (Node). Aucune dépendance, aucun accès au DOM ni au réseau.<!--a--> |
| `compteur.js` | Compteur de visites affiché en pied de page : total des pages vues d'Information citoyenne, lu dans GoatCounter (même compteur que Pièces à l’appui), caché si les totaux sont indisponibles. |
| `depenses-publiques.js` | Page « Où vont 1 000 € d’argent public » : pose la largeur des barres de la liste d’après les montants déjà écrits dans le HTML ; ne lit ni n’envoie aucune donnée. |
| `taxe-fonciere.js` | Outil « Comprendre ma taxe foncière » : répartition « Où va votre argent ? » et contrôle base × taux voté (calculs purs testés, affichage) ; rien n’est envoyé. |

<!-- carte:fin — généré par carte.mjs (STRUCTURE-PROJET/04-outillage/carte). Écrire à la main : le texte de « Rôle » et la colonne Description ; ne pas toucher au reste (recalculé). -->
