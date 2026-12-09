"use strict";
// Compteur de visites du pied de page (assets/js/compteur.js) : chemins, lecture des totaux GoatCounter,
// intégration dans chaque page, comportement en cas d'erreur.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const compteur = require("../../assets/js/compteur.js");

const root = path.join(__dirname, "..", "..");
const PAGES = ["index.html", "commune.html", "taxe-fonciere.html", "dette.html", "depenses-publiques.html", "verifier.html", "en-savoir-plus.html", "a-propos.html"];

test("les chemins comptés sont ceux des pages publiques du sitemap", () => {
  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>https:\/\/tuzilucas\.github\.io(\/Citoyen\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...compteur.CHEMINS].sort(), locs.sort());
  assert.equal(compteur.urlCompteur("/Citoyen/"), "https://observatoire2027.goatcounter.com/counter/%2FCitoyen%2F.json");
});

test("lecture et mise en forme des totaux", () => {
  assert.equal(compteur.lireNombre("1,234"), 1234);
  assert.equal(compteur.lireNombre("1 234"), 1234);
  assert.equal(compteur.lireNombre("12"), 12);
  assert.equal(compteur.lireNombre(""), null);
  assert.equal(compteur.lireNombre(undefined), null);
  assert.equal(compteur.formaterNombre(1234567), "1 234 567");
  assert.equal(compteur.formaterNombre(999), "999");
});

const reponse = (status, corps) => ({ status, ok: status >= 200 && status < 300, json: async () => corps });

test("total : somme des pages, une page jamais vue (404) compte 0", async () => {
  const fetchSimule = async (url) => (url.includes("dette") ? reponse(404, {}) : reponse(200, { count: "1,000" }));
  assert.equal(await compteur.total(fetchSimule), 7000);
});

test("total : une erreur ou un format inattendu rend le total inconnu (rien n'est affiché)", async () => {
  await assert.rejects(compteur.total(async () => reponse(403, {})), /HTTP 403/);
  await assert.rejects(compteur.total(async () => reponse(200, { autre: 1 })), /format inattendu/);
});

for (const f of PAGES) {
  test("compteur intégré, caché par défaut, script différé : " + f, () => {
    const html = fs.readFileSync(path.join(root, f), "utf8");
    assert.match(html, /<script src="assets\/js\/compteur\.js" defer><\/script>/);
    assert.match(html, /<p class="visit-counter" hidden>[^<]*<strong class="visit-count"><\/strong>/);
    assert.ok(html.indexOf('class="visit-counter"') > html.indexOf('<footer class="site-footer">'), "dans le pied de page");
  });
}
