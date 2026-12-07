---
name: cartographier
description: Tenir à jour la carte (CARTE.md) de chaque dossier du dépôt — rôle du dossier, sous-dossiers, fichiers décrits d'une ligne, liens parent et racine, arborescence complète à la racine — pour qu'on ne perde jamais rien et qu'on circule dans tout le dépôt. À utiliser au début d'un travail (lire la carte du dossier avant d'y toucher) et à la fin de chaque modification qui ajoute, déplace, renomme ou supprime un fichier ou un dossier, avant le commit ; aussi quand on demande où se trouve quelque chose ou à quoi sert un dossier.
---

# Cartographier le dépôt

Chaque dossier a une carte `CARTE.md` (outil `scripts/carte.mjs`, source : STRUCTURE-PROJET/04-outillage/carte).
Elles sont la mémoire de l'arborescence : un dossier sans carte à jour est une perte d'information.

## Avant de travailler
1. Lire `CARTE.md` à la racine (section « Arborescence ») pour situer le travail, puis la carte du dossier visé.
2. Chercher ce qui existe déjà (carte + `grep`) avant de créer un fichier : ne pas dupliquer.

## Après chaque modification de fichiers (avant le commit)
1. `npm run carte` (ou `node scripts/carte.mjs`) : crée et met à jour toutes les cartes.
2. Ouvrir les cartes modifiées (`git status`) et **décrire à la main** ce qui est marqué « À décrire » :
   - **Rôle** d'un nouveau dossier : une ou deux phrases, ce qu'il contient et pourquoi il existe.
   - **Description** d'un nouveau fichier : une ligne, ce qu'il fait (pas son nom reformulé).
   - Mieux encore : écrire un commentaire de tête dans le fichier lui-même ; la carte le reprend toute seule.
3. Relancer `npm run carte`, puis `npm run carte:verifier` (c'est tout `npm run check` dans ce dépôt) : 0 carte périmée.
4. Commiter les cartes **avec** le changement qu'elles décrivent (même commit ou même PR).

## Règles
- Ne jamais modifier à la main les tableaux en dehors de la colonne Description et du texte « Rôle » : le reste est
  recalculé. Une description automatique (marqueur invisible `<!--a-->`) se remplace en écrivant la sienne.
- Pas de carte dans un dossier où un fichier en plus serait nuisible (ici les sous-dossiers de `data/`, servis tels
  quels au navigateur) : le déclarer dans `carte.json` (`decrire_depuis_parent`) ; il est alors décrit dans la carte du
  parent.
- Dépôt généré (site construit) : `"racine_seulement": true` dans `carte.json`.
- Un dossier ou un fichier supprimé disparaît de sa carte au passage suivant : vérifier qu'aucune autre carte ou doc
  n'y renvoie encore (`grep`).
- Ce dépôt n'a pas de crochet avant poussée : lancer `npm run check` à la main avant chaque poussée. S'il échoue :
  `npm run carte`, décrire, commiter ; ne jamais contourner un contrôle (`--no-verify` compris).
