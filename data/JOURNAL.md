# Journal des versions de données

Une ligne par changement des données publiées dans `data/` (jamais les données lues en direct par le navigateur :
OFGL, DGFiP, geo.api.gouv.fr). Les plus récentes en haut. Procédures : `RUNBOOK_MAINTENANCE.md`. Pour revenir à une
version : commit indiqué ici, puis §1 du runbook.

Dates au format JJ/MM/AAAA. « Commit » : commit Git qui a publié la version (avant le 26/11/2026, l’historique
vient du dépôt d’origine et n’est pas dans ce dépôt).

| Date | Jeu | Version ou période | Changement | Contrôle | Commit |
|---|---|---|---|---|---|
| 10/12/2026 | `indicators/tva.json`, `sources.json` | TVA 1995-2025 (INSEE, 28/08/2026) ; partage 2024 (annexe au PLF 2026) | Ajout : montant annuel de la TVA et de cinq autres impôts (INSEE), passage TVA brute → nette → part de l’État (exécution 2024, prévisions 2025-2026), quatre taux et assiette (citations) ; empreintes consignées ; page « La TVA ». Licence de l’annexe : « Non établi ». | `scripts/tva.py` (58/58), `tests/unit/tva.test.cjs` | branche `claude/section-tva` |
| 09/12/2026 | `indicators/depenses-publiques-fonctions-2025.json`, `sources.json` | année 2025 (INSEE, 03/12/2026) | Ajout : dépenses des administrations publiques par fonction (COFOG, tableau 3.301), total 1 714,1 Md€ (57,3 % du PIB), calculs « sur 1 000 € » ; empreintes des fichiers consignées ; page « Où vont 1 000 € d’argent public ». | `scripts/depenses-publiques.py` (80/80), `tests/unit/depenses-publiques.test.cjs` | branche `wt2/national` |
| 09/12/2026 | `sources.json` | 2018-2025 (OFGL) | Ajout : comptes des groupements à fiscalité propre de l’OFGL (`ofgl-base-gfp`, Licence Ouverte v2.0, adresse d’API réellement appelée, limites) pour le bloc « Votre intercommunalité » et la part « Intercommunalité » de la taxe foncière ; usage du jeu des communes complété (code de l’intercommunalité, évolution sur plusieurs années, fiche « en 5 chiffres »). Aucune donnée publiée dans `data/` changée. | `tests/unit/demandes-commune.test.cjs`, `tests/unit/licences.test.cjs` | branche `wt2/commune` |
| 09/12/2026 | `indicators/revalorisation-valeurs-locatives.json`, `sources.json` | 2023 à 2026 | Ajout : revalorisation forfaitaire nationale des valeurs locatives (2026 : 1,008 soit +0,8 %, impots.gouv.fr et notice 1259 COM 2026 ; 2023 à 2025 : +7,1 %, +3,9 %, +1,7 %, note DGCL du REI 2025), citations et empreintes consignées ; usages OFGL et DGFiP de la page taxe décrits dans le registre. | `tests/unit/taxe-reperes.test.cjs` | branche `claude/taxe-utile-2026-12-09` |
| 09/12/2026 | `indicators/dette-publique-composition-2026-T2.json` | T2 2026 | Visa de publication de Lucas consigné (statut et page « Dette publique »). | rapprochement INSEE 13/13 + visa écrit | cette PR |
| 09/12/2026 | `sources.json` | — | Licence de geo.api.gouv.fr : recherche faite (fiche data.gouv.fr, documentation, dépôt du code) ; aucune licence nommée pour les données, statut « Non établi » précisé. | relecture des pages officielles | cette PR |
| 09/12/2026 | `indicators/dette-publique-composition-2026-T2.json` | T2 2026 (INSEE, 29/09/2026) | Aucun chiffre changé. Rapprochement automatique avec le fichier de données complémentaires de la publication n° 239 (empreinte consignée) : 13 valeurs sur 13 identiques ; visa humain en attente. | `tests/unit/regles-claude.test.mjs` | branche `wt/donnees` |
| 09/12/2026 | `entities/communes/*.json`, `entities.json` | COG et DGCL 2026 | Aucune donnée changée. Statut `verified_from_insee_cog_2026` renommé `ingestion_automatique_cog_2026` (34 875 communes) ; empreintes des fichiers sources consignées ; les fichiers retéléchargés le 09/12/2026 reproduisent le socle à l’identique (codes postaux non recontrôlés). | `tests/unit/donnees.test.mjs` | branche `wt/donnees` |
| 09/12/2026 | `sources.json` | — | Registre aligné sur l’usage réel : adresses d’API appelées (OFGL, DGFiP, geo.api.gouv.fr), usage par le site, fréquence de publication, dernière version ; source DGFiP 2025 décrite comme lue en direct (et non « fichier non récupéré »). | `tests/unit/donnees.test.mjs` | branche `wt/donnees` |
| 09/12/2026 | `communes/finances/*.json` | exercice 2025 | Aucun montant changé : limite et définition de l’annuité de la dette alignées sur le glossaire. | `tests/unit/indicateurs-qualite.test.cjs` | branche `wt/donnees` |
| 07/12/2026 | `sources.json` | — | Licences vérifiées et datées ; source des taux DGFiP ajoutée. | `tests/unit/licences.test.cjs` | `4001534`, `231d3b5` |
| 07/12/2026 | `communes/finances/*.json` | exercice 2025 | Statut, limites et dates de chaque indicateur (schéma 2.1.0) ; aucun montant changé. | `tests/unit/indicateurs-qualite.test.cjs` | `58d06bd` |
| 07/12/2026 | `indicators/dette-publique-france.json` | T2 2026 (INSEE, 29/09/2026) | 12 observations rapprochées du XLSX INSEE (empreinte consignée) ; publication validée par Lucas. | `tests/unit/regles-claude.test.mjs` | `5d9d8c8` |
| 26/11/2026 | tout `data/` | — | Import dans ce dépôt (cartes des dossiers). | — | `f108ab0` |
| 23/10/2026 | `entities.json`, `entities/` | COG et DGCL 2026 | Socle commun construit par `scripts/socle/construire-socle.py` (34 875 communes, 1 253 EPCI). | contrôles manuels de Fameck | dépôt d’origine |
| 23/10/2026 | `communes/finances/*.json` | exercice 2025 | Fiches de référence (01001, 57206, 69123) produites depuis l’API de l’OFGL. | — | dépôt d’origine |
| 22/10/2026 | `indicators/dette-publique-composition-2026-T2.json` | T2 2026 | Transcription de la publication INSEE n° 239. | relecture humaine | dépôt d’origine |
| 21/10/2026 | `indicators/dette-publique-france.json` | T2 2026 | Transcription du tableau INSEE (12 trimestres). | relecture humaine | dépôt d’origine |
