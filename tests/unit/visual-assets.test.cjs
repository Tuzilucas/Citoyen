"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
// Accueil (illustrations des trois grandes portes) et toutes les pages (images, aperçu des réseaux sociaux).
const PAGES = ["index.html", "commune.html", "taxe-fonciere.html", "dette.html", "verifier.html", "en-savoir-plus.html", "a-propos.html"];
const pages = Object.fromEntries(PAGES.map((f) => [f, fs.readFileSync(path.join(root, f), "utf8")]));
const html = pages["index.html"];
const css = fs.readFileSync(path.join(root, "assets/css/app.css"), "utf8");

test("les illustrations éditoriales locales sont présentes et référencées", () => {
  const expected = [
    "assets/img/illustration-hero.svg",
    "assets/img/illustration-commune.svg",
    "assets/img/illustration-france.svg",
    "assets/img/illustration-verification.svg"
  ];
  for (const relative of expected) {
    const absolute = path.join(root, relative);
    assert.ok(fs.existsSync(absolute), relative + " existe");
    assert.match(fs.readFileSync(absolute, "utf8"), /^<svg\s/i, relative + " est un SVG");
    assert.ok(html.includes(relative), relative + " est intégré dans la page");
  }
  assert.match(html, /class="hero-visual"/);
});

test("les images secondaires sont différées et les images décoratives sont accessibles", () => {
  const tags = PAGES.flatMap((f) => [...pages[f].matchAll(/<img\b[^>]*>/gs)].map((match) => match[0]));
  assert.ok(tags.length >= 5, "au moins cinq images sont intégrées");
  for (const tag of tags) {
    assert.match(tag, /\balt=/, "chaque image possède un attribut alt");
  }
  for (const relative of ["illustration-commune.svg", "illustration-france.svg", "illustration-verification.svg"]) {
    const tag = tags.find((item) => item.includes(relative));
    assert.ok(tag, relative + " est référencée");
    assert.match(tag, /loading="lazy"/, relative + " est chargée en différé");
  }
});

test("la recherche communale reste ergonomique sur petit écran", () => {
  assert.match(css, /@media \(max-width: 619px\)[\s\S]*?\.commune-search-row \{\s*flex-direction: column/s);
  assert.match(css, /\.commune-search-row input,[\s\S]*?min-height: 3rem/);
});

for (const f of PAGES) test("l'image d'aperçu des réseaux sociaux est un PNG 1200 × 630 publié avec la page " + f, () => {
  const html = pages[f];
  // Les réseaux sociaux n'affichent pas d'aperçu SVG : og:image et twitter:image visent le même PNG.
  const og = html.match(/property="og:image" content="([^"]+)"/);
  const tw = html.match(/name="twitter:image" content="([^"]+)"/);
  assert.ok(og && tw, "og:image et twitter:image sont déclarés");
  assert.equal(og[1], tw[1]);
  assert.match(og[1], /^https:\/\/tuzilucas\.github\.io\/Citoyen\/assets\/img\/[a-z-]+\.png$/);
  const file = path.join(root, og[1].replace("https://tuzilucas.github.io/Citoyen/", ""));
  const png = fs.readFileSync(file);
  assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
  assert.equal(png.readUInt32BE(16), 1200, "largeur 1200 px");
  assert.equal(png.readUInt32BE(20), 630, "hauteur 630 px");
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /property="og:image:alt" content="[^"]{20,}"/);
});
