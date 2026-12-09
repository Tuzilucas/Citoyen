// Compteur de visites affiché en pied de page : total des pages vues d'Information citoyenne, lu dans
// GoatCounter (le même compteur que Pièces à l'appui). Le comptage lui-même est fait par count.js ; ce
// fichier ne fait que lire les totaux publics (réglage GoatCounter « Allow adding visitor counts on your
// website ») et les additionner pour les pages de ce site. En cas d'échec, le compteur reste caché.
// Pour ne pas compter un navigateur (ex. le téléphone de l'éditeur) : ouvrir une fois
// https://tuzilucas.github.io/Citoyen/#toggle-goatcounter (fonction de count.js, mémorisée dans ce navigateur).
(function (root, factory) {
  "use strict";
  const lib = factory();
  if (typeof module === "object" && module.exports) module.exports = lib;
  else {
    root.CitoyenCompteur = lib;
    if (root.document) root.document.addEventListener("DOMContentLoaded", () => lib.afficher(root));
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const COMPTEUR = "https://observatoire2027.goatcounter.com";
  // Adresses enregistrées par GoatCounter : chemin de l'URL canonique de chaque page publique.
  const CHEMINS = [
    "/Citoyen/",
    "/Citoyen/commune.html",
    "/Citoyen/taxe-fonciere.html",
    "/Citoyen/dette.html",
    "/Citoyen/depenses-publiques.html",
    "/Citoyen/verifier.html",
    "/Citoyen/en-savoir-plus.html",
    "/Citoyen/a-propos.html"
  ];

  function urlCompteur(chemin) {
    return COMPTEUR + "/counter/" + encodeURIComponent(chemin) + ".json";
  }

  // GoatCounter rend le total sous forme de texte mis en forme (« 1 234 », « 1,234 ») : on garde les chiffres.
  function lireNombre(texte) {
    const chiffres = String(texte ?? "").replace(/\D/g, "");
    return chiffres ? Number(chiffres) : null;
  }

  function formaterNombre(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  // Une page encore jamais vue répond 404 : elle compte pour 0. Toute autre erreur rend le total inconnu.
  async function total(fetchImpl) {
    const valeurs = await Promise.all(
      CHEMINS.map(async (chemin) => {
        const r = await fetchImpl(urlCompteur(chemin), { credentials: "omit" });
        if (r.status === 404) return 0;
        if (!r.ok) throw new Error("HTTP " + r.status);
        const n = lireNombre((await r.json()).count);
        if (n === null) throw new Error("format inattendu");
        return n;
      })
    );
    return valeurs.reduce((a, b) => a + b, 0);
  }

  async function afficher(root) {
    const boites = root.document.querySelectorAll(".visit-counter");
    if (!boites.length || typeof root.fetch !== "function") return;
    try {
      const n = await total(root.fetch.bind(root));
      if (n < 1) return;
      boites.forEach((boite) => {
        boite.querySelector(".visit-count").textContent = formaterNombre(n);
        boite.hidden = false;
      });
    } catch (e) {
      // Compteur indisponible (réglage public désactivé, réseau) : rien n'est affiché.
    }
  }

  return { CHEMINS, urlCompteur, lireNombre, formaterNombre, total, afficher };
});
