// Page « La TVA » : calculateur « Combien de TVA payez-vous ? » et largeur des barres des listes.
// Une ligne par dépense : type (liste ; chaque type porte son taux officiel) et montant ; lignes ajoutées ou retirées
// à la demande. Les montants saisis restent dans le navigateur : rien n'est envoyé ni enregistré. Les taux (data-taux)
// et les parts de chaque bénéficiaire (data-part) sont écrits dans le HTML, repris du jeu data/indicators/tva.json
// (contrôlé par tests/unit/tva.test.cjs). Fonctions pures exportées pour les tests.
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

  const MAX_LIGNES = 30;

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

  // lignes : [{ type, libelle, taux, montant }] (montants mensuels TTC ; type vide = non choisi). Une ligne sans montant
  // est ignorée. Retourne la TVA par mois et par an et le détail par ligne, ou une erreur.
  function calculer(lignes) {
    const saisies = lignes.filter((l) => l.montant !== null);
    if (saisies.some((l) => Number.isNaN(l.montant))) return { erreur: "Saisissez des montants en euros, par exemple 350 ou 42,50." };
    if (saisies.some((l) => !l.type && l.montant > 0)) return { erreur: "Choisissez le type de chaque dépense saisie." };
    const utiles = saisies.filter((l) => l.montant > 0);
    if (!utiles.length) return { erreur: "Indiquez au moins une dépense mensuelle." };
    const detail = utiles.map((l) => ({ type: l.type, libelle: l.libelle, taux: l.taux, montant: l.montant, tva: tvaDansPrix(l.montant, l.taux) }));
    const mois = detail.reduce((a, l) => a + l.tva, 0);
    return { mois, an: mois * 12, detail };
  }

  // Partage d'un montant selon des parts en pourcentage (arrondi à l'euro).
  function partager(montant, parts) {
    return parts.map((p) => Math.round((montant * p) / 100));
  }

  function euros(n, decimales = 0) {
    const s = n.toFixed(decimales).replace(".", ",");
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " €";
  }

  function taux(t) {
    return String(t).replace(".", ",") + " %";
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

  // Renumérote les lignes (identifiants, étiquettes, bouton « Retirer ») après un ajout ou un retrait.
  function numeroter(lignes) {
    lignes.forEach((ligne, i) => {
      const n = i + 1;
      const select = ligne.querySelector("select");
      const input = ligne.querySelector("input");
      select.id = "tva-type-" + n;
      input.id = "tva-montant-" + n;
      ligne.querySelector(".tva-ligne-type label").htmlFor = select.id;
      ligne.querySelector(".tva-ligne-montant label").htmlFor = input.id;
      ligne.querySelector(".tva-retirer").setAttribute("aria-label", "Retirer la dépense " + n);
    });
  }

  function lireLigne(ligne) {
    const option = ligne.querySelector("select").selectedOptions[0];
    const type = option ? option.value : "";
    return {
      type,
      libelle: type ? option.textContent.replace(/\s*\([\d,]+\s*%\)$/, "") : "",
      taux: type ? Number(option.dataset.taux) : NaN,
      montant: lireMontant(ligne.querySelector("input").value)
    };
  }

  function brancher(doc) {
    barres(doc);
    const form = doc.getElementById("tva-form");
    const zone = doc.getElementById("tva-resultat");
    const conteneur = doc.getElementById("tva-lignes");
    const ajouter = doc.getElementById("tva-ajouter");
    if (!form || !zone || !conteneur) return;
    const erreur = zone.querySelector(".tva-erreur");
    const reponse = zone.querySelector(".tva-reponse");
    const lignes = () => [...conteneur.querySelectorAll(".tva-ligne")];

    if (ajouter) {
      ajouter.addEventListener("click", () => {
        const actuelles = lignes();
        if (actuelles.length >= MAX_LIGNES) return;
        const nouvelle = actuelles[0].cloneNode(true);
        nouvelle.querySelector("select").value = "";
        nouvelle.querySelector("input").value = "";
        conteneur.appendChild(nouvelle);
        numeroter(lignes());
        ajouter.disabled = lignes().length >= MAX_LIGNES;
        nouvelle.querySelector("select").focus();
      });
    }

    conteneur.addEventListener("click", (e) => {
      const bouton = e.target.closest(".tva-retirer");
      if (!bouton) return;
      const ligne = bouton.closest(".tva-ligne");
      if (lignes().length > 1) ligne.remove();
      else {
        ligne.querySelector("select").value = "";
        ligne.querySelector("input").value = "";
      }
      numeroter(lignes());
      if (ajouter) {
        ajouter.disabled = false;
        ajouter.focus();
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const r = calculer(lignes().map(lireLigne));
      if (r.erreur) {
        reponse.hidden = true;
        erreur.textContent = r.erreur;
        erreur.hidden = false;
        return;
      }
      erreur.hidden = true;
      zone.querySelector(".tva-mois").textContent = euros(r.mois);
      zone.querySelectorAll(".tva-an").forEach((n) => (n.textContent = euros(r.an)));
      zone.querySelector(".tva-detail").replaceChildren(
        ...r.detail.map((l) => {
          const li = doc.createElement("li");
          const nom = doc.createElement("span");
          nom.textContent = l.libelle + " (" + taux(l.taux) + ") : " + euros(l.montant);
          const tva = doc.createElement("strong");
          tva.textContent = "≈ " + euros(l.tva, 2) + " de TVA";
          li.append(nom, " ", tva);
          return li;
        })
      );
      const items = [...zone.querySelectorAll(".tva-calc-destinations [data-part]")];
      const montants = partager(r.an, items.map((li) => Number(li.dataset.part)));
      items.forEach((li, i) => (li.querySelector(".tva-calc-dest-montant").textContent = "≈ " + euros(montants[i])));
      reponse.hidden = false;
    });
  }

  return { MAX_LIGNES, tvaDansPrix, lireMontant, calculer, partager, euros, taux, brancher };
});
