# Plan d'implémentation

S'insère dans le plan 90 jours (`PLAN_ACTION_90_JOURS.md`) : la phase 1 (stabiliser) reste prioritaire. Le
comparateur est une nouvelle fonction : selon la règle du plan, elle ne démarre qu'avec un besoin démontré ou un
GO explicite de Lucas. Effort exprimé en sessions de travail d'assistant (S) et en temps de Lucas (L). **[Hypothèse]**

## Mission 0 — Audit et conception (cette livraison)

Livrables : les 7 documents. Aucun dépôt modifié. **Fait le 10/12/2026.** GO de Lucas pour la mission 1 le 10/12/2026 ;
les documents sont versés ici tels que livrés, puis tenus à jour.

## Mission 1 — Préparation technique (après le premier GO)

| # | Étape | Dépend de | Critère de validation |
|---|---|---|---|
| 1.1 | Branche dédiée dans `Citoyen`, documents de conception versés dans `docs/comparateur/` | GO | PR ouverte, cartes à jour |
| 1.2 | `scripts/discours-dila.mjs` : lecture en flux, comptes trimestriels par descripteur et type d'émetteur | 1.1 | Script relancé deux fois → fichier identique ; comptes rapprochés à la main sur 3 trimestres et 3 thèmes |
| 1.3 | `data/comparateur/themes.json` : liste des descripteurs DILA par thème, **proposée par l'assistant, validée par Lucas** | 1.2 | Chaque descripteur justifié par 3 exemples de notices |
| 1.4 | Séries officielles : dépense publique en % du PIB (INSEE, recoupée Eurostat), taux de prélèvements obligatoires (série exacte à identifier), dette trimestrielle prolongée sur 10 ans | 1.1 | Rapprochement machine valeur par valeur (`raw_check`), empreinte, licence au registre |
| 1.5 | Inscription des sources au registre (`data/sources.json`) : DILA, Eurostat, INSEE ; preuves de licence | 1.2, 1.4 | Test du registre vert |
| 1.6 | Fonctions pures + tests unitaires (agrégation, statuts, mots interdits) | 1.2 | Tests rouges avant, verts après ; un essai de mutation par fonction |
| 1.7 | Décision sur le workflow (sentinelle étendue ou script à la main) | Lucas | Choix écrit |

Effort : 2 à 3 S ; L : 1 h (descripteurs, workflow). Rien n'est publié sur le site en mission 1.

## Mission 2 — Développement et livraison (après le dernier GO)

| # | Étape | Dépend de | Critère de validation |
|---|---|---|---|
| 2.1 | Page `discours-et-chiffres.html`, menu, liens croisés, image d'aperçu, plan du site | M1 | Tests de page existants étendus (h1, menu, CSP, contraste, 320 px, sombre) |
| 2.2 | Graphiques SVG (indicateur ; volume de discours + total) et tableaux équivalents | 2.1 | Valeurs affichées = fichiers (test) ; lecteur d'écran : titre et description |
| 2.3 | Fiches : format, contrôle automatique, affichage, partage, impression | 2.1 | Une fiche avec un mot interdit ou une valeur ≠ indicateur fait échouer les tests |
| 2.4 | **Cinq premières fiches par thème** (15), sélection selon la règle publiée, équilibre par type d'émetteur | 2.3 | Visa de Lucas sur chaque fiche ; tableau d'équilibre affiché |
| 2.5 | Méthode publiée (« Comment lire », `en-savoir-plus.html#methode`), glossaire complété | 2.1 | Relecture de Lucas |
| 2.6 | Documentation (README, RUNBOOK, CLAUDE.md, cartes, JOURNAL), `security-reviewer`, porte de qualité `livraison-coordonnee` | tout | « la livraison peut être acceptée » ; 0 anomalie P0/P1 |
| 2.7 | Mise en ligne par fusion de la PR (accord explicite de Lucas) | 2.6 | Page en ligne vérifiée, compteur actif |

Effort : 4 à 6 S ; L : relecture des 15 fiches (≈ 15 × 10 min) + validation finale.

## Après la V1 (phase 4 du plan 90 jours)

Mesurer avant d'ajouter : visites de la page, fiches les plus ouvertes, demandes reçues. Puis seulement : V2
(budget de l'État annonce ↔ exécution, collectivités via OFGL), et réévaluation d'un indicateur médias (licence
d'un éditeur, ou GDELT en simple contexte).

## Dépendances externes et décisions attendues

| Sujet | Qui | Bloquant pour |
|---|---|---|
| Nom de la page, place dans le menu | Lucas | 2.1 |
| Descripteurs DILA par thème | Lucas (sur proposition) | 1.3 |
| Workflow mensuel ou script à la main | Lucas | 1.7 |
| Fiches sur des personnes candidates pendant la campagne | Lucas (par défaut : non) | 2.4 |
| Avis d'un juriste sur la citation d'articles de presse (titre + lien saisis à la main) | juriste | 2.4 (fiches « média ») |
| Collecte RSS existante de Pièces à l'appui (hors mission) | Lucas, juriste | — |

## Risques et parades

| Risque | Gravité | Parade |
|---|---|---|
| Accusation de partialité (choix des affirmations) | Élevée | Règle de sélection publiée, tableau d'équilibre, aucun jugement, visa humain |
| Erreur de chiffre ou de lecture | Élevée | Valeur jamais recopiée (test), statut « sous réserve » par défaut, procédure de correction visible |
| Droit de la presse / TDM | Élevée | Aucun aspirateur de médias ; citations saisies à la main, courtes, avec lien ; avis juriste |
| Fonds DILA mal compris (ce n'est pas « les médias ») | Moyenne | Limite affichée en permanence (« déclarations de l'exécutif »), part dans le total du trimestre affichée |
| Changement du format DILA | Moyenne | Contrôle de format dans le script, issue ouverte, rien publié automatiquement |
| Charge de relecture pour Lucas | Moyenne | V1 limitée à 15 fiches ; rythme ensuite fixé par Lucas |
| Quota GitHub (minutes, stockage) | Faible | Une exécution par mois au plus, aucun artefact |
