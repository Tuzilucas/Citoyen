---
name: incident-triage
description: Diagnostiquer et corriger un incident sur n'importe quel projet issu d'un moule STRUCTURE-PROJET (fonctionnalité cassée, donnée erronée publiée, déploiement en échec, contrôle ou crochet qui bloque, faille signalée) avec reproduction, test de non-régression et entrée dans ERROR_LOG.md. À utiliser dès que l'utilisateur signale que quelque chose ne marche pas ou qu'une erreur est en ligne.
---

# Traiter un incident

Version du socle, adaptée au dépôt Citoyen (site statique publié par GitHub Pages depuis `main`). Les commandes et règles propres au projet sont dans `CLAUDE.md` (sections « Commandes », « Règles non négociables » et « Contrôles obligatoires avant publication ») ; ce dépôt n'a pas de `docs/RUNBOOK.md`.

1. **Classer** : composant (donnée ou contenu, interface, logique, base de données, sécurité, déploiement, outillage), gravité :
   - critique : information fausse ou donnée personnelle en ligne, faille exploitable, service indisponible ;
   - haute : fonctionnalité principale cassée ;
   - moyenne : contournement possible ;
   - faible : gêne mineure.
2. **Mesure immédiate si critique** : retirer ou masquer l'élément fautif, ou revenir à la version précédente (`git revert` sur une branche, puis Pull Request vers `main` : jamais de commit direct sur `main`). Dire clairement à l'utilisateur ce qu'il doit faire lui-même (exécuter un SQL, désactiver un lien de paiement, révoquer une clé…).
3. **Chercher** un cas similaire dans `ERROR_LOG.md` et dans les leçons apprises du moule d'origine.
4. **Reproduire** avec la commande minimale : `npm run check` d'abord, puis `npm run test:unit` (fonctions pures, cohérence des JSON) ou `npm run test:e2e` (recette Playwright 320 à 1440 px, réponses des API simulées), capture d'écran si c'est visuel. Noter la sortie exacte ; ne jamais supposer un résultat.
5. **Écrire le test qui échoue** (`tests/unit/` ou `tests/e2e/audit.spec.cjs`) ou le contrôle qui l'aurait attrapé, et constater qu'il échoue avant la correction.
6. **Corriger** de façon ciblée, puis `npm run check` (0 erreur) et `npm test` (tests unitaires et recette Playwright ; ce dépôt n'a pas de crochet avant poussée : à lancer à la main). Une donnée erronée se corrige contre sa source officielle, jamais par une valeur devinée (règles non négociables de `CLAUDE.md`).
7. **Consigner** une ligne dans `ERROR_LOG.md` : `INC-NNN`, date, composant, gravité, description, cause (ou hypothèse signalée comme telle), correctif, statut. Jamais « résolu » avant que les vérifications passent.
8. **Reporter au moule** si la parade est réutilisable : leçon apprise et test ou contrôle (skill `feed-structure`).

Interdit : désactiver un test ou un contrôle pour débloquer ; pousser avec `git push --no-verify` pour faire passer un correctif ; mettre un secret ou une donnée personnelle dans le journal ou dans un test.
