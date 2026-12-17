#!/usr/bin/env node
// Écrit dans a-propos.html (entre les marqueurs « credits-images ») la liste des photos et blasons de Wikimedia
// Commons crédités dans data/credits-images.json : titre, auteur, lien vers l'original, licence.
// Usage : node scripts/credits-images.mjs [--verifier]  (--verifier : échoue si la page n'est pas à jour)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const credits = JSON.parse(readFileSync(join(root, "data/credits-images.json"), "utf8"));
const page = join(root, "a-propos.html");
const html = readFileSync(page, "utf8");
const DEBUT = "<!-- credits-images:debut (généré par scripts/credits-images.mjs, ne pas modifier à la main) -->";
const FIN = "<!-- credits-images:fin -->";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lien = (href, texte) =>
  `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(texte)} ↗<span class="visually-hidden"> (nouvel onglet)</span></a>`;
const licence = (c) => (c.licenceUrl ? lien(c.licenceUrl.replace(/^http:/, "https:"), c.licence) : esc(c.licence));
const ligne = (titre, c) =>
  `<li>${esc(titre)} : ${lien(c.page, c.auteur || "page du fichier sur Wikimedia Commons")}, ${licence(c)}.</li>`;

const regions = credits.territoires.regions;
const photos = Object.entries(credits.photos).map(([cle, p]) =>
  ligne(cle === "accueil" ? "Accueil, " + p.titre : (regions[cle.slice(7)] || cle) + ", " + p.titre, p));
const blasons = Object.entries(credits.blasons)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([cle, b]) => ligne((cle.startsWith("region") ? "Région " : "Département ") + b.nom, b));
const bloc = `${DEBUT}
      <p>Photos de paysages et blasons officiels des départements et des régions : fichiers libres de Wikimedia Commons, convertis en WebP pour le site (métadonnées relevées le ${credits.verifie_le.split("-").reverse().join("/")}). Le blason d’une commune est affiché directement depuis Wikimedia Commons, avec son auteur et sa licence sous l’image.</p>
      <details class="credits-liste">
        <summary>Photos des régions (${photos.length})</summary>
        <ul>
          ${photos.join("\n          ")}
        </ul>
      </details>
      <details class="credits-liste">
        <summary>Blasons des départements et des régions (${blasons.length})</summary>
        <ul>
          ${blasons.join("\n          ")}
        </ul>
      </details>
      ${FIN}`;
const i = html.indexOf(DEBUT);
const j = html.indexOf(FIN);
if (i < 0 || j < 0) throw new Error("marqueurs credits-images absents de a-propos.html");
const nouveau = html.slice(0, i) + bloc + html.slice(j + FIN.length);
if (process.argv.includes("--verifier")) {
  if (nouveau !== html) { console.error("a-propos.html : crédits des images à régénérer (node scripts/credits-images.mjs)"); process.exit(1); }
  console.log("Crédits des images à jour.");
} else {
  writeFileSync(page, nouveau);
  console.log(`a-propos.html : ${photos.length} photos et ${blasons.length} blasons crédités.`);
}
