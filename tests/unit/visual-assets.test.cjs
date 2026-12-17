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

// Photo de fond de l'accueil (Wikimedia Commons, CC BY-SA) puis photos des trois portes (Flickr, CC BY 2.0).
const PHOTO_ACCUEIL = "assets/img/photo-accueil-puy-de-dome.webp";
const PHOTOS = [
  PHOTO_ACCUEIL,
  "assets/img/photo-commune-toits.webp",
  "assets/img/photo-taxe-fonciere-bureau.webp",
  "assets/img/photo-france-euros.webp"
];

test("les photos de l'accueil sont locales, en WebP, intégrées et créditées (auteur, source, licence)", () => {
  const credits = pages["a-propos.html"];
  for (const relative of PHOTOS) {
    const absolute = path.join(root, relative);
    assert.ok(fs.existsSync(absolute), relative + " existe");
    const octets = fs.readFileSync(absolute);
    assert.equal(octets.subarray(0, 4).toString("ascii"), "RIFF", relative + " est un fichier RIFF");
    assert.equal(octets.subarray(8, 12).toString("ascii"), "WEBP", relative + " est un WebP");
    assert.ok(octets.length < 160 * 1024, relative + " pèse moins de 160 Ko");
    assert.ok(html.includes(relative), relative + " est intégrée dans la page");
  }
  // Licence CC BY : chaque photo des portes porte son crédit (lien vers l'original et vers la licence),
  // repris dans la page « À propos ».
  const creditsAccueil = [...html.matchAll(/class="photo-credit">([\s\S]*?\.)<\/(?:span|p)>/g)].map((m) => m[1]);
  assert.equal(creditsAccueil.length, PHOTOS.length - 1, "un crédit par photo des portes");
  for (const c of creditsAccueil) {
    assert.match(c, /href="https:\/\/www\.flickr\.com\/photos\/[^"]+\/\d+"/, "lien vers la photo d'origine");
    assert.match(c, /href="https:\/\/creativecommons\.org\/licenses\/by\/2\.0\/deed\.fr"/, "lien vers la licence");
    const original = c.match(/href="(https:\/\/www\.flickr\.com[^"]+)"/)[1];
    assert.ok(credits.includes(original), "crédit repris dans « À propos » : " + original);
  }
  // Photo de fond : crédit sous l'image (auteur, lien vers le fichier Commons, licence), repris dans « À propos ».
  const fond = html.match(/<figcaption class="photo-credit" id="hero-photo-credit">([\s\S]*?)<\/figcaption>/);
  assert.ok(fond, "crédit de la photo de fond");
  const original = fond[1].match(/href="(https:\/\/commons\.wikimedia\.org\/wiki\/File:[^"]+)"/);
  assert.ok(original, "lien vers le fichier d'origine");
  assert.match(fond[1], /href="https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\/deed\.fr"[^>]*>CC BY-SA 4\.0/, "licence");
  assert.ok(credits.includes(original[1]), "crédit repris dans « À propos »");
  assert.match(credits, /id="credits-photos"/);
  assert.match(html, /class="hero-visual[ "]/);
});

test("les images secondaires sont différées et les images décoratives sont accessibles", () => {
  const tags = PAGES.flatMap((f) => [...pages[f].matchAll(/<img\b[^>]*>/gs)].map((match) => match[0]));
  assert.ok(tags.length >= 5, "au moins cinq images sont intégrées");
  for (const tag of tags) {
    assert.match(tag, /\balt=/, "chaque image possède un attribut alt");
  }
  for (const relative of PHOTOS.slice(1)) {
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
  // Les réseaux sociaux n'affichent pas d'aperçu SVG : og:image et twitter:image visent le même PNG, propre à la page.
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
  assert.ok(png.length < 120 * 1024, `moins de 120 Ko : ${png.length} octets`);
  const autres = PAGES.filter((g) => g !== f).map((g) => (pages[g].match(/property="og:image" content="([^"]+)"/) || [])[1]);
  assert.ok(!autres.includes(og[1]), "image différente de celle des autres pages");
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /property="og:image:alt" content="[^"]{20,}"/);
});

test("les crédits des photos et blasons de Wikimedia Commons sont à jour dans « À propos »", () => {
  const { execFileSync } = require("node:child_process");
  const sortie = execFileSync(process.execPath, [path.join(root, "scripts/credits-images.mjs"), "--verifier"], { encoding: "utf8" });
  assert.match(sortie, /Crédits des images à jour/);
});
