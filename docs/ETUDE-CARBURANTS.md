# Prix des carburants : étude de faisabilité

Rédigée le 09/12/2026. Étude seulement : rien n'est ajouté au site. Trois consultations web (recherche, fiche
data.gouv.fr du flux instantané v2). Ce qui n'a pas été vérifié est marqué « non vérifié ».

## 1. Source officielle

| Élément | Constat |
| --- | --- |
| Jeu | « Prix des carburants en France - Flux instantané - v2 » |
| Producteur | Ministères économiques et financiers (DGCCRF indiquée comme créatrice et éditrice) |
| Fiche data.gouv.fr | https://www.data.gouv.fr/datasets/prix-des-carburants-en-france-flux-instantane-v2-amelioree |
| Portail d'origine (API) | https://data.economie.gouv.fr/explore/dataset/prix-des-carburants-en-france-flux-instantane-v2/ |
| Site public des prix | https://www.prix-carburants.gouv.fr/ |
| Flux bruts du producteur | https://donnees.roulez-eco.fr/opendata/instantane_ruptures (cité par la fiche) ; flux du jour https://donnees.roulez-eco.fr/opendata/jour (cité par un résultat de recherche, non ouvert) |
| Licence | Licence Ouverte / Open Licence 2.0 (fiche data.gouv.fr, consultée le 09/12/2026) : réutilisation libre avec mention de la source et de la date de mise à jour |
| Fréquence | Mise à jour toutes les 10 minutes (« temps réel ») ; moissonnage data.gouv.fr toutes les 15 minutes |
| Couverture | Depuis le 7 mars 2023 pour le flux v2 ; dernière mise à jour vue : 08/12/2026 |
| Contenu | Une ligne par point de vente : adresse, position, carburants proposés, prix et date de chaque prix, ruptures, services |
| Historique | Fichiers annuels publiés par le producteur sur prix-carburants.gouv.fr (rubrique données ouvertes) : **non vérifié** dans cette étude (adresse, format et poids à relever) |
| Volume | Non mesuré. Ordre de grandeur attendu : environ 10 000 stations en France ; le flux complet pèse plusieurs Mo (non vérifié), l'historique annuel bien davantage |

## 2. Faisabilité sur un site statique

- **Lecture en direct** : le portail data.economie.gouv.fr (Opendatasoft) est déjà autorisé par la politique de
  sécurité du site (`connect-src`) et déjà interrogé pour la DGFiP. Son API permet de filtrer par commune, code
  postal ou distance et de ne demander que quelques lignes : quelques Ko par recherche, sans serveur. L'en-tête CORS
  de ce jeu précis reste à tester depuis le site (non vérifié ; il fonctionne pour les autres jeux du même portail).
- **Flux bruts roulez-eco.fr** (ZIP de XML) : inutilisables directement dans le navigateur (poids, format, CORS non
  garanti, domaine à ajouter à la politique de sécurité). Il faudrait un traitement automatique (GitHub Actions)
  qui publierait des fichiers allégés ; le quota de minutes d'Actions de Lucas est limité, et des prix publiés avec
  un retard de plusieurs heures perdraient leur intérêt.
- **Historique** : un résumé mensuel par département (prix moyen par carburant) tiendrait en quelques dizaines de
  Ko, mais demande un calcul hors ligne à partir des fichiers annuels, à documenter et tester.
- **Disponibilité** : une discussion data.gouv.fr de 2025 signalait un certificat expiré sur l'API
  data.economie.gouv.fr ; le site doit afficher clairement « service indisponible » sans inventer de prix.

## 3. Ce qu'on pourrait afficher

1. **Prix près de chez moi** : après la recherche de commune, les stations de la commune ou dans un rayon de
   quelques km, avec le prix, sa date de mise à jour et la source. Le plus simple et le plus utile.
2. **Évolution** : prix moyen mensuel d'un carburant dans le département, sur un ou deux ans (calcul hors ligne).
3. **Part des taxes dans le prix** : décomposer un litre en accise sur les énergies (ex-TICPE), TVA à 20 % et
   reste (produit, transport, marge). Les tarifs d'accise sont fixés par la loi (code des impositions sur les biens
   et services) et publiés par l'administration des douanes ; la DGEC (ministère de la Transition écologique) publie
   une décomposition hebdomadaire du prix moyen. Adresses et tarifs en vigueur **non vérifiés** ici : à relever sur
   les pages officielles avant toute mise en œuvre. Le calcul est simple et testable (TVA appliquée sur le prix hors
   taxe accise comprise) mais doit dire que la part « reste » mélange plusieurs postes.

## 4. Risques et coût

- **Risques** : prix périmés affichés comme actuels (afficher toujours la date de chaque prix) ; station fermée
  ou rupture mal lue ; ton de comparateur commercial ou « classement des stations », contraire à la neutralité du
  site (s'en tenir à une liste triée par distance, sans « moins cher ») ; tarifs d'accise régionaux ou modifiés en
  cours d'année ; écart de sujet : le site porte sur les finances publiques, seule la part des taxes s'y rattache
  directement.
- **Coût estimé** : prix près de chez moi, environ 2 à 3 jours (lecture API, page, tests simulés comme pour la
  DGFiP) ; part des taxes, environ 1 jour plus la vérification des sources fiscales ; évolution mensuelle, 2 à 3
  jours plus un traitement automatique à entretenir.

## 5. Recommandation

**Plus tard.** La source est officielle, ouverte (Licence Ouverte 2.0) et lisible sans serveur, donc faisable ;
mais l'intérêt pour le site tient surtout à la part des taxes dans le prix, dont les sources fiscales restent à
vérifier. Proposition : après les chantiers en cours, une petite page « Les taxes dans un litre de carburant »
appuyée sur les textes officiels, puis éventuellement le prix près de chez moi via l'API data.economie.gouv.fr ;
écarter l'historique tant qu'il demande un traitement automatique régulier.
