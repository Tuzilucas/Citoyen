// Anciennes adresses de la page unique (avant le 7 décembre 2026, tout le site tenait dans index.html) :
// index.html#glossaire, #indicateur-dette, #taxe-personnelle… renvoient vers la page qui porte désormais la
// section, avec la même ancre et le même paramètre ?commune=. Chargé sans « defer » dans l’en-tête de
// l’accueil pour rediriger avant l’affichage. Aucune donnée n’est envoyée ni enregistrée.
(function () {
  "use strict";
  var PAGES = {
    "commune.html": ["analyse-communale", "comparaison-strate"],
    "taxe-fonciere.html": ["taux-fonciers", "taxe-personnelle"],
    "dette.html": ["indicateur-dette", "composition-dette"],
    "verifier.html": ["verifier"],
    "en-savoir-plus.html": ["explorer", "glossaire", "methode", "limites",
      // Définitions du glossaire (une ancre par terme).
      "annuite-de-la-dette", "attribution-de-compensation", "autofinancement", "budget-annexe", "budget-principal",
      "capacite-d-autofinancement-caf", "capacite-de-desendettement", "charges-depenses-de-fonctionnement",
      "charges-financieres", "classification-des-fonctions-cofog", "compte-administratif-compte-financier-unique", "comptes-consolides",
      "credit-de-tva", "credits-votes", "deficit-public", "depense-publique", "depenses-d-equipement", "depenses-d-investissement", "dette-brute",
      "dette-nette", "dette-publique-au-sens-de-maastricht", "dotation-globale-de-fonctionnement-dgf",
      "encours-de-dette", "epargne-brute", "epargne-de-gestion", "epargne-nette",
      "etablissement-public-de-cooperation-intercommunale-epci", "excedent", "exercice-budgetaire",
      "fiscalite-directe-locale", "fonds-de-compensation-pour-la-tva-fctva", "fonds-de-roulement",
      "impots-locaux", "inflation", "interets-d-emprunt", "investissement", "mandat-de-paiement",
      "montant-par-habitant", "nomenclature-comptable-m14-m57", "population-de-reference",
      "produit-interieur-brut-pib", "recettes-d-investissement", "recettes-de-fonctionnement",
      "recettes-fiscales", "remboursement-du-capital", "revalorisation-forfaitaire-des-valeurs-locatives", "solde-budgetaire", "stock-et-flux",
      "strate-demographique", "subvention", "taux-d-epargne-brute", "taux-de-tva", "taxe-sur-la-valeur-ajoutee-tva", "transfert-entre-administrations", "tva-nette",
      "valeur-locative-cadastrale", "valeur-nominale-euros-courants"]
  };
  function pageFor(id) {
    for (var page in PAGES) {
      if (Object.prototype.hasOwnProperty.call(PAGES, page) && PAGES[page].indexOf(id) !== -1) return page;
    }
    return null;
  }
  function redirect() {
    var id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch (error) { return; }
    var page = id ? pageFor(id) : null;
    if (page) window.location.replace(page + window.location.search + window.location.hash);
  }
  if (typeof module === "object" && module.exports) { module.exports = { PAGES: PAGES, pageFor: pageFor }; return; }
  redirect();
  window.addEventListener("hashchange", redirect);
})();
