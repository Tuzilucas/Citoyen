// Page « La TVA » : calculateur « Combien de TVA payez-vous ? » et largeur des barres des listes.
// Les montants saisis restent dans le navigateur : rien n'est envoyé ni enregistré. Les taux (data-taux) et les parts
// de chaque bénéficiaire (data-part) sont écrits dans le HTML, repris du jeu data/indicators/tva.json (contrôlé par
// tests/unit/tva.test.cjs). Fonctions pures exportées pour les tests.
(function (root, factory) {
  "use strict";
  const lib = factory();
  if (typeof module === "object" && module.exports) module.exports = lib;
  else {
    root.CitoyenTva = lib;
    if (root.document) {
      if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", () => lib.brancher(root.document));
      else lib.brancher(root.document);
    }
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // TVA comprise dans un prix TTC : prix × taux ÷ (100 + taux). 120 € à 20 % → 20 €.
  function tvaDansPrix(prixTtc, taux) {
    return (prixTtc * taux) / (100 + taux);
  }

  // Montant saisi : « 1 250,50 », « 1250.5 », « 400 € ». Vide → null (non renseigné) ; invalide ou négatif → NaN.
  function lireMontant(texte) {
    const t = String(texte ?? "").replace(/[\s  €]/g, "").replace(",", ".");
    if (t === "") return null;
    if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
    return Number(t);
  }

  // lignes : [{ montant, taux }] (montants mensuels TTC). Retourne la TVA par mois et par an, ou une erreur.
  function calculer(lignes) {
    const saisies = lignes.filter((l) => l.montant !== null);
    if (saisies.some((l) => Number.isNaN(l.montant))) return { erreur: "Saisissez des montants en euros, par exemple 350 ou 42,50." };
    if (!saisies.length || saisies.every((l) => l.montant === 0)) return { erreur: "Indiquez au moins une dépense mensuelle." };
    const mois = saisies.reduce((a, l) => a + tvaDansPrix(l.montant, l.taux), 0);
    return { mois, an: mois * 12 };
  }

  // Partage d'un montant selon des parts en pourcentage (arrondi à l'euro).
  function partager(montant, parts) {
    return parts.map((p) => Math.round((montant * p) / 100));
  }

  function euros(n, decimales = 0) {
    const s = n.toFixed(decimales).replace(".", ",");
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " €";
  }

  function barres(doc) {
    doc.querySelectorAll("[data-barres]").forEach((liste) => {
      const parts = [...liste.querySelectorAll(".depenses-barre [data-valeur]")];
      const valeurs = parts.map((p) => Number(p.dataset.valeur));
      const max = Math.max(...valeurs.filter((v) => Number.isFinite(v) && v > 0));
      if (!Number.isFinite(max)) return;
      parts.forEach((p, i) => {
        if (Number.isFinite(valeurs[i]) && valeurs[i] > 0) p.style.width = ((valeurs[i] / max) * 100).toFixed(1) + "%";
      });
    });
  }

  function brancher(doc) {
    barres(doc);
    const form = doc.getElementById("tva-form");
    const zone = doc.getElementById("tva-resultat");
    if (!form || !zone) return;
    const erreur = zone.querySelector(".tva-erreur");
    const reponse = zone.querySelector(".tva-reponse");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const champs = [...form.querySelectorAll("input[data-taux]")];
      const r = calculer(champs.map((c) => ({ montant: lireMontant(c.value), taux: Number(c.dataset.taux) })));
      if (r.erreur) {
        reponse.hidden = true;
        erreur.textContent = r.erreur;
        erreur.hidden = false;
        return;
      }
      erreur.hidden = true;
      zone.querySelector(".tva-mois").textContent = euros(r.mois);
      zone.querySelectorAll(".tva-an").forEach((n) => (n.textContent = euros(r.an)));
      const items = [...zone.querySelectorAll(".tva-calc-destinations [data-part]")];
      const montants = partager(r.an, items.map((li) => Number(li.dataset.part)));
      items.forEach((li, i) => (li.querySelector(".tva-calc-dest-montant").textContent = "≈ " + euros(montants[i])));
      reponse.hidden = false;
    });
  }

  return { tvaDansPrix, lireMontant, calculer, partager, euros, brancher };
});
