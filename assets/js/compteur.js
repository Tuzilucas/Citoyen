// Compteur de visites affiché en pied de page : total des pages vues d'Information citoyenne, lu dans le
// compteur GoatCounter propre à ce site (une seule demande : /counter/TOTAL.json, qui existe toujours, donc
// jamais d'erreur 404). Le comptage lui-même est fait par count.js ; ce fichier ne fait que lire le total
// public (réglage GoatCounter « Allow adding visitor counts on your website »).
// Compteur dédié « citoyen-info » créé par Lucas le 10/12/2026 (réglage public vérifié : TOTAL.json répond).
// Si SITE est vidé, aucune demande n'est faite et rien n'est affiché. L'ancien procédé (une demande par page sur
// le compteur partagé observatoire2027) provoquait une erreur 404 dans la console pour chaque page jamais visitée.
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

  // Code du compteur GoatCounter dédié (https://citoyen-info.goatcounter.com). Vide = désactivé.
  const SITE = "citoyen-info";

  function urlTotal(site) {
    return "https://" + site + ".goatcounter.com/counter/TOTAL.json";
  }

  // GoatCounter rend le total sous forme de texte mis en forme (« 1 234 », « 1,234 ») : on garde les chiffres.
  function lireNombre(texte) {
    const chiffres = String(texte ?? "").replace(/\D/g, "");
    return chiffres ? Number(chiffres) : null;
  }

  function formaterNombre(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  }

  // Une seule demande. Toute erreur (réseau, réglage public désactivé, format inattendu) rend le total inconnu.
  async function total(fetchImpl, site) {
    if (!/^[a-z0-9-]+$/.test(site || "")) throw new Error("compteur non configuré");
    const r = await fetchImpl(urlTotal(site), { credentials: "omit" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const n = lireNombre((await r.json()).count);
    if (n === null) throw new Error("format inattendu");
    return n;
  }

  async function afficher(root, site = SITE) {
    if (!site) return;
    const boites = root.document.querySelectorAll(".visit-counter");
    if (!boites.length || typeof root.fetch !== "function") return;
    try {
      const n = await total(root.fetch.bind(root), site);
      if (n < 1) return;
      boites.forEach((boite) => {
        boite.querySelector(".visit-count").textContent = formaterNombre(n);
        boite.hidden = false;
      });
    } catch (e) {
      // Compteur indisponible : rien n'est affiché.
    }
  }

  return { SITE, urlTotal, lireNombre, formaterNombre, total, afficher };
});
