#!/usr/bin/env node
// Index local des blasons des communes : nom du fichier Wikimedia Commons de chaque commune qui en a un sur Wikidata
// (propriété P94 de l'élément portant le code INSEE, P374, hors commune dissoute, P576), limité aux communes du
// socle (data/entities/communes/). Écrit data/blasons/communes/<code département>.json :
// { "blasons": { "<code INSEE>": ["<fichier>", "<2 premiers caractères du MD5 du nom>"] }, "ambigus": [...] }.
// Le MD5 donne le chemin direct de la vignette sur thumb.wikimedia.org (réseau de cache de Wikimedia), sans passer
// par les deux redirections de Special:FilePath (serveurs applicatifs, plus lents et limités en débit).
// Pourquoi un index publié avec le site : une requête Wikidata en direct a pris 15 s à froid le 17/12/2026, et le site
// affichait alors à tort « pas de blason ». L'index est lu en quelques millisecondes ; le site n'interroge plus Wikidata.
// Usage : node scripts/blasons-communes.mjs   (à relancer de temps en temps ; date dans data/blasons/communes/index.json)
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "InformationCitoyenne/1.0 (https://tuzilucas.github.io/Citoyen/; site d'information publique)";
const QUERY = "SELECT ?c ?insee ?blason WHERE { ?c wdt:P374 ?insee ; wdt:P94 ?blason . FILTER NOT EXISTS { ?c wdt:P576 ?fin } }";

const socle = new Map();
for (const f of readdirSync(join(root, "data/entities/communes")).filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(readFileSync(join(root, "data/entities/communes", f), "utf8"));
  for (const e of d.entities || []) socle.set(e.entity_id, d.department_code);
}

const r = await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(QUERY), {
  headers: { "User-Agent": UA, Accept: "application/sparql-results+json" }
});
if (!r.ok) throw new Error("Wikidata : HTTP " + r.status);
const rows = (await r.json()).results.bindings;

// Un code INSEE porté par plusieurs éléments ou plusieurs blasons : ambigu, laissé à la requête en direct (jamais deviné).
const parCode = new Map();
for (const b of rows) {
  const code = b.insee.value.toUpperCase();
  if (!socle.has(code)) continue;
  const m = b.blason.value.match(/^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#/]+)$/);
  if (!m) continue;
  const fichier = decodeURIComponent(m[1]).replace(/_/g, " ");
  if (!/\.(svg|png|jpe?g|gif)$/i.test(fichier)) continue;
  (parCode.get(code) || parCode.set(code, new Set()).get(code)).add(fichier);
}
const parDep = {};
let ambigus = 0;
for (const [code, fichiers] of [...parCode].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const dep = socle.get(code);
  const table = (parDep[dep] = parDep[dep] || { releve_le: new Date().toISOString().slice(0, 10), blasons: {}, ambigus: [] });
  if (fichiers.size !== 1) { ambigus += 1; table.ambigus.push(code); continue; }
  const fichier = [...fichiers][0];
  table.blasons[code] = [fichier, createHash("md5").update(fichier.replace(/ /g, "_"), "utf8").digest("hex").slice(0, 2)];
}
const total = Object.values(parDep).reduce((n, t) => n + Object.keys(t.blasons).length, 0);
// Relevé tronqué (Wikidata surchargé) : l'index existant est gardé plutôt que remplacé par un index partiel.
if (total < 15000) throw new Error("relevé incomplet (" + total + " blasons) : index non remplacé");
const dossier = join(root, "data/blasons/communes");
rmSync(dossier, { recursive: true, force: true });
mkdirSync(dossier, { recursive: true });
for (const [dep, table] of Object.entries(parDep)) {
  writeFileSync(join(dossier, dep + ".json"), JSON.stringify(table) + "\n");
}
const index = {
  description: "Blasons des communes (fichiers Wikimedia Commons) relevés sur Wikidata : P94 de l'élément portant le code INSEE (P374), hors commune dissoute (P576). Un fichier par département : « blasons » (code INSEE → [fichier, début du MD5 du nom]) et « ambigus » (plusieurs fichiers ou éléments pour un même code : aucun n'est choisi). Une commune absente des deux n'a pas de blason référencé à la date du relevé.",
  releve_le: new Date().toISOString().slice(0, 10),
  source: "https://query.wikidata.org/ (CC0)",
  communes_avec_blason: total,
  communes_ambigues_ecartees: ambigus,
  communes_du_socle: socle.size,
  departements: Object.keys(parDep).sort()
};
writeFileSync(join(dossier, "index.json"), JSON.stringify(index, null, 2) + "\n");
console.log(`${total} communes avec blason sur ${socle.size} ; ${ambigus} ambiguës écartées ; ${Object.keys(parDep).length} départements.`);
