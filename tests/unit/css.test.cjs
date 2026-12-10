// Feuille de styles : accolades équilibrées (incident INC-2026-12-10-01 : une accolade fermante perdue lors d'une
// fusion avait placé toutes les règles suivantes dans « @media (max-width: 619px) », donc sans effet sur ordinateur).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const css = fs.readFileSync(path.join(__dirname, "..", "..", "assets", "css", "app.css"), "utf8");

test("app.css : accolades équilibrées, aucune règle ordinaire imbriquée dans une autre", () => {
  // Commentaires et chaînes retirés (ils peuvent contenir des accolades).
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  const pile = [];
  let debut = 0;
  for (let i = 0; i < code.length; i++) {
    if (code[i] === "{") {
      const selecteur = code.slice(debut, i).trim();
      const parent = pile[pile.length - 1];
      assert.ok(!parent || parent.startsWith("@"), `« ${selecteur} » imbriquée dans « ${parent} » (ligne ${code.slice(0, i).split("\n").length})`);
      pile.push(selecteur);
      debut = i + 1;
    } else if (code[i] === "}") {
      assert.ok(pile.length > 0, "accolade fermante en trop, ligne " + code.slice(0, i).split("\n").length);
      pile.pop();
      debut = i + 1;
    } else if (code[i] === ";" && pile.length && pile[pile.length - 1].startsWith("@")) debut = i + 1;
  }
  assert.deepEqual(pile, [], "blocs non fermés en fin de fichier");
});

test("app.css : les règles de « Ma commune » (plusieurs années, fiche, intercommunalité) et de « La TVA » s'appliquent à toutes les largeurs", () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const sel of [".municipal-trend,", ".trend-list {", ".tva-calc-destinations {", ".tva-taux-cartes {"]) {
    const i = code.indexOf("\n" + sel);
    assert.ok(i >= 0, sel);
    // Profondeur d'accolades au début de la règle : 0 = hors de tout @media.
    const avant = code.slice(0, i);
    assert.equal((avant.match(/{/g) || []).length - (avant.match(/}/g) || []).length, 0, sel + " : hors de tout @media");
  }
});
