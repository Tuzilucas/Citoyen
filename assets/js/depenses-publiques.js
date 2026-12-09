// Page « Où vont 1 000 € d’argent public » : largeur des barres de la liste, proportionnelle au montant de chaque
// ligne (la plus longue = la plus grande ligne). Les montants affichés sont dans le HTML, repris du jeu
// data/indicators/depenses-publiques-fonctions-2025.json ; ce script ne lit ni n'envoie aucune donnée.
(function () {
  "use strict";
  function barres() {
    const parts = [...document.querySelectorAll(".depenses-barre [data-valeur]")];
    const valeurs = parts.map((p) => Number(p.dataset.valeur));
    const max = Math.max(...valeurs.filter((v) => Number.isFinite(v) && v > 0));
    if (!Number.isFinite(max)) return;
    parts.forEach((p, i) => {
      if (Number.isFinite(valeurs[i]) && valeurs[i] > 0) p.style.width = ((valeurs[i] / max) * 100).toFixed(1) + "%";
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", barres);
  else barres();
})();
