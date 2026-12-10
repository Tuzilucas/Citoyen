# Architecture cible — intégration dans le site statique existant

Principe : **rien de nouveau côté technologie**. Mêmes langages (HTML, CSS, JavaScript sans bibliothèque ; Node 22
et Python 3 pour les scripts), même hébergement (GitHub Pages), même façon de tracer les données. Aucune
dépendance d'exécution nouvelle. Aucun serveur. Aucune clé.

## 1. Vue d'ensemble

```
            HORS DU NAVIGATEUR (scripts, lancés à la main ou par un workflow léger)
┌────────────────────────────────────────────────────────────────────────────────────┐
│ A. Discours                     B. Données                     C. Fiches             │
│ scripts/discours-dila.mjs       scripts/series-*.py            data/comparateur/     │
│  lit vp_discours.json (DILA)     lit les fichiers INSEE /        fiches/*.json        │
│  compte par trimestre et thème   Eurostat, rapproche valeur      (saisies à la main,  │
│  selon data/comparateur/         par valeur, empreinte sha256    visées par Lucas)    │
│  themes.json                                                                         │
│        │                               │                              │              │
│        ▼                               ▼                              ▼              │
│ data/comparateur/discours.json  data/indicators/*.json          contrôle automatique │
│ (quelques Ko : trim. × thème)   (format actuel, avec raw_check)  (tests unitaires)   │
└────────────────────────────────────────────────────────────────────────────────────┘
                                         │  Pull Request + tests + visa de Lucas
                                         ▼
            DANS LE NAVIGATEUR (GitHub Pages, fichiers statiques)
┌────────────────────────────────────────────────────────────────────────────────────┐
│ discours-et-chiffres.html  +  assets/js/comparateur.js (interface)                   │
│ fonctions pures ajoutées à assets/js/citoyen-lib.js (testées sous Node)              │
│ liens croisés : verifier.html, dette.html, depenses-publiques.html, tva.html         │
└────────────────────────────────────────────────────────────────────────────────────┘
```

## 2. Fichiers ajoutés (proposition)

| Fichier | Rôle | Taille attendue |
|---|---|---|
| `discours-et-chiffres.html` | Nouvelle page (nom à valider, voir MAQUETTE) | comme les autres pages |
| `assets/js/comparateur.js` | Affichage : choix du thème, double courbe SVG, fiches | ~400 lignes [Hypothèse] |
| `assets/js/citoyen-lib.js` (ajouts) | Fonctions pures : agrégation trimestrielle, statut de comparabilité, formatage, contrôle des mots interdits | ~150 lignes [Hypothèse] |
| `data/comparateur/themes.json` | Pour chaque thème : descripteurs DILA retenus, indicateurs liés, version, date | < 5 Ko |
| `data/comparateur/discours.json` | Comptes trimestriels par thème et total du trimestre, par type d'émetteur, avec source, date et empreinte du fichier DILA lu | < 50 Ko |
| `data/comparateur/fiches/<id>.json` | Une fiche par affirmation (format § 4) | < 3 Ko chacune |
| `data/indicators/<série>.json` | Séries longues ajoutées (dépense publique en % du PIB, prélèvements obligatoires, dette trimestrielle prolongée) | format actuel |
| `scripts/discours-dila.mjs` | Lecture en flux du fichier DILA (242 Mo le 10/12/2026, 154 115 notices) sans tout charger en mémoire, comptage, écriture de `discours.json` | Node seul |
| `scripts/series-*.py` | Rapprochement des séries avec le fichier officiel, sur le modèle de `depenses-publiques.py` | Python seul |
| `tests/unit/comparateur.test.cjs` | Agrégation, statuts, mots interdits, cohérence fiches ↔ indicateurs | — |
| `tests/e2e/audit.spec.cjs` (ajouts) | Page à 320/390/1280 px, clair/sombre, contraste, aucune erreur, aucun chiffre sans source | — |

Aucun fichier existant n'est supprimé. `verifier.html` reçoit seulement un lien vers la nouvelle page.

## 3. Mise à jour des données

