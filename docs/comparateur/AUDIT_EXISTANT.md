# Audit de l'existant — briques réutilisables et contraintes

Relevé du 10/12/2026 sur `Tuzilucas/Citoyen` (branche `main`) et, pour comparaison, `Tuzilucas/FRANCE_2027-code-source`
(Pièces à l'appui, `origin/main` e59381a). Lecture seule.

## 1. Information citoyenne en bref [Vérifié le 10/12/2026]

- Site **statique**, sans framework, sans étape de construction, sans serveur, sans secret ; publié par GitHub
  Pages (`https://tuzilucas.github.io/Citoyen/`). Dépôt **public**.
- 10 pages HTML : accueil, commune, taxe foncière, dépenses publiques, TVA, dette, vérifier, en savoir plus,
  à propos, 404.
- JavaScript : `assets/js/citoyen-lib.js` (fonctions pures, testées sous Node), `app.js` (interface),
  un fichier par outil (`taxe-fonciere.js`, `tva.js`, `depenses-publiques.js`), `compteur.js` (GoatCounter).
- Données : `data/indicators/*.json` (5 jeux nationaux), `data/entities*` (34 875 communes), `data/sources.json`
  (18 sources, chacune avec licence, preuve de licence, empreinte, statut de validation), `data/JOURNAL.md`.
- Scripts Python de rapprochement avec le fichier officiel : `scripts/depenses-publiques.py`, `scripts/tva.py` ;
  sentinelle mensuelle `scripts/sentinelle.mjs` (workflow le 3 du mois, ouvre une issue en cas de changement).
- Tests : 195 unitaires (`node --test`), 334 de bout en bout (Playwright, réponses des services simulées),
  `valeurs-publiees.test.cjs` (chaque nombre écrit dans une page est rattaché à sa source), cartes des dossiers.
- Règles non négociables (CLAUDE.md) : rien d'inventé, période / périmètre / unité / statut / source / formule /
  limites / date de vérification pour chaque indicateur ; jamais « vrai » ou « faux » sans concordance ; pas de
  publication d'analyse IA sans validation humaine ; aucun classement de collectivités.
- Identité visuelle « Le panneau » : indigo `#4b2fd8` (`#a493ff` en sombre), lilas, Archivo + Source Sans 3
  auto-hébergées, cartes arrondies, aucun symbole national, politique ou religieux. Graphiques en **SVG dessinés
  à la main** (fonctions `barres()` dans `depenses-publiques.js` et `tva.js`), sans bibliothèque.

## 2. Briques réutilisables

| Brique | Où | Réutilisation pour le comparateur |
|---|---|---|
| Page « Vérifier un chiffre entendu » | `verifier.html`, `app.js` (formulaire `claim-form`) | **Point d'entrée naturel**. Elle compare déjà une affirmation saisie à la référence INSEE de la dette, avec la règle « jamais vrai/faux ». Le comparateur en est l'extension « dans le temps ». À garder telle quelle. |
| Format d'indicateur traçable | `data/indicators/*.json` (`source`, `raw_check`, `publication_approval`, `caveats`) | **Modèle à reprendre tel quel** pour les séries du niveau B et pour les fiches de comparaison. |
| Rapprochement machine avec le fichier officiel | `scripts/depenses-publiques.py`, `scripts/tva.py` | Même méthode pour les nouvelles séries (lecture du fichier, empreinte, comparaison valeur par valeur). |
| Test « chaque valeur publiée a sa source » | `tests/unit/valeurs-publiees.test.cjs` | À étendre à la nouvelle page : un chiffre ajouté sans source fait échouer les tests. |
| Registre des sources | `data/sources.json` | Ajouter DILA, Eurostat, séries INSEE supplémentaires, avec la preuve de licence. |
| Sentinelle | `scripts/sentinelle.mjs`, `.github/workflows/sentinelle.yml` | Même principe pour la mise à jour des données : comparer, ouvrir une issue, ne rien publier seul. |
| Graphiques SVG sans bibliothèque | `barres()` | Base d'une courbe double « discours / chiffres ». Pas de nouvelle dépendance. |
| Partage, rapport PDF, partage par section | `app.js` (`initSectionShare`, `printReport`) | Chaque fiche de comparaison est partageable et imprimable sans code nouveau. |
| Glossaire (57 définitions) | `en-savoir-plus.html` | Liens depuis les fiches (dette de Maastricht, prélèvements obligatoires, euros constants…). |
| Mesure d'audience sans cookie | `compteur.js` (GoatCounter `citoyen-info`) | Mesurer l'usage réel de la page avant d'ajouter des thèmes. |

### Dans Pièces à l'appui (même propriétaire)

| Brique | Où | Constat | Réutilisation |
|---|---|---|---|
| Collecte RSS | `ingestion/connectors/rss.ts`, `ingestion/pipeline.ts`, workflow `collect.yml` quotidien | 31 flux (19 médias politiques, partis, Élysée, CNCCFP) ; 3 738 articles depuis septembre 2026 ; URL canonique, plafond par flux, rapport et alerte d'échec | **Concepts** (URL canonique, idempotence, statut « partiel », alerte) : oui. **Code et flux** : non, voir le risque juridique ci-dessous. |
| Modèle « affirmation attribuée » | `data/collections/claims.json` (44 entrées : `text`, `attributed_to`, `stated_at`, `evidence`, `verification_status`) | Bon modèle de champs | Reprendre les noms de champs pour les fiches d'affirmations. |
| Regroupement d'articles | champ `event_cluster_id` des articles | Prévu, peu utilisé | Idée reprise pour regrouper les reprises d'une même déclaration. |

## 3. Contraintes et risques constatés

1. **Conditions d'utilisation des médias** [Vérifié le 10/12/2026] : franceinfo (France Télévisions) interdit,
   sauf autorisation écrite, « toute forme d'accès automatisé […] dans le but d'extraire, copier, réutiliser,
   analyser », y compris les **métadonnées**, et réserve la fouille de textes (CPI L. 122-5-3) ; franceinfo,
   Le Figaro, Ouest-France et RFI publient une réservation TDM (`/.well-known/tdmrep.json`, `tdm-reservation: 1`).
   → Un comptage automatique d'articles de ces médias n'est pas possible sans licence.
   → **Conséquence pour l'existant** : la collecte RSS de Pièces à l'appui lit le flux franceinfo et d'autres
   médias concernés. C'est une anomalie juridique **P1 hors de la mission**, signalée à Lucas, rien modifié.
2. **Flux RSS courts** [Vérifié le 10/12/2026] : franceinfo, Le Monde et BFM ne gardent que les articles du jour
   (20 à 30) ; aucun historique n'est récupérable par flux.
3. **GitHub Actions** : la consigne du projet limite les workflows à des contrôles légers ; le quota de stockage
   des artefacts du compte est atteint (KI-023, 09/12/2026). Tout nouveau workflow : sans artefact, court, peu fréquent.
4. **Pas de serveur** : tout calcul lourd (lecture du fichier DILA de 231 Mo) se fait hors du navigateur et
   produit un petit fichier agrégé publié avec le site.
5. **Conteneur de développement** : data.gouv.fr n'y répond pas en direct ; INSEE, Eurostat, DILA, OFGL,
   data.economie.gouv.fr y répondent [Vérifié le 10/12/2026].
6. **Charge de relecture** : chaque fiche d'affirmation exige une validation humaine (règle du dépôt) ; c'est le
   vrai goulot d'étranglement, pas le code.

## 4. Ce qu'il ne faut pas faire

- Ne pas créer un second site ni un troisième projet (plan 90 jours : « pas de troisième projet »).
- Ne pas ajouter de framework, de base de données ni de bibliothèque de graphiques.
- Ne pas dupliquer `verifier.html` : la nouvelle page s'y rattache.
- Ne pas brancher le comparateur sur la collecte de Pièces à l'appui (périmètre électoral, risque juridique ci-dessus).
