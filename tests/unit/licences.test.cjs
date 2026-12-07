// Licences des sources (vérifiées le 07/12/2026) et mentions de source exactes exigées par ces licences.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const sources = JSON.parse(lire("data/sources.json")).sources;
// Espaces insécables normalisées : la page applique la typographie française.
const sansInsecables = (t) => t.replace(/[  ]/g, " ");

test("Chaque source a une licence relevée, datée et prouvée, ou est déclarée « non établi »", () => {
  for (const s of sources) {
    const licence = s.license_and_obligations;
    assert.ok(!/^(À vérifier|À confirmer|Vérifier)/.test(licence), s.source_id + " : licence encore à vérifier");
    assert.match(s.license_checked_on, /^\d{4}-\d{2}-\d{2}$/, s.source_id + " : date de vérification");
    if (/^Non établi/.test(licence)) assert.equal(s.license_proof_url, null, s.source_id);
    else assert.match(s.license_proof_url, /^https:\/\//, s.source_id + " : page de preuve");
  }
});

test("Mentions exactes : « Source : Insee » pour la dette, « calcul OFGL - source DGFiP » pour les communes", () => {
  // La dette (série et composition) est sur la page « Dette publique » depuis le 7 décembre 2026.
  const html = sansInsecables(lire("dette.html"));
  const app = sansInsecables(lire("assets/js/app.js"));
  assert.ok(html.includes("Source : Insee, données mises à jour le 29 septembre 2026."), "série de dette");
  assert.ok(html.includes("Source : Insee, <a"), "composition de la dette");
  assert.ok(app.includes("Source : calcul OFGL - source DGFiP"), "fiche commune");
  assert.ok(app.includes("Source : Insee (Code officiel géographique 2026)"), "identité de la commune");
});
