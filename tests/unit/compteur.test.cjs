"use strict";
// Compteur de visites du pied de page (assets/js/compteur.js) : compteur dédié, lecture du total GoatCounter,
// intégration dans chaque page, comportement en cas d'erreur.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const compteur = require("../../assets/js/compteur.js");

const root = path.join(__dirname, "..", "..");
const PAGES = ["index.html", "commune.html", "taxe-fonciere.html", "dette.html", "depenses-publiques.html", "tva.html", "verifier.html", "en-savoir-plus.html", "a-propos.html"];

test("compteur dédié : une seule adresse, le total du site (jamais de 404)", () => {
  assert.equal(compteur.urlTotal("citoyen"), "https://citoyen.goatcounter.com/counter/TOTAL.json");
  assert.equal(typeof compteur.SITE, "string");
  assert.equal(compteur.SITE, "citoyen-info", "compteur dédié créé par Lucas le 10/12/2026");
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

test("total : une seule demande, sur TOTAL.json du compteur dédié", async () => {
  const urls = [];
  const fetchSimule = async (url) => (urls.push(url), reponse(200, { count: "8,000" }));
  assert.equal(await compteur.total(fetchSimule, "citoyen"), 8000);
  assert.deepEqual(urls, ["https://citoyen.goatcounter.com/counter/TOTAL.json"]);
});

test("total : une erreur ou un format inattendu rend le total inconnu (rien n'est affiché)", async () => {
  await assert.rejects(compteur.total(async () => reponse(403, {}), "citoyen"), /HTTP 403/);
  await assert.rejects(compteur.total(async () => reponse(404, {}), "citoyen"), /HTTP 404/);
  await assert.rejects(compteur.total(async () => reponse(200, { autre: 1 }), "citoyen"), /format inattendu/);
  await assert.rejects(compteur.total(async () => reponse(200, { count: "1" }), "x.evil.com/"), /non configuré/);
});

function pageSimulee() {
  const compte = { textContent: "" };
  const boite = { hidden: true, querySelector: () => compte };
  const urls = [];
  return {
    boite, compte, urls,
    root: { document: { querySelectorAll: () => [boite] }, fetch: async (url) => (urls.push(url), reponse(200, { count: "1,234" })) }
  };
}

test("afficher : compteur non configuré → aucune demande, compteur caché", async () => {
  const p = pageSimulee();
  await compteur.afficher(p.root, "");
  assert.deepEqual(p.urls, []);
  assert.equal(p.boite.hidden, true);
});

test("afficher : compteur configuré → total affiché en pied de page", async () => {
  const p = pageSimulee();
  await compteur.afficher(p.root, "citoyen");
  assert.equal(p.urls.length, 1);
  assert.equal(p.boite.hidden, false);
  assert.equal(p.compte.textContent, "1\u202f234");
});

for (const f of PAGES) {
  test("compteur intégré, caché par défaut, script différé : " + f, () => {
    const html = fs.readFileSync(path.join(root, f), "utf8");
    assert.match(html, /<script src="assets\/js\/compteur\.js" defer><\/script>/);
    assert.match(html, /<p class="visit-counter" hidden>[^<]*<strong class="visit-count"><\/strong>/);
    assert.ok(html.indexOf('class="visit-counter"') > html.indexOf('<footer class="site-footer">'), "dans le pied de page");
  });
}