| Donnée | Fréquence de la source | Mise à jour proposée | Coût GitHub Actions |
|---|---|---|---|
| Discours DILA | Fichier refait chaque jour | **Mensuelle**, par l'extension de la sentinelle existante (le 3 du mois) : elle télécharge, compte, et **ouvre une Pull Request** si les comptes changent. Aucune publication automatique. | 1 exécution/mois, quelques minutes, **aucun artefact** (leçon KI-023) |
| Séries INSEE / Eurostat | Trimestrielle (dette) ou annuelle (comptes nationaux, fin mai puis révisions) | À la main, avec le skill `mise-a-jour-donnees`, quand la sentinelle signale un nouveau fichier | 0 |
| Fiches d'affirmations | À la demande | À la main, Pull Request, visa de Lucas | tests sur la PR seulement |

Variante sans aucun workflow (si Lucas préfère) : le script DILA est lancé à la main une fois par mois.

## 4. Format d'une fiche (proposition)

```json
{
  "id": "dette-2026-11-exemple",
  "theme": "dette-publique",
  "affirmation": {
    "texte": "citation exacte, entre guillemets",
    "auteur": "Nom, qualité au moment des faits",
    "type_emetteur": "Gouvernement | Parlement | Élu local | Média | Institution | Autre",
    "date": "AAAA-MM-JJ",
    "lieu": "émission, séance, article…",
    "source": { "titre": "…", "url": "…", "editeur": "…", "consulte_le": "AAAA-MM-JJ" }
  },
  "lecture": { "sujet": "…", "periode": "…", "perimetre": "…", "unite": "…", "non_precise": ["periode"] },
  "reference": { "indicateur": "data/indicators/dette-publique-france.json", "champ": "…", "valeur": 0,
                 "publiee_le": "AAAA-MM-JJ", "statut_donnee": "provisoire" },
  "statut_comparaison": "concorde | ecart | sous_reserve | non_comparable | pas_encore_mesurable | prevision",
  "explication": "texte court, relu",
  "limites": ["…"],
  "publication_approval": { "approved_by": "Lucas", "approved_on": "AAAA-MM-JJ" },
  "historique": [{ "date": "AAAA-MM-JJ", "changement": "création" }]
}
```

La valeur de référence n'est **jamais recopiée à la main** : le test vérifie qu'elle est identique à celle du
fichier d'indicateur désigné (même principe que `valeurs-publiees.test.cjs`).

## 5. Nouvelles dépendances

Aucune. Lecture du JSON DILA en flux avec Node seul (pas de bibliothèque d'analyse JSON en flux : le fichier est un
tableau de notices, découpable notice par notice). Si cela se révèle trop fragile en mission 1, l'alternative est
Python (`json` + lecture par blocs) déjà utilisé par les scripts du dépôt.

## 6. Ce qui est volontairement écarté

| Option | Pourquoi écartée en V1 |
|---|---|
| Collecte RSS des médias + classement automatique | Interdit par les conditions de plusieurs médias (réservation TDM), flux d'un jour seulement, biais du panel |
| GDELT (volume mondial d'articles) | Fenêtre de 3 mois glissants pour l'API, traduction automatique, méthode opaque, limite d'une requête toutes les 5 s constatée ; à réévaluer en V2 comme simple contexte |
| Classement des discours par IA | Règle du dépôt (pas de publication IA sans visa) ; les descripteurs DILA suffisent |
| Base de données, serveur, framework, bibliothèque de graphiques | Inutiles pour quelques Ko de données ; contraires à l'architecture actuelle |
| Réutiliser la collecte de Pièces à l'appui | Périmètre électoral, dépôt privé, risque juridique en cours d'examen |

## 7. Sécurité et vie privée

- Aucune donnée personnelle collectée sur les visiteurs ; GoatCounter inchangé.
- Les fiches citent des **responsables publics dans l'exercice de leurs fonctions** ; pas de particuliers.
- La politique de sécurité (CSP) de la nouvelle page n'autorise que le site et GoatCounter (aucune donnée lue en
  direct dans le navigateur pour ce comparateur).
- Relecture par l'agent `security-reviewer` avant la mise en ligne.
