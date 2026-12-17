// Une image d'aperçu par page pour les réseaux sociaux (demande de Lucas du 09/12/2026, qui remplace la règle de
// l'image unique) : PNG 1200 × 630 de moins de 120 Ko, différente pour chaque page, produite par scripts/apercus.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APERCUS, LARGEUR, HAUTEUR, POIDS_MAX, pageHtml } from "../../scripts/apercus.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = "https://tuzilucas.github.io/Citoyen/";
const meta = (h, attr, name) => (h.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
const decoder = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
// Pages publiées : tous les .html de la racine, sauf la page d'erreur et le fichier de validation de Google.
const publiees = readdirSync(root).filter((f) => f.endsWith(".html") && f !== "404.html" && !/^google[0-9a-f]+\.html$/.test(f));

test("demande:apercu-par-page — chaque page publiée a son entrée dans scripts/apercus.mjs", () => {
  assert.ok(publiees.length >= 7);
  for (const f of publiees) assert.ok(APERCUS.some((a) => a.page === f), f + " : image d'aperçu à ajouter dans scripts/apercus.mjs");
  assert.ok(APERCUS.some((a) => a.page === "depenses-publiques.html"), "page « Où vont 1 000 € d'argent public » prévue");
  assert.equal(new Set(APERCUS.map((a) => a.page)).size, APERCUS.length, "une entrée par page");
  assert.equal(new Set(APERCUS.map((a) => a.image)).size, APERCUS.length, "une image par page");
  assert.equal(new Set(APERCUS.map((a) => a.alt)).size, APERCUS.length, "un texte de remplacement par page");
});

test("demande:apercu-par-page — chaque image existe : PNG 1200 × 630, moins de 120 Ko, toutes différentes", () => {
  assert.equal(LARGEUR, 1200);
  assert.equal(HAUTEUR, 630);
  assert.equal(POIDS_MAX, 120 * 1024);
  const empreintes = new Set();
  for (const a of APERCUS) {
    assert.match(a.image, /^apercu-[a-z-]+\.png$/, a.image);
    const fichier = join(root, "assets/img", a.image);
    assert.ok(existsSync(fichier), a.image + " : générer avec node scripts/apercus.mjs");
    const png = readFileSync(fichier);
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], a.image + " : signature PNG");
    assert.equal(png.subarray(12, 16).toString("ascii"), "IHDR", a.image);
    assert.equal(png.readUInt32BE(16), 1200, a.image + " : largeur");
    assert.equal(png.readUInt32BE(20), 630, a.image + " : hauteur");
    assert.ok(png.length < POIDS_MAX, `${a.image} : ${png.length} octets (moins de 120 Ko)`);
    empreintes.add(createHash("sha256").update(png).digest("hex"));
  }
  assert.equal(empreintes.size, APERCUS.length, "aucune image identique à une autre");
  assert.ok(!existsSync(join(root, "assets/img/apercu-information-citoyenne.png")), "l'ancienne image commune est retirée");
});

test("demande:apercu-par-page — og:image, twitter:image et leurs textes de remplacement visent l'image de la page", () => {
  for (const f of publiees) {
    const a = APERCUS.find((x) => x.page === f);
    const h = readFileSync(join(root, f), "utf8");
    const url = SITE + "assets/img/" + a.image;
    assert.equal(meta(h, "property", "og:image"), url, f);
    assert.equal(meta(h, "name", "twitter:image"), url, f);
    assert.equal(meta(h, "property", "og:image:width"), "1200", f);
    assert.equal(meta(h, "property", "og:image:height"), "630", f);
    const alt = a.alt.replace(/ /g, " ");
    assert.equal(decoder(meta(h, "property", "og:image:alt") || ""), alt, f);
    assert.equal(decoder(meta(h, "name", "twitter:image:alt") || ""), alt, f);
    assert.ok(!h.includes("apercu-information-citoyenne.png"), f + " : plus de référence à l'image commune");
  }
});

test("demande:apercu-par-page — contenu des images : logo, titre, adresse de la page, sans photo ni symbole", () => {
  for (const a of APERCUS) {
    const html = pageHtml(a);
    assert.ok(html.includes("Information citoyenne"), a.image + " : nom du site");
    assert.ok(html.includes("tuzilucas.github.io/Citoyen/" + (a.page === "index.html" ? "" : a.page)), a.image + " : adresse");
    assert.ok(/<h1>[^<]{3,}/.test(html), a.image + " : titre");
    assert.ok(!/<img|https?:\/\/(?!tuzilucas)|\.(jpe?g|webp)\b/i.test(html.replace(/data:font\/woff2;base64,[^"]+/g, "")), a.image + " : ni photo ni ressource externe");
    assert.ok(/Source Serif 4/.test(html) && /Source Sans 3/.test(html), a.image + " : polices du site");
    assert.ok(/#16306a/.test(html), a.image + " : marine du site");
  }
});
