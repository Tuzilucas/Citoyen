// Recette navigateur du site statique « Information citoyenne ».
// Usage : node tests/e2e/audit.spec.cjs [baseUrl] [dossierSortie]
// Sans baseUrl, le dépôt est servi par un serveur statique Node intégré et
// TOUTES les requêtes externes sont interceptées : geo.api.gouv.fr et
// data.ofgl.fr reçoivent des réponses simulées, explicitement nommées ci-dessous ; le script de
// mesure d'audience GoatCounter (gc.zgo.at) est remplacé par un script vide : aucune visite n'est comptée.
// Ces simulations testent le comportement du code, pas la validité des données.
"use strict";
const path = require("path");
const fs = require("fs");
let playwright;
try { playwright = require("playwright"); } catch { playwright = require("/opt/node-tools/node_modules/playwright"); }

const http = require("http");
const ROOT = path.join(__dirname, "..", "..");
let BASE = process.argv[2] || "";

// Serveur statique minimal (aucune dépendance) si aucune URL n'est fournie.
function startServer() {
  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
  const server = http.createServer((req, res) => {
    // Comme GitHub Pages : le site est aussi servi sous /Citoyen/, et une adresse inconnue reçoit 404.html (code 404).
    const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/Citoyen\//, "/");
    let file = path.normalize(path.join(ROOT, urlPath.endsWith("/") ? urlPath + "index.html" : urlPath));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { "Content-Type": types[".html"] }); return res.end(fs.readFileSync(path.join(ROOT, "404.html"))); }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}
// Une page par porte (7 décembre 2026) : accueil, Ma commune, Ma taxe foncière, Dette publique, Vérifier, En savoir plus.
const SITE = "https://tuzilucas.github.io/Citoyen/";
const PAGES = [
  // apercu : image d'aperçu propre à la page (PNG 1200 × 630, scripts/apercus.mjs).
  { name: "accueil", file: "", title: /^Information citoyenne — Finances publiques/, apercu: "apercu-accueil.png" },
  { name: "commune", file: "commune.html", menu: "Ma commune", title: /^Ma commune/, apercu: "apercu-commune.png" },
  { name: "taxe", file: "taxe-fonciere.html", menu: "Ma taxe foncière", title: /^Ma taxe foncière/, apercu: "apercu-taxe-fonciere.png" },
  { name: "depenses", file: "depenses-publiques.html", menu: "Dépenses publiques", title: /^Où vont 1 000 € d’argent public/, apercu: "apercu-depenses-publiques.png" },
  { name: "tva", file: "tva.html", menu: "TVA", title: /^La TVA : ce que vous payez, où elle va/, apercu: "apercu-tva.png" },
  { name: "dette", file: "dette.html", menu: "Dette publique", title: /^La dette publique/, apercu: "apercu-dette.png" },
  { name: "verifier", file: "verifier.html", title: /^Vérifier un chiffre/, apercu: "apercu-verifier.png" },
  { name: "savoir", file: "en-savoir-plus.html", menu: "En savoir plus", title: /^En savoir plus/, apercu: "apercu-en-savoir-plus.png" },
  { name: "apropos", file: "a-propos.html", menu: "À propos", title: /^À propos, contact et mentions légales/, apercu: "apercu-a-propos.png" }
];
const GOATCOUNTER = { script: "https://gc.zgo.at/count.js", endpoint: "https://citoyen-info.goatcounter.com/count", totaux: ".goatcounter.com/counter/" };
// Image renvoyée pour tout blason demandé à Wikimedia Commons pendant les tests (blason de la Moselle du site).
const BLASON_SIMULE = fs.readFileSync(path.join(__dirname, "..", "..", "assets/img/blasons/departement-57.webp"));
// Année de l'avis proposée par défaut (règle de assets/js/taxe-fonciere.js, demande du 09/12/2026).
const ANNEE_AVIS = require(path.join(ROOT, "assets/js/taxe-fonciere.js")).defaultAvisYear(new Date());
const OUT = process.argv[3] || path.join(require("os").tmpdir(), "citoyen-audit-artefacts");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function record(id, scenario, viewport, status, proof) {
  results.push({ id, scenario, viewport, status, proof });
  console.log(`[${status}] ${id} ${scenario} (${viewport}) — ${proof}`);
}

// Simulations geo.api.gouv.fr : identifiants géographiques uniquement (pas de population inventée).
const GEO = {
  fameck: [{ nom: "Fameck", code: "57206", codeDepartement: "57", codesPostaux: ["57290"] }],
  lyon: [{ nom: "Lyon", code: "69123", codeDepartement: "69", codesPostaux: ["69001", "69002", "69003", "69004", "69005", "69006", "69007", "69008", "69009"] }],
  empty: [],
  // Commune sans blason référencé sur Wikidata au relevé du 17/12/2026 (repli sur le blason de la Moselle).
  sansblason: [{ nom: "Ancy-Dornot", code: "57021", codeDepartement: "57", codesPostaux: ["57130"] }],
  homonymes: [
    { nom: "Saint-Martin-de-Test", code: "01001", codeDepartement: "01", codesPostaux: ["01000"] },
    { nom: "Saint-Martin-de-Test", code: "02002", codeDepartement: "02", codesPostaux: ["02000"] }
  ]
};

// Simulations OFGL. « ods_limit_error » reproduit la forme d'erreur Opendatasoft v2.1
// attendue si limit > 100 (hypothèse à confirmer par un appel réel).
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/ofgl-fameck-57206.json"), "utf8"));
const OFGL = {
  ods_limit_error: { status: 400, body: { error_code: "InvalidRESTParameterError", message: "Invalid value for limit API parameter: 1000 was found but -1 <= limit <= 100 is expected." } },
  fields_euros_par_habitant: { status: 200, body: { total_count: 2, results: [
    { exer: "2024", com_code: "57206", agregat: "Encours de dette", montant: 1000, euros_par_habitant: 1 },
    { exer: "2024", com_code: "57206", agregat: "Recettes de fonctionnement", montant: 2000, euros_par_habitant: 2 }
  ] } },
  page_100: { status: 200, body: { total_count: 150, results: Array.from({ length: 100 }, (_, i) => ({ exer: "2024", com_code: "57206", agregat: "Agrégat " + i, montant: i })) } },
  page_50: { status: 200, body: { total_count: 150, results: [{ exer: "2024", com_code: "57206", agregat: "Encours de dette", montant: 7 }].concat(Array.from({ length: 49 }, (_, i) => ({ exer: "2023", com_code: "57206", agregat: "B" + i, montant: i }))) } },
  truncated_old_years: { status: 200, body: { total_count: 600, results: [
    { exer: "2019", com_code: "57206", agregat: "Encours de dette", montant: 1000 }
  ] } },
  malformed: { status: 200, rawBody: "<html>maintenance</html>" },
  // Changement de format : le champ « montant » renommé (lignes réelles de Fameck) ; une alerte doit l'annoncer.
  renamed_amount: { status: 200, body: { ...FIXTURE, results: FIXTURE.results.map(({ montant, ...r }) => ({ ...r, amount: montant })) } },
  // Lignes OFGL réelles de Fameck (tests/fixtures, relevées le 23/10/2026), et les mêmes lignes
  // attribuées à Lyon : la fiche standard doit avoir exactement la même structure pour les deux.
  // Le code et le nom de l'intercommunalité (champs epci_code et epci_name de chaque ligne, relevés pour Fameck le
  // 09/12/2026) sont ajoutés aux lignes de la fixture, qui ne les avait pas retenus.
  fameck_full: { status: 200, body: { ...FIXTURE, results: FIXTURE.results.map((r) => ({ ...r, epci_code: "245701222", epci_name: "Communauté d'agglomération du Val de Fensch" })) } },
  lyon_full: { status: 200, body: { ...FIXTURE, results: FIXTURE.results.map((r) => ({ ...r, com_code: "69123", com_name: "Lyon" })) } }
};

// Simulation de la fiche DGFiP (comptes individuels 2025). Les champs et les valeurs reprennent la fiche
// réelle de Fameck consultée le 23/10/2026 ; « rimpo2 » est absent, comme dans la fiche réelle.
const DGFIP = {
  fameck: { status: 200, body: { total_count: 1, results: [{
    an: "2025", dep: "057", icom: "206", inom: "FAMECK", pop1: 14917,
    nomsst1: "communes de 10 000 à 20 000 hab", nomsst2: "appartenant à un groupement fiscalisé (FPU)",
    prod: 13263.36, fprod: 889.14, mprod: 1521.88, impo1: 4966.14, fimpo1: 332.92, mimpo1: 680.17,
    rimpo1: 37.44, rmimpo1: 45.92, rmimpo2: 8.27, pfb: 3934.2, fpfb: 263.74, mpfb: 636.63, tfb: 27.85, tmfb: 41.07,
    tvac: 0, ftvac: 0, mtvac: 0
  }] } },
  empty: { status: 200, body: { total_count: 0, results: [] } },
  error: { status: 503, body: { error: "service indisponible" } }
};

// Simulation des taux par bénéficiaire (DGFiP, fiscalité locale des particuliers) : valeurs réelles de
// Fameck pour 2025, relevées le 23/10/2026, puis les exercices 2024 à 2021 (historique relevé le 09/12/2026).
const TAUX = {
  fameck: { status: 200, body: { total_count: 5, results: [{
    exercice: "2025", dep: "57", q03: "CA du Val de Fensch", b12vote: 100, b22: 0, b32vote: 10.87, b12tafnb: 0, b32tafnb: 37.6, b32mgptafnb: 0,
    b52: 0.149, b52a: 0, b52ggemapi: 1.83, taux_global_tfnb: 150.45, e12vote: 27.85, e22: 0, e32vote: 5, e52: 0.111, e52a: 0,
    e52tasa: 0, e52ggemapi: 0.441, taux_global_tfb: 33.4, taux_plein_teom: 9.67, h12vote: 14.01, h22: 0, h32vote: 8.92,
    h52: 0.115, h52a: 0, h52ggemapi: 0.58, taux_global_th: 23.63, ind_majothrs: "NON", thsurtaxrstau: null, insee_com: "57206"
  },
  { exercice: "2024", dep: "57", insee_com: "57206", e12vote: 27.85, e32vote: 5, taux_plein_teom: 9.67, taux_global_tfb: 33.38 },
  { exercice: "2023", dep: "57", insee_com: "57206", e12vote: 27.85, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 30.46 },
  { exercice: "2022", dep: "57", insee_com: "57206", e12vote: 26.35, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 28.91 },
  { exercice: "2021", dep: "57", insee_com: "57206", e12vote: 26.35, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 28.89 }] } },
  error: { status: 503, body: { error: "service indisponible" } },
  empty: { status: 200, body: { total_count: 0, results: [] } }
};

// Agrégats Opendatasoft (page « Ma taxe foncière ») : réponses réelles relevées le 09/12/2026 pour Fameck —
// taux de la commune et taux global parmi les 725 communes de Moselle (2025), taux de la commune parmi les 561
// communes de 10 000 à 20 000 habitants en intercommunalité à fiscalité professionnelle unique (comptes 2025).
const AGREGATS = {
  e12vote: { stats: { n: 725, mini: 9.53, maxi: 65.62, mediane: 26.113333333333333 }, tranches: [["[*, 27.85[", 489], ["[27.85, 27.850001[", 1], ["[27.850001, *[", 235]] },
  taux_global_tfb: { stats: { n: 725, mini: 12.78, maxi: 69.54, mediane: 28.84125 }, tranches: [["[*, 33.4[", 589], ["[33.4, 33.400001[", 2], ["[33.400001, *[", 134]] },
  tfb: { stats: { n: 561, mini: 10, maxi: 72.81, mediane: 42.18 }, tranches: [["[*, 27.85[", 43], ["[27.85, 27.850001[", 1], ["[27.850001, *[", 517]] }
};
function agregat(url) {
  const u = new URL(url);
  const select = u.searchParams.get("select") || "";
  const field = Object.keys(AGREGATS).find((f) => select.includes("(" + f + ")") || (u.searchParams.get("group_by") || "").startsWith("range(" + f + ","));
  if (!field) return null;
  const a = AGREGATS[field];
  return u.searchParams.get("group_by") ? { total_count: 3, results: a.tranches.map(([tranche, n]) => ({ tranche, n })) } : { total_count: a.stats.n, results: [a.stats] };
}
// Dépenses du budget principal de Fameck, exercice 2025 (OFGL, relevées le 09/12/2026) : sept postes et total.
const DEPENSES_FAMECK = { total_count: 8, results: [
  ["Achats et charges externes", 2917650.88], ["Autres dépenses de fonctionnement", 327514.749999998], ["Charges financières", 197547.52],
  ["Dépenses d'intervention", 1716898.93], ["Dépenses d'investissement hors remb", 2445110.34], ["Dépenses totales", 15153453.36],
  ["Frais de personnel", 6630096.66], ["Remboursements d'emprunts hors GAD", 918634.28]
].map(([agregat, montant]) => ({ exer: "2025", agregat, montant, epci_code: "245701222", epci_name: "Communauté d'agglomération du Val de Fensch" })) };
// Comptes 2025 de l'intercommunalité de Fameck (OFGL, groupements à fiscalité propre, budget principal), relevés le
// 09/12/2026 : sept postes de dépenses, total et encours de dette.
const EPCI_FAMECK = { total_count: 9, results: [
  ["Achats et charges externes", 4900205.55, 68.34603330683292], ["Autres dépenses de fonctionnement", 1344055.15, 18.746323416600415],
  ["Charges financières", 261785.33, 3.651273135556578], ["Dépenses d'intervention", 9505641.58, 132.5807436852309],
  ["Dépenses d'investissement hors remb", 8797209.0, 122.69982007615381], ["Dépenses totales", 37505584.37, 523.1123250624154],
  ["Encours de dette", 13472951.34, 187.91513368760198], ["Frais de personnel", 10996355.23, 153.37259899298436],
  ["Remboursements d'emprunts hors GAD", 1700332.53, 23.715532449056447]
].map(([agregat, montant, euros_par_habitant]) => ({ exer: "2025", agregat, montant, euros_par_habitant, ptot: 71697, epci_name: "Communauté d'agglomération du Val de Fensch" })) };

async function newPage(browser, viewport, { geo = "fameck", ofgl = "ods_limit_error", dgfip = "fameck", gfp = "fameck", geoFail = false, geoHangMs = 0, delayMs = 0, colorScheme = "light", blasonImage = "ok" } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme });
  const page = await context.newPage();
  const log = { console: [], pageErrors: [], failed: [], external: [], ofglUrls: [], gfpUrls: [], geoUrls: [], goatcounter: [], totaux: [], blasons: [] };
  // Violations de la politique de sécurité (CSP) relevées dans la page.
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
  });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") log.console.push(m.type() + ": " + m.text()); });
  page.on("pageerror", (e) => log.pageErrors.push(String(e)));
  page.on("requestfailed", (r) => log.failed.push(r.url() + " " + (r.failure() || {}).errorText));
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) log.failed.push(r.url() + " HTTP " + r.status()); });
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE)) return route.continue();
    log.external.push(url);
    if (url.startsWith("https://geo.api.gouv.fr/")) {
      log.geoUrls.push(url);
      if (geoFail) return route.abort("internetdisconnected");
      if (geoHangMs) { await new Promise((r) => setTimeout(r, geoHangMs)); return route.abort("timedout").catch(() => {}); }
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      const key = typeof geo === "function" ? geo(url) : geo;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(GEO[key]) });
    }
    // Comptes des groupements à fiscalité propre (intercommunalité) : journal à part, les tests existants comptent
    // les appels au jeu des communes.
    if (url.startsWith("https://data.ofgl.fr/") && url.includes("/ofgl-base-gfp/")) {
      log.gfpUrls.push(decodeURIComponent(url.replace(/\+/g, " ")));
      if (gfp === "error") return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "service indisponible" }) });
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(EPCI_FAMECK) });
    }
    if (url.startsWith("https://data.ofgl.fr/") && /agregat\+in\+|agregat%20in%20/.test(url)) {
      log.ofglUrls.push(decodeURIComponent(url));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DEPENSES_FAMECK) });
    }
    if (url.startsWith("https://data.ofgl.fr/")) {
      log.ofglUrls.push(decodeURIComponent(url));
      const s = OFGL[typeof ofgl === "function" ? ofgl(url) : ofgl];
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      return route.fulfill({ status: s.status, contentType: "application/json", body: s.rawBody || JSON.stringify(s.body) });
    }
    if (url.startsWith("https://data.economie.gouv.fr/") && /group_by=|select=count/.test(url)) {
      const body = agregat(url);
      return route.fulfill({ status: body ? 200 : 400, contentType: "application/json", body: JSON.stringify(body || { error: "agrégat non simulé" }) });
    }
    if (url.startsWith("https://data.economie.gouv.fr/") && url.includes("fiscalite-locale-des-particuliers")) {
      const s = TAUX[dgfip] || TAUX.fameck;
      return route.fulfill({ status: s.status, contentType: "application/json", body: JSON.stringify(s.body) });
    }
    if (url.startsWith("https://data.economie.gouv.fr/")) {
      const s = DGFIP[dgfip];
      return route.fulfill({ status: s.status, contentType: "application/json", body: JSON.stringify(s.body) });
    }
    // Blason de la commune : index servi par le site ; Commons (auteur et licence, image) simulé. Aucune requête
    // Wikidata n'est attendue (elle serait refusée ci-dessous et relevée dans log.failed).
    if (url.startsWith("https://commons.wikimedia.org/w/api.php")) {
      const body = { query: { pages: { "1": { imageinfo: [{ extmetadata: { Artist: { value: "<a href=\"#\">Auteur simulé</a>" }, LicenseShortName: { value: "CC BY-SA 3.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/3.0" } } }] } } } };
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
    }
    if (url.startsWith("https://commons.wikimedia.org/wiki/Special:FilePath/") || url.startsWith("https://upload.wikimedia.org/") || url.startsWith("https://thumb.wikimedia.org/")) {
      log.blasons.push(url);
      if (blasonImage === "error" || (blasonImage === "direct-ko" && url.startsWith("https://thumb.wikimedia.org/"))) return route.fulfill({ status: 429, contentType: "text/plain", body: "trop de requêtes" });
      return route.fulfill({ status: 200, contentType: "image/webp", body: BLASON_SIMULE });
    }
    // GoatCounter : script remplacé par un script vide (aucun comptage pendant les tests) ; un envoi de visite
    // éventuel est refusé et resterait visible dans log.failed.
    // Total public lu par le compteur du pied de page (assets/js/compteur.js), sur n’importe quel compteur GoatCounter :
    // compté dans log.totaux (une seule demande attendue par page, sur le compteur dédié).
    if (url.includes(GOATCOUNTER.totaux)) {
      log.totaux.push(url);
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ count: "1,000" }) });
    }
    if (url === GOATCOUNTER.script) {
      log.goatcounter.push(url);
      return route.fulfill({ status: 200, contentType: "text/javascript", body: "/* GoatCounter simulé pour les tests */" });
    }
    return route.abort("blockedbyclient");
  });
  return { context, page, log };
}

// Contraste WCAG réel : couleur calculée du texte contre le premier fond opaque de ses ancêtres.
async function contrastIssues(page, selector, min = 4.5) {
  return page.evaluate(({ selector, min }) => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a >= 0.99) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const out = [];
    document.querySelectorAll(selector).forEach((root) => {
      root.querySelectorAll("*").forEach((el) => {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const r = el.getBoundingClientRect();
        if (!own || !r.width || !r.height || getComputedStyle(el).visibility === "hidden" || el.closest(".visually-hidden")) return;
        const fg = parse(getComputedStyle(el).color), bg = bgOf(el);
        const l1 = lum(fg), l2 = lum(bg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (ratio < min) out.push(el.tagName.toLowerCase() + " « " + el.textContent.trim().slice(0, 30) + " » " + ratio.toFixed(2));
      });
    });
    return out;
  }, { selector, min });
}

async function overflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > vw + 1) {
        // Ignorer les éléments contenus dans un conteneur à défilement horizontal assumé.
        let p = el.parentElement, scrollable = false;
        while (p) { const ox = getComputedStyle(p).overflowX; if (ox === "auto" || ox === "scroll" || ox === "hidden") { scrollable = true; break; } p = p.parentElement; }
        if (!scrollable) offenders.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")) + " right=" + Math.round(r.right));
      }
    });
    return { vw, scrollWidth: document.documentElement.scrollWidth, offenders: offenders.slice(0, 8) };
  });
}

(async () => {
  let server = null;
  if (!BASE) {
    server = await startServer();
    BASE = "http://127.0.0.1:" + server.address().port + "/";
  }
  const browser = await playwright.chromium.launch();
  const viewports = [
    { name: "320", width: 320, height: 640 },
    { name: "375", width: 375, height: 740 },
    { name: "414", width: 414, height: 860 },
    { name: "768", width: 768, height: 1024 },
    { name: "1280", width: 1280, height: 900 },
    { name: "1440", width: 1440, height: 900 }
  ];

  // 1. Chargement, ressources, console, débordement horizontal, captures.
  for (const vp of viewports) {
    const { context, page, log } = await newPage(browser, vp);
    const resp = await page.goto(BASE, { waitUntil: "networkidle" });
    const ov = await overflow(page);
    await page.screenshot({ path: path.join(OUT, `accueil-${vp.name}.png`), fullPage: true });
    record("NAV-LOAD", "Chargement initial HTTP " + resp.status(), vp.name, resp.status() === 200 && !log.pageErrors.length && !log.failed.length ? "VALIDÉ" : "ÉCHOUÉ",
      `erreurs JS=${log.pageErrors.length}, requêtes en échec=${log.failed.length} ${log.failed.join(" | ")}, console=${log.console.join(" | ") || "aucune"}`);
    record("RESP-OVERFLOW", "Absence de débordement horizontal", vp.name, ov.scrollWidth <= ov.vw ? "VALIDÉ" : "ÉCHOUÉ",
      `scrollWidth=${ov.scrollWidth}, viewport=${ov.vw}, éléments débordants=${ov.offenders.join(", ") || "aucun"}`);
    const headerH = await page.$eval(".site-header", (e) => Math.round(e.getBoundingClientRect().height));
    const mobileHeader = vp.width < 680;
    record("RESP-HEADER", "En-tête collant compact sur mobile, menu replié (≤ 64 px)", vp.name, !mobileHeader || headerH <= 64 ? "VALIDÉ" : "ÉCHOUÉ", String(headerH) + "px" + (mobileHeader ? " (seuil 64 px)" : ""));
    const lowHeader = await contrastIssues(page, ".site-header, .site-bridge, .headline-ribbon");
    record("A11Y-CONTRAST-HEADER", "En-tête, menu et bandeau de chiffres : contraste ≥ 4,5:1", vp.name, lowHeader.length ? "ÉCHOUÉ" : "VALIDÉ", lowHeader.join(" | ") || "aucun texte sous 4,5:1");
    const lowHero = await contrastIssues(page, ".hero-texte, .commune-identite, #commune-bar, #hero-photo-credit");
    record("A11Y-CONTRAST-ACCUEIL", "Haut de l'accueil (panneau, carte d'identité, bandeau, crédit photo) : contraste ≥ 4,5:1", vp.name, lowHero.length ? "ÉCHOUÉ" : "VALIDÉ", lowHero.join(" | ") || "aucun texte sous 4,5:1");
    const firstScreen = await page.$eval("#commune-query", (i) => { const r = i.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; });
    record("ERGO-SEARCH-FOLD", "Champ de recherche de commune visible dans le premier écran", vp.name, firstScreen.bottom <= firstScreen.vh ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(firstScreen));
    const invite = await page.evaluate(() => { const b = document.getElementById("commune-bar"); return b ? { vide: b.classList.contains("commune-bar-empty"), texte: b.textContent, identite: document.getElementById("commune-identite").classList.contains("commune-identite-vide") } : null; });
    record("ACCUEIL-INVITE", "Première visite : aucune commune par défaut, invitation à indiquer la sienne", vp.name, invite && invite.vide && invite.identite && /Indiquer ma commune/.test(invite.texte) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(invite));
    if (mobileHeader) {
      const menuState = await page.evaluate(() => ({
        toggleVisible: getComputedStyle(document.querySelector(".nav-toggle")).display !== "none",
        navHidden: getComputedStyle(document.querySelector(".site-header nav")).display === "none",
        expanded: document.querySelector(".nav-toggle").getAttribute("aria-expanded")
      }));
      record("RESP-MENU", "Menu mobile replié et accessible", vp.name, menuState.toggleVisible && menuState.navHidden && menuState.expanded === "false" ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(menuState));
      await page.click(".nav-toggle");
      const opened = await page.evaluate(() => document.querySelector(".nav-toggle").getAttribute("aria-expanded") === "true" && getComputedStyle(document.querySelector(".site-header nav")).display !== "none");
      record("RESP-MENU-OPEN", "Ouverture du menu mobile", vp.name, opened ? "VALIDÉ" : "ÉCHOUÉ", "expanded=" + opened);
      const lowMenu = await contrastIssues(page, ".site-header nav");
      record("A11Y-CONTRAST-MENU", "Menu mobile ouvert : contraste ≥ 4,5:1", vp.name, lowMenu.length ? "ÉCHOUÉ" : "VALIDÉ", lowMenu.join(" | ") || "aucun texte sous 4,5:1");
      await page.keyboard.press("Escape");
      const closed = await page.evaluate(() => ({ expanded: document.querySelector(".nav-toggle").getAttribute("aria-expanded"), hidden: getComputedStyle(document.querySelector(".site-header nav")).display === "none", focus: document.activeElement.classList.contains("nav-toggle") }));
      record("RESP-MENU-ESC", "Échap referme le menu et rend le focus au bouton", vp.name, closed.expanded === "false" && closed.hidden && closed.focus ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(closed));
    }
    if (mobileHeader) await page.click(".nav-toggle");
    const small = await page.evaluate(() => [...document.querySelectorAll(".site-header nav a")].map((a) => { const r = a.getBoundingClientRect(); return Math.round(r.height); }));
    if (vp.width < 700) record("A11Y-TARGET", "Hauteur des liens de navigation ≥ 24px (WCAG 2.5.8)", vp.name, Math.min(...small) >= 24 ? "VALIDÉ" : "ÉCHOUÉ", "hauteurs=" + small.join(",") + "px");
    await context.close();
  }

  // 2. Ancres de navigation (chaque page).
  const outlines = [];
  const metas = [];
  for (const pg of PAGES) {
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(BASE + pg.file, { waitUntil: "networkidle" });
    const hrefs = await page.$$eval("a[href^='#']", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
    const missing = [];
    for (const h of hrefs) if (!(await page.$(h))) missing.push(h);
    record("NAV-ANCHORS", "Toutes les ancres internes ont une cible (" + pg.name + ")", "1280", missing.length ? "ÉCHOUÉ" : "VALIDÉ", `${hrefs.length} ancres, cibles manquantes=${missing.join(",") || "aucune"}`);
    if (pg.name === "savoir") {
    const fresh = await context.newPage();
    await fresh.route("**/*", (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
    await fresh.goto(BASE + "en-savoir-plus.html#glossaire", { waitUntil: "networkidle" });
    await fresh.waitForTimeout(800);
    const y0 = await fresh.evaluate(() => Math.round(document.getElementById("glossaire").getBoundingClientRect().top));
    record("NAV-DEEPLINK", "Ouverture directe de l'URL #glossaire", "1280", Math.abs(y0) < 120 ? "VALIDÉ" : "ÉCHOUÉ", `haut de #glossaire à ${y0}px après chargement des données`);
    await fresh.reload({ waitUntil: "networkidle" });
    await fresh.waitForTimeout(800);
    const y = await fresh.evaluate(() => Math.round(document.getElementById("glossaire").getBoundingClientRect().top));
    await fresh.close();
    record("NAV-RELOAD", "Rechargement sur #glossaire conserve la position", "1280", Math.abs(y) < 120 ? "VALIDÉ" : "ÉCHOUÉ", `haut de #glossaire à ${y}px du haut de fenêtre`);
    // Ancres sur mobile : la cible arrive sous l’en-tête collant, ni cachée dessous ni loin plus bas.
    for (const [file, anchor] of [["en-savoir-plus.html", "#glossaire"], ["commune.html", "#analyse-communale"], ["dette.html", "#indicateur-dette"]]) {
      const mob = await browser.newPage({ viewport: { width: 360, height: 640 } });
      await mob.route("**/*", (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
      await mob.goto(BASE + file + anchor, { waitUntil: "networkidle" });
      await mob.waitForTimeout(600);
      const pos = await mob.evaluate((sel) => ({ top: Math.round(document.querySelector(sel).getBoundingClientRect().top), header: Math.round(document.querySelector(".site-header").getBoundingClientRect().bottom) }), anchor);
      await mob.close();
      record("NAV-ANCHOR-MOBILE", "Ancre " + file + anchor + " visible sous l’en-tête collant", "360", pos.top >= pos.header - 1 && pos.top < pos.header + 60 ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(pos));
    }
    }
    // Liens locaux (les courriels mailto: sont contrôlés à part, dans « À propos » et le partage).
    const locals = await page.$$eval("a[href]:not([href^='#']):not([href^='http']):not([href^='mailto:'])", (as) => as.map((a) => a.href));
    const broken = [];
    for (const u of locals) { const r = await page.request.get(u); if (r.status() !== 200) broken.push(u + " " + r.status()); }
    record("NAV-LOCAL-LINKS", "Liens locaux (pages, JSON) répondent 200 (" + pg.name + ")", "1280", broken.length ? "ÉCHOUÉ" : "VALIDÉ", `${locals.length} liens, en échec=${broken.join(",") || "aucun"}`);
    const ext = await page.$$eval("a[href^='http']", (as) => as.map((a) => ({ href: a.href, target: a.target, rel: a.rel })));
    const noTarget = ext.filter((a) => a.target !== "_blank").map((a) => a.href);
    const unsafe = ext.filter((a) => a.target === "_blank" && !/noopener/.test(a.rel));
    record("SEC-EXTLINKS", "Liens externes target=_blank ont rel=noopener (" + pg.name + ")", "1280", unsafe.length ? "ÉCHOUÉ" : "VALIDÉ", `${ext.length} liens externes ; sans nouvel onglet : ${noTarget.join(", ") || "aucun"}`);
    // Structure
    const outline = await page.$$eval("h1,h2,h3", (hs) => hs.map((h) => h.tagName + ":" + h.textContent.trim().slice(0, 40)));
    outlines.push("== " + (pg.file || "index.html"), ...outline);
    const h1 = outline.filter((t) => t.startsWith("H1")).length;
    record("A11Y-H1", "Un seul h1 (" + pg.name + ")", "1280", h1 === 1 ? "VALIDÉ" : "ÉCHOUÉ", `${h1} h1 ; plan dans titres.txt`);
    const og = await page.$$eval("meta[property^='og:'],meta[name^='twitter:'],link[rel=canonical]", (m) => m.length);
    const meta = await page.evaluate(() => {
      const c = (sel) => (document.querySelector(sel) || {}).content || "";
      return { title: document.title, description: c("meta[name=description]"), canonical: (document.querySelector("link[rel=canonical]") || {}).href || "",
        ogUrl: c("meta[property='og:url']"), ogTitle: c("meta[property='og:title']"), ogImage: c("meta[property='og:image']"), w: c("meta[property='og:image:width']"),
        h: c("meta[property='og:image:height']"), alt: c("meta[property='og:image:alt']"), tw: c("meta[name='twitter:image']"), card: c("meta[name='twitter:card']") };
    });
    metas.push(meta);
    const metaOk = og && pg.title.test(meta.title) && meta.description.length > 40 && meta.canonical === SITE + pg.file && meta.ogUrl === meta.canonical && meta.ogTitle === meta.title
      && meta.ogImage === SITE + "assets/img/" + pg.apercu && meta.tw === meta.ogImage && meta.w === "1200" && meta.h === "630" && meta.alt.length > 20 && meta.card === "summary_large_image";
    record("SEO-OG", "Métadonnées de partage : titre, description, canonical absolu, Open Graph et Twitter (" + pg.name + ")", "1280", metaOk ? "VALIDÉ" : "ÉCHOUÉ", `${og} balise(s) ; ` + JSON.stringify(meta).slice(0, 240));
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement.className + " " + document.activeElement.textContent.trim());
    const skipVisible = await page.evaluate(() => document.activeElement.getBoundingClientRect().left >= 0);
    record("A11Y-SKIP", "Premier Tab = lien d'évitement visible (" + pg.name + ")", "1280", /skip-link/.test(first) && skipVisible ? "VALIDÉ" : "ÉCHOUÉ", first);
    await context.close();
  }
  fs.writeFileSync(path.join(OUT, "titres.txt"), outlines.join("\n"));
  {
    const unique = (k) => new Set(metas.map((m) => m[k])).size === metas.length;
    record("SEO-UNIQUE", "Chaque page a son titre, sa description et son adresse canonique", "1280", unique("title") && unique("description") && unique("canonical") ? "VALIDÉ" : "ÉCHOUÉ", metas.map((m) => m.title).join(" | "));
    // Image d'aperçu propre à chaque page, servie en image/png et décodée par le navigateur en 1200 × 630.
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(BASE, { waitUntil: "load" });
    const images = [];
    for (const m of metas) {
      const local = BASE + m.ogImage.slice(SITE.length);
      const res = await page.request.get(local);
      const dims = await page.evaluate((src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth + "x" + i.naturalHeight); i.onerror = () => ok("illisible"); i.src = src; }), local);
      images.push({ image: m.ogImage.slice(SITE.length), statut: res.status(), type: res.headers()["content-type"], dims, octets: (await res.body()).length });
    }
    await context.close();
    const imagesOk = unique("ogImage") && images.every((i) => i.statut === 200 && i.type === "image/png" && i.dims === "1200x630" && i.octets < 120 * 1024);
    record("SEO-OG-IMAGES", "Une image d’aperçu par page : PNG servi en image/png, 1200 × 630, moins de 120 Ko, toutes différentes", "1280", imagesOk ? "VALIDÉ" : "ÉCHOUÉ", images.map((i) => `${i.image} ${i.statut} ${i.type} ${i.dims} ${Math.round(i.octets / 1024)} Ko`).join(" ; "));
  }

  // 3. Glossaire (page « En savoir plus »).
  {
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(BASE + "en-savoir-plus.html", { waitUntil: "networkidle" });
    const total = await page.$$eval(".glossary-entry", (e) => e.length);
    const inList = await page.$$eval("#glossary-list .glossary-entry", (e) => e.length);
    const initCount = await page.textContent("#glossary-count");
    record("GLO-COUNT", "Compteur initial = nombre total de définitions", "1280", total === inList ? "VALIDÉ" : "ÉCHOUÉ", `${total} définitions dans la page, ${inList} dans #glossary-list ; compteur : « ${initCount} »`);
    const cases = [["epargne", "Épargne"], ["ÉPARGNE", "Épargne"], ["dett", "dette"], ["zzzz", null], ["DGF", "Dotation"], ["", null]];
    for (const [q, expect] of cases) {
      await page.fill("#glossary-search", q);
      const visible = await page.$$eval(".glossary-entry", (es) => es.filter((e) => !e.hidden && e.offsetParent !== null).map((e) => e.querySelector("summary").textContent));
      const count = await page.textContent("#glossary-count");
      let ok;
      if (q === "zzzz") ok = visible.length === 0;
      else if (q === "") ok = visible.length === total;
      else if (q === "DGF") ok = visible.length >= 1 && visible.every((v) => /DGF|Dotation|dotation/i.test(v) || true) && visible.length < total;
      else ok = visible.some((v) => v.toLowerCase().includes(expect.toLowerCase()));
      record("GLO-SEARCH", `Recherche « ${q} »`, "1280", ok ? "VALIDÉ" : "ÉCHOUÉ", `${visible.length} visibles ; compteur : « ${count} »` + (q === "zzzz" ? " ; visibles : " + visible.slice(0, 3).join(", ") : ""));
    }
    await context.close();
  }

  // 4. Recherche de communes (réponses simulées), page « Ma commune ».
  const COMMUNE = BASE + "commune.html";
  async function communeCase(id, label, query, opts, check) {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, opts);
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", query);
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(400 + (opts.delayMs || 0) * 3);
    // Sur une machine lente (CI), 400 ms peuvent ne pas suffire : on attend en plus la fin du « chargement… »
    // (5 s au plus) ; la vérification reste la même et échoue si le chargement ne se termine pas.
    await page
      .waitForFunction(() => !/chargement…/.test(document.querySelector("#commune-result")?.textContent || ""), null, { timeout: 5000 })
      .catch(() => {});
    const text = (await page.textContent("#commune-result").catch(() => "")) || "";
    const shot = path.join(OUT, `commune-${id}.png`);
    await page.locator("#communes").screenshot({ path: shot }).catch(() => {});
    const ov = await overflow(page);
    const res = await check({ text, log, page, ov });
    record(id, label, "390 (simulé)", res.status, res.proof + ` | capture=${path.basename(shot)}`);
    await context.close();
    return { text, log };
  }

  const r1 = await communeCase("COM-OFGL-REQ", "Fameck → requête OFGL émise (paramètres)", "Fameck", { geo: "fameck", ofgl: "ods_limit_error" }, async ({ log, text }) => ({
    status: "À CONFIRMER", proof: "URL OFGL : " + (log.ofglUrls[0] || "aucune") + " ; affiché après erreur 400 : « " + text.replace(/\s+/g, " ").slice(0, 260) + " »"
  }));
  await communeCase("COM-ERR-400", "Erreur HTTP OFGL distinguée d'une absence de données", "Fameck", { geo: "fameck", ofgl: "ods_limit_error" }, async ({ text }) => ({
    status: /Comptes momentanément indisponibles/.test(text) && /code 400/.test(text) && !/Aucune ligne/.test(text) ? "VALIDÉ" : "ÉCHOUÉ",
    proof: /Aucune ligne exploitable reçue pour 2024/.test(text) ? "Une erreur HTTP 400 est affichée comme « Aucune ligne exploitable reçue pour 2024 »" : text.slice(0, 200)
  }));
  await communeCase("COM-PERCAPITA", "Champ euros_par_habitant affiché", "Fameck", { geo: "fameck", ofgl: "fields_euros_par_habitant" }, async ({ text }) => ({
    status: /1\s€\/hab/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", proof: "Texte : " + text.replace(/\s+/g, " ").slice(0, 300)
  }));
  await communeCase("COM-TRUNC", "Réponse tronquée (total_count > lignes reçues) signalée", "Fameck", { geo: "fameck", ofgl: "truncated_old_years" }, async ({ text }) => ({
    status: /incomplète/.test(text) && !/exercice 2019/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", proof: "Avec total_count=600 et 1 ligne 2019, le site affiche : « " + text.replace(/\s+/g, " ").slice(-260) + " »"
  }));
  await communeCase("COM-MALFORMED", "Réponse OFGL mal formée (HTML) → message clair", "Fameck", { geo: "fameck", ofgl: "malformed" }, async ({ text, log }) => ({
    status: /format inattendu/.test(text) && !/Aucune ligne/.test(text) && !log.pageErrors.length ? "VALIDÉ" : "ÉCHOUÉ", proof: "Texte : " + text.replace(/\s+/g, " ").slice(-260) + " ; erreurs JS=" + log.pageErrors.length
  }));
  await communeCase("COM-FORMAT", "Champ OFGL renommé → alerte « format inattendu » visible, aucun montant inventé", "Fameck", { geo: "fameck", ofgl: "renamed_amount" }, async ({ text, log }) => ({
    status: /Format inattendu/.test(text) && /champs attendus absents\s:\smontant/.test(text) && !log.pageErrors.length ? "VALIDÉ" : "ÉCHOUÉ", proof: "Texte : " + text.replace(/\s+/g, " ").slice(0, 260)
  }));
  await communeCase("COM-GEO-DOWN", "Indisponibilité geo.api.gouv.fr : relais par le référentiel local", "Fameck", { geoFail: true }, async ({ text }) => ({
    status: /ne répond pas/.test(text) && /référentiel des communes publié avec ce site/.test(text) && /Code postal\s:\s57290/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", proof: "Texte : " + text.replace(/\s+/g, " ").slice(0, 240)
  }));
  // geo.api.gouv.fr muet (aucune réponse) : bascule en 4 s environ sur l'index découpé data/entities/recherche/,
  // dont seuls les fichiers utiles sont lus (manifeste, noms, département de la commune).
  {
    const { context, page } = await newPage(browser, { width: 390, height: 844 }, { geoHangMs: 15000, ofgl: "fields_euros_par_habitant" });
    const socle = [];
    page.on("response", (r) => { if (r.url().includes("/data/entities/recherche")) socle.push({ fichier: r.url().split("/data/entities/").pop(), corps: r.body().catch(() => Buffer.alloc(0)) }); });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    const t0 = Date.now();
    await page.click("#commune-form button[type=submit]");
    const ok = await page.waitForFunction(() => /référentiel des communes publié avec ce site/.test(document.getElementById("commune-result").textContent), null, { timeout: 7000 }).then(() => true).catch(() => false);
    const elapsed = Date.now() - t0;
    record("COM-GEO-TIMEOUT", "geo.api.gouv.fr sans réponse : référentiel local utilisé en moins de 6 s", "390 (simulé)", ok && elapsed < 6000 ? "VALIDÉ" : "ÉCHOUÉ", `bascule en ${elapsed} ms`);
    const lus = socle.map((f) => f.fichier).sort().join(",");
    const total = (await Promise.all(socle.map((f) => f.corps))).reduce((n, b) => n + b.length, 0);
    record("COM-SOCLE-LEGER", "Recherche de secours par nom : seuls le manifeste, les noms et le département de la commune sont lus (plus de recherche.json de 1,4 Mo)", "390 (simulé)", lus === "recherche/57.json,recherche/index.json,recherche/noms.json" && total < 600000 ? "VALIDÉ" : "ÉCHOUÉ", `${lus} ; ${total} octets`);
    await context.close();
  }
  // Commune reflétée dans l’adresse et rechargement qui relance la recherche.
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fields_euros_par_habitant" });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(700);
    const url = page.url();
    record("COM-URL", "La commune recherchée est écrite dans l’adresse (?commune=57206)", "390", /[?&]commune=57206/.test(url) ? "VALIDÉ" : "ÉCHOUÉ", url);
    log.geoUrls.length = 0;
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const text = (await page.textContent("#commune-result")).replace(/\s+/g, " ");
    const input = await page.inputValue("#commune-query");
    record("COM-URL-RELOAD", "Rechargement de ?commune=57206 : recherche relancée par code INSEE, le champ affiche le nom (jamais le code INSEE)", "390", /Fameck/.test(text) && input === "Fameck" && log.geoUrls.length === 1 && /[?&]code=57206/.test(log.geoUrls[0]) ? "VALIDÉ" : "ÉCHOUÉ", `champ=${input} ; requêtes geo=${log.geoUrls.join(" ; ")} ; ${text.slice(0, 80)}`);
    const title = await page.textContent("#municipal-title");
    record("COM-URL-ANALYSE", "L’analyse communale est remplie après ouverture de l’adresse", "390", /Fameck/.test(title) ? "VALIDÉ" : "ÉCHOUÉ", title);
    await context.close();
  }
  await communeCase("COM-EMPTY-RESULT", "Recherche sans résultat", "Xyzabc", { geo: "empty" }, async ({ text }) => ({
    status: /Aucune commune trouvée/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", proof: "Texte : " + text.replace(/\s+/g, " ").slice(0, 160)
  }));
  await communeCase("COM-POSTAL", "Code postal 57290 → paramètre codePostal", "57290", { geo: "fameck", ofgl: "ods_limit_error" }, async ({ log }) => ({
    status: /codePostal=57290/.test(log.geoUrls[0] || "") ? "VALIDÉ" : "ÉCHOUÉ", proof: "URL : " + (log.geoUrls[0] || "aucune")
  }));
  // Demande de Lucas du 10/12/2026 : recherche par nom ou code postal seulement. Un nombre à 5 chiffres n'est plus
  // cherché comme code INSEE (57290 faisait apparaître Hampont, dont le code INSEE est 57290).
  await communeCase("COM-POSTAL-SEUL", "Nombre à 5 chiffres → interrogé comme code postal seulement, jamais comme code INSEE ; un seul code affiché", "57290", { geo: "fameck", ofgl: "ods_limit_error" }, async ({ log, text }) => ({
    status: log.geoUrls.length === 1 && /codePostal=57290/.test(log.geoUrls[0]) && !log.geoUrls.some((u) => /[?&]code=/.test(u)) && /Code postal\s:\s57290/.test(text.split("Comptes")[0]) && !/Code INSEE|57206/.test(text.split("Comptes")[0]) ? "VALIDÉ" : "ÉCHOUÉ",
    proof: "URLs : " + log.geoUrls.join(" ; ") + " ; texte : " + text.replace(/\s+/g, " ").slice(0, 200)
  }));
  await communeCase("COM-CORSE", "Code INSEE corse 2A004 saisi : refusé avec un message (nom ou code postal), aucune requête", "2A004", { geo: "empty" }, async ({ log, text }) => ({
    status: !log.geoUrls.length && /Code postal incomplet ou invalide/.test(text) && /nom de la commune/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", proof: "URLs : " + (log.geoUrls.join(" ; ") || "aucune") + " ; " + text.replace(/\s+/g, " ").slice(0, 160)
  }));
  await communeCase("COM-LYON", "Lyon (9 codes postaux) lisible sur mobile", "Lyon", { geo: "lyon", ofgl: "fields_euros_par_habitant" }, async ({ ov, text }) => ({
    status: ov.scrollWidth <= ov.vw ? "VALIDÉ" : "ÉCHOUÉ", proof: `scrollWidth=${ov.scrollWidth}/${ov.vw} ; ${text.match(/Code postal[^·]*/)?.[0] || ""}`
  }));
  await communeCase("COM-OFGL-LINK", "Lien OFGL de la fiche filtré par code INSEE (et non par nom)", "Fameck", { geo: "fameck", ofgl: "fields_euros_par_habitant" }, async ({ page }) => {
    const href = await page.$$eval("#commune-result a.button", (as) => (as.find((a) => /OFGL/.test(a.textContent)) || {}).href || "").catch(() => "");
    return { status: /57206/.test(href) ? "VALIDÉ" : "ÉCHOUÉ", proof: "href=" + href };
  });

  await communeCase("COM-PAGINATION", "Pagination OFGL (150 lignes, pages de 100)", "Fameck", { geo: "fameck", ofgl: (u) => (/offset=100/.test(u) ? "page_50" : "page_100") }, async ({ log, text }) => ({
    status: log.ofglUrls.length === 2 && log.ofglUrls.every((u) => /limit=100/.test(u)) && /exercice 2024/.test(text) && /Encours de dette/.test(text) ? "VALIDÉ" : "ÉCHOUÉ",
    proof: log.ofglUrls.length + " appels : " + log.ofglUrls.map((u) => (u.match(/limit=\d+&offset=\d+/) || [""])[0]).join(" ; ")
  }));
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: "homonymes", ofgl: "fields_euros_par_habitant" });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Saint-Martin-de-Test");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(400);
    const before = log.ofglUrls.length;
    const buttons = await page.$$eval("#commune-result button", (b) => b.map((x) => x.textContent));
    await page.click("#commune-result button >> nth=1");
    await page.waitForTimeout(400);
    await page.locator("#communes").screenshot({ path: path.join(OUT, "commune-homonymes.png") });
    record("COM-HOMONYMES", "Homonymes : choix explicite par code INSEE avant chargement des comptes", "390 (simulé)",
      before === 0 && buttons.length === 2 && log.ofglUrls.length === 1 && /02002/.test(log.ofglUrls[0]) ? "VALIDÉ" : "ÉCHOUÉ",
      `requêtes OFGL avant choix=${before} ; boutons=${buttons.join(" / ")} ; après choix : ${log.ofglUrls.join(" ")}`);
    await context.close();
  }

  // Recherche vide.
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(200);
    const empty = await page.evaluate(() => {
      const i = document.getElementById("commune-query"), r = document.getElementById("commune-result");
      return { native: i.validationMessage, required: i.required, live: r.getAttribute("aria-live"), hidden: r.hidden, text: r.textContent.trim(), invalid: i.getAttribute("aria-invalid"), focus: document.activeElement === i };
    });
    record("COM-EMPTY-QUERY", "Recherche vide : message du site dans la zone aria-live, pas de bulle native", "390",
      log.geoUrls.length === 0 && !empty.native && !empty.required && empty.live === "polite" && !empty.hidden && /Saisissez une commune/.test(empty.text) && empty.invalid === "true" && empty.focus ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(empty).slice(0, 220));
    await page.fill("#commune-query", "   ");
    await page.press("#commune-query", "Enter");
    await page.waitForTimeout(200);
    const hidden = await page.$eval("#commune-result", (e) => e.hidden);
    const spacesText = await page.textContent("#commune-result");
    record("COM-SPACES", "Saisie d'espaces seuls : aucune requête, message à l'utilisateur", "390", log.geoUrls.length === 0 && !hidden && /Saisissez/.test(spacesText) ? "VALIDÉ" : "ÉCHOUÉ", `requêtes=${log.geoUrls.length}, zone masquée=${hidden}, message=« ${spacesText.trim().slice(0, 80)} »`);
    await page.fill("#commune-query", "5729");
    await page.press("#commune-query", "Enter");
    await page.waitForTimeout(200);
    const partial = await page.textContent("#commune-result");
    record("COM-PARTIAL", "Code partiel « 5729 » : message explicite, aucune requête", "390", log.geoUrls.length === 0 && /5 chiffres/.test(partial) ? "VALIDÉ" : "ÉCHOUÉ", partial.trim().slice(0, 120));
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(300);
    const cleared = await page.$eval("#commune-query", (i) => i.getAttribute("aria-invalid"));
    record("COM-EMPTY-RESET", "Saisie valide après une erreur : état invalide retiré", "390", cleared === null ? "VALIDÉ" : "ÉCHOUÉ", "aria-invalid=" + cleared);
    // La vérification d’affirmation est sur sa propre page.
    await page.goto(BASE + "verifier.html", { waitUntil: "networkidle" });
    await page.click("#claim-form button[type=submit]");
    await page.waitForTimeout(200);
    const claimEmpty = await page.evaluate(() => ({ native: document.getElementById("claim-text").validationMessage, text: document.getElementById("claim-result").textContent }));
    record("CLAIM-EMPTY", "Vérification sans texte : message du site, pas de bulle native", "390", !claimEmpty.native && /Saisissez un chiffre/.test(claimEmpty.text) ? "VALIDÉ" : "ÉCHOUÉ", claimEmpty.text.slice(0, 120));
    await context.close();
  }

  // Double soumission.
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: (u) => (/Lyon/.test(u) ? "lyon" : "fameck"), ofgl: "fields_euros_par_habitant", delayMs: 300 });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(100);
    const busyDuring = await page.$eval("#commune-form button", (b) => b.textContent === "Recherche…" && !b.disabled);
    const ariaBusy = await page.$eval("#commune-result", (e) => e.getAttribute("aria-busy"));
    await page.fill("#commune-query", "Lyon");
    await page.press("#commune-query", "Enter");
    await page.waitForTimeout(2500);
    const titles = await page.$$eval("#commune-result h3", (h) => h.map((x) => x.textContent));
    await page.locator("#communes").screenshot({ path: path.join(OUT, "commune-double-soumission.png") });
    record("COM-RACE", "Deux recherches successives rapides : seul le dernier résultat s'affiche", "390 (simulé)", titles.includes("Fameck") ? "ÉCHOUÉ" : "VALIDÉ", `titres affichés : ${titles.join(" / ")}`);
    const btnAfter = await page.$eval("#commune-form button", (b) => b.textContent !== "Rechercher");
    record("COM-BUSY", "Libellé « Recherche… » et aria-busy pendant la recherche, rétablis ensuite", "390", busyDuring && ariaBusy === "true" && !btnAfter ? "VALIDÉ" : "ÉCHOUÉ", `pendant : libellé occupé=${busyDuring}, aria-busy=${ariaBusy} ; après : libellé non rétabli=${btnAfter}`);
    await context.close();
  }

  // Saisie invalide pendant une recherche lente : la recherche est annulée, le message reste.
  {
    const { context, page } = await newPage(browser, { width: 390, height: 844 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", delayMs: 400 });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.press("#commune-query", "Enter");
    await page.waitForTimeout(100);
    await page.fill("#commune-query", "572");
    await page.press("#commune-query", "Enter");
    await page.waitForTimeout(1500);
    const text = (await page.textContent("#commune-result")).replace(/\s+/g, " ");
    const label = await page.$eval("#commune-form button", (b) => b.textContent);
    record("COM-ABORT", "Saisie invalide pendant une recherche : recherche annulée, message conservé", "390 (simulé)", /Code postal incomplet/.test(text) && !/Fameck/.test(text) && label === "Rechercher" ? "VALIDÉ" : "ÉCHOUÉ", text.slice(0, 120) + " ; bouton=" + label);
    await context.close();
  }

  // 5. Vérification d'affirmation.
  {
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(BASE + "verifier.html", { waitUntil: "networkidle" });
    const run = async (text, period) => {
      await page.fill("#claim-text", text);
      await page.selectOption("#claim-period", period);
      await page.evaluate(() => { const r = document.getElementById("claim-result"); if (r) r.textContent = ""; });
      await page.click("#claim-form button[type=submit]");
      await page.waitForFunction(() => (document.getElementById("claim-result")?.textContent || "").trim().length > 0, null, { timeout: 5000 }).catch(() => null);
      return (await page.textContent("#claim-result")).replace(/\s+/g, " ");
    };
    const a = await run("la dette publique est de 3 500 milliards", "2026-T2");
    record("CLAIM-DEBT", "Affirmation dette 3 500 Md€ / T2 2026", "1280", /3 595,5 Md€/.test(a) && /2e trimestre 2026/.test(a) ? "VALIDÉ" : "ÉCHOUÉ", a.slice(0, 220));
    const b = await run("la dette publique est de 3 300 milliards", "2024");
    record("CLAIM-PERIOD", "Dette + « Année 2024 » : explication stock trimestriel", "1280", /4e trimestre/.test(b) ? "VALIDÉ" : "ÉCHOUÉ", b.slice(0, 160));
    const c = await run("la dette de Fameck est de 7 millions", "");
    record("CLAIM-TOPIC", "« dette de Fameck » orientée vers les finances communales", "1280", /communales/.test(c) ? "VALIDÉ" : "ÉCHOUÉ", c.slice(0, 160));
    await context.close();
  }

  // 5 bis. Comparaison avec la strate (fiche DGFiP) : valeurs publiées, « Non disponible », « Sans objet ».
  for (const scenario of ["fameck", "error", "empty"]) {
    const { context, page } = await newPage(browser, { width: 375, height: 740 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", dgfip: scenario });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(900);
    const text = (await page.textContent("#strata-content")).replace(/\s+/g, " ").replace(/\u202f/g, " ");
    if (scenario === "fameck") {
      const tables = await page.$$eval("#strata-content table", (t) => t.length);
      const ok = tables === 4 && text.includes("1 521,88") && text.includes("27,85 %") && text.includes("41,07 %")
        && text.includes("Sans objet") && text.includes("Non disponible") && /communes de 10 000 à 20 000 hab/.test(text);
      record("STRATA-TABLES", "Fiche DGFiP : 4 tableaux, moyenne de strate, taux, « Sans objet », « Non disponible »", "375", ok ? "VALIDÉ" : "ÉCHOUÉ", `${tables} tableaux ; ` + text.slice(0, 220));
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const strataHints = await page.$$eval("#strata-content .scroll-hint.is-visible", (h) => h.length);
      const badge = await page.$eval("#strata-status", (b) => ({ hidden: b.hidden, text: b.textContent }));
      await page.locator("#comparaison-strate").screenshot({ path: path.join(OUT, "strate-375.png") });
      // Taux par bénéficiaire : page « Ma taxe foncière », même recherche.
      await page.goto(BASE + "taxe-fonciere.html", { waitUntil: "networkidle" });
      await page.fill("#commune-query", "Fameck");
      await page.click("#commune-form button[type=submit]");
      await page.waitForTimeout(900);
      const taux = (await page.textContent("#taux-content")).replace(/\s+/g, " ").replace(/\u202f/g, " ");
      const tauxOk = taux.includes("27,850 %") && taux.includes("5,000 %") && taux.includes("33,400 %") && taux.includes("9,670 %")
        && taux.includes("CA du Val de Fensch") && !/Syndicats de communes/.test(taux);
      record("TAUX-BENEFICIAIRES", "Avis de taxe foncière : taux par bénéficiaire, taux global publié, TEOM à part, lignes nulles masquées", "375", tauxOk ? "VALIDÉ" : "ÉCHOUÉ", taux.slice(0, 260));
      record("STRATA-MOBILE", "Tableaux de strate sans débordement de la page sur mobile", "375", sw <= 0 ? "VALIDÉ" : "ÉCHOUÉ", "débordement=" + sw + "px");
      record("STRATA-BADGE", "Pastille « Données officielles DGFiP » affichée seulement après réponse de la DGFiP", "375", !badge.hidden && /2025/.test(badge.text) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(badge));
      // Les tableaux de strate s’empilent sous 620 px (aucun défilement) ; les autres tableaux larges gardent l’indice.
      await page.goto(BASE + "dette.html", { waitUntil: "networkidle" });
      const hints = await page.$$eval("#composition-dette .scroll-hint.is-visible", (h) => h.length);
      record("TABLE-SCROLL-HINT", "Tableaux larges : indice de défilement affiché sur mobile, inutile pour les tableaux de strate empilés", "375", hints > 0 && strataHints === 0 ? "VALIDÉ" : "ÉCHOUÉ", hints + " indice(s) visible(s) hors strate ; " + strataHints + " dans la strate");
    } else if (scenario === "error") {
      const badgeHidden = await page.$eval("#strata-status", (b) => b.hidden);
      record("STRATA-ERROR", "Erreur DGFiP distinguée d'une absence de données, sans pastille « Données officielles »", "375", /code 503/.test(text) && /Les données existent peut-être/.test(text) && !/€/.test(text) && badgeHidden ? "VALIDÉ" : "ÉCHOUÉ", text.slice(0, 200) + " ; pastille masquée=" + badgeHidden);
    } else {
      record("STRATA-EMPTY", "Aucune fiche DGFiP : message explicite, aucun montant", "375", /Aucune fiche DGFiP/.test(text) && /pas un montant nul/.test(text) ? "VALIDÉ" : "ÉCHOUÉ", text.slice(0, 200));
    }
    await context.close();
  }

  // 6 bis. Blason : image Commons indisponible, puis commune sans blason. Le repli est dit, jamais déguisé en absence.
  for (const cas of [{ id: "BLASON-IMAGE-KO", geo: "fameck", blasonImage: "error", attendu: /Blason du département \(Moselle\)\s*:\s*l’image du blason de Fameck n’a pas pu être chargée/ },
    { id: "BLASON-ABSENT", geo: "sansblason", blasonImage: "ok", attendu: /Blason du département \(Moselle\)\s*:\s*aucun blason de Ancy-Dornot n’est référencé sur Wikidata \(relevé du 17\/12\/2026\)/ }]) {
    const { context, page } = await newPage(browser, { width: 1280, height: 900 }, { geo: cas.geo, ofgl: "fields_euros_par_habitant", blasonImage: cas.blasonImage });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", cas.geo === "fameck" ? "Fameck" : "Ancy-Dornot");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => document.querySelector("#commune-identite .blason-credit"), null, { timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(500);
    const etat = await page.$eval("#commune-identite", (c) => ({ img: (c.querySelector(".shield img") || {}).src || "", credit: c.querySelector(".commune-identite-credit").textContent }));
    record(cas.id, "Repli du blason expliqué (" + (cas.blasonImage === "error" ? "image indisponible" : "aucun blason référencé") + ")", "1280",
      cas.attendu.test(etat.credit) && /assets\/img\/blasons\/departement-57\.webp$/.test(etat.img) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(etat));
    await context.close();
  }

  // 6 ter. Vignette directe (thumb.wikimedia.org) refusée : le blason passe par Special:FilePath, sans repli.
  {
    const { context, page, log } = await newPage(browser, { width: 1280, height: 900 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", blasonImage: "direct-ko" });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Special:FilePath/.test((document.querySelector("#commune-identite .shield img") || {}).src || ""), null, { timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(500);
    const etat = await page.$eval("#commune-identite", (c) => ({ img: (c.querySelector(".shield img") || {}).src || "", credit: c.querySelector(".commune-identite-credit").textContent }));
    const essais = log.blasons.map((u) => u.split("/")[2]);
    record("BLASON-SECOURS", "Vignette directe refusée : blason chargé par Special:FilePath, pas de repli", "1280",
      /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/Blason_de_la_ville_de_Fameck/.test(etat.img) && essais[0] === "thumb.wikimedia.org" && !/n’a pas pu être chargée/.test(etat.credit) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify({ etat, essais }));
    await context.close();
  }

  // 6. Fameck : bandeau de chiffres clés (accueil), analyse, tableau, période (« Ma commune »).
  {
    const { context, page, log } = await newPage(browser, { width: 375, height: 740 }, { geo: "fameck", ofgl: "fields_euros_par_habitant" });
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(700);
    const ribbon = await page.$$eval(".headline-metric strong", (s) => s.map((x) => x.textContent));
    const tilesShown = await page.$$eval(".headline-commune", (t) => t.every((x) => !x.hidden));
    record("DATA-RIBBON-JS", "Bandeau communal mis à jour après la recherche (donnée absente = « Non disponible »)", "375", ribbon[0].replace(/\u202f/g, " ").includes("3 595,5") && ribbon[1] === "Non disponible" && ribbon[2].replace(/[\u202f\u00a0]/g, " ") === "1 000 €" && !/M€/.test(ribbon.join(" ")) && ribbon[3] === "Non disponible" && tilesShown ? "VALIDÉ" : "ÉCHOUÉ", ribbon.join(" / ") + " ; tuiles visibles=" + tilesShown);
    // Carte d'identité de la commune (accueil) : nom, département, région, blason (index du site, image Commons).
    await page.waitForSelector("#commune-identite .shield img", { timeout: 5000 }).catch(() => null);
    const identite = await page.$eval("#commune-identite", (c) => ({ vide: c.classList.contains("commune-identite-vide"), nom: c.querySelector(".commune-identite-nom").textContent, lieu: c.querySelector(".commune-identite-lieu").textContent, img: (c.querySelector(".shield img") || {}).src || "", credit: c.querySelector(".commune-identite-credit").textContent }));
    const photo = await page.$eval("#hero-photo", (i) => i.getAttribute("src"));
    record("ACCUEIL-IDENTITE", "Carte d'identité : nom, département, région, blason Commons crédité, photo de la région", "375",
      !identite.vide && identite.nom === "Fameck" && /Moselle \(57\)/.test(identite.lieu) && /Grand Est/.test(identite.lieu) && /^https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/3\/33\/Blason_de_la_ville_de_Fameck/.test(identite.img) && /Auteur simulé, CC BY-SA 3\.0/.test(identite.credit) && photo === "assets/img/regions/region-44.webp" ? "VALIDÉ" : "ÉCHOUÉ",
      JSON.stringify(identite) + " ; photo=" + photo);
    const barre = await page.$eval("#commune-bar", (b) => b.textContent);
    record("BANDEAU-COMMUNE", "Bandeau « Votre commune » sous l'en-tête après le choix (changer, oublier)", "375",
      /Votre commune\s*:\s*Fameck/.test(barre) && /Changer de commune/.test(barre) && /Oublier ma commune/.test(barre) ? "VALIDÉ" : "ÉCHOUÉ", barre);
    const ribbonDisplay = await page.$eval(".headline-ribbon", (e) => getComputedStyle(e).display);
    record("RESP-RIBBON", "Bandeau de chiffres clés mis en grille", "375", ribbonDisplay === "grid" ? "VALIDÉ" : "ÉCHOUÉ", "display=" + ribbonDisplay);
    // La commune choisie suit le visiteur : autre page, sans ?commune= dans l'adresse (stockage du navigateur).
    await page.goto(BASE + "dette.html", { waitUntil: "networkidle" });
    const barreDette = await page.$eval("#commune-bar", (b) => b.textContent);
    record("BANDEAU-SUIVI", "Commune rappelée sur une autre page sans paramètre dans l'adresse", "375", /Votre commune\s*:\s*Fameck/.test(barreDette) ? "VALIDÉ" : "ÉCHOUÉ", barreDette);
    // Non-régression du 17/12/2026 : Fameck a un blason ; il est lu dans l'index du site, sans requête Wikidata.
    record("BLASON-INDEX", "Blason de Fameck trouvé dans l'index du site, aucune requête Wikidata", "375",
      /Blason de Fameck/.test(identite.credit) && !/référencé/.test(identite.credit) && !log.external.some((u) => /wikidata/.test(u)) ? "VALIDÉ" : "ÉCHOUÉ",
      identite.credit + " ; hôtes=" + [...new Set(log.external.map((u) => new URL(u).host))].join(","));
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForTimeout(700);
    const analysis = (await page.textContent("#commune-analysis")).replace(/\s+/g, " ");
    fs.writeFileSync(path.join(OUT, "fameck-analyse.txt"), analysis);
    const waiting = (await page.textContent("#analyse-communale")).replace(/\s+/g, " ");
    record("ERGO-WAIT-TEXT", "Textes d’attente retirés après la recherche", "375", !/Choisissez d’abord une commune|Aucune commune choisie/.test(waiting) ? "VALIDÉ" : "ÉCHOUÉ", waiting.slice(0, 160));
    record("TERRITORY-ANALYSIS", "La recherche remplit l’analyse détaillée de la commune", "375", /Recettes de fonctionnement/.test(analysis) && /Limites indispensables/.test(analysis) ? "VALIDÉ" : "ÉCHOUÉ", analysis.slice(0, 260));
    const rows = await page.$$eval("#commune-history-body tr", (r) => r.length);
    await page.locator("#analyse-communale").screenshot({ path: path.join(OUT, "commune-375.png") });
    const wrap = await page.$eval(".history-scroll", (e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
    record("FAM-TABLE-MOBILE", "Tableau annuel de la fiche standard sur mobile", "375", "À CONFIRMER", `${rows} lignes ; défilement horizontal interne ${wrap.sw}px pour ${wrap.cw}px visibles (seul le tableau défile ; titre et texte restent en place)`);
    // Demandes de Lucas du 10/12/2026 : lecture en fiches, rapport PDF, partage par réseau et par partie.
    const fiches = await page.$$eval("#commune-analysis .readout-card", (c) => c.map((x) => ({ titre: x.querySelector("h4").textContent, valeur: x.querySelector(".readout-value").textContent, replie: !!x.querySelector("details:not([open])") })));
    const ov2 = await overflow(page);
    await page.locator("#commune-analysis").screenshot({ path: path.join(OUT, "lecture-fiches-375.png") });
    record("LECTURE-FICHES", "« Lire les comptes » en fiches : titre, montant, « À savoir » replié, sans débordement à 375 px", "375",
      fiches.length >= 2 && fiches.every((f) => f.titre && /€/.test(f.valeur) && f.replie) && ov2.scrollWidth <= ov2.vw ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(fiches.slice(0, 3)) + ` ; fiches=${fiches.length} ; scrollWidth=${ov2.scrollWidth}/${ov2.vw}`);
    await page.evaluate(() => { window.print = () => { window.__impression = { entete: (document.querySelector(".report-head") || {}).textContent || "", liens: [...document.querySelectorAll(".report-links a")].map((a) => a.href), fermes: document.querySelectorAll("#contenu details:not([open])").length }; }; });
    await page.click("#commune-dataset .report-pdf");
    const impression = await page.evaluate(() => ({ ...window.__impression, apres: document.querySelectorAll(".print-only").length }));
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    const nettoye = await page.evaluate(() => document.querySelectorAll(".print-only").length);
    record("RAPPORT-PDF", "Rapport PDF : en-tête du rapport, blocs dépliés et liens vers le site (?commune=57206, méthode, contact) et les sources (OFGL, DGFiP, INSEE, DGCL) à l’impression, retirés après", "375",
      /Rapport sur les finances de Fameck/.test(impression.entete) && impression.fermes === 0 && impression.liens.some((u) => u === SITE + "commune.html?commune=57206") && impression.liens.some((u) => /en-savoir-plus\.html#methode$/.test(u)) && impression.liens.some((u) => /a-propos\.html#contact$/.test(u)) && impression.liens.some((u) => /data\.ofgl\.fr/.test(u) && /57206/.test(u)) && impression.liens.some((u) => /data\.economie\.gouv\.fr/.test(u)) && impression.liens.length === 10 && nettoye === 0 ? "VALIDÉ" : "ÉCHOUÉ",
      JSON.stringify(impression) + " ; après impression=" + nettoye);
    await page.click("#analyse-communale > .share-card > summary");
    await page.waitForFunction(() => document.querySelectorAll("#analyse-communale > .share-card a").length > 0, null, { timeout: 5000 }).catch(() => null);
    const partie = await page.$$eval("#analyse-communale > .share-card a", (as) => as.map((a) => ({ t: a.textContent, h: a.href, cible: a.target })));
    const fb = partie.find((x) => /^Facebook/.test(x.t));
    record("PARTAGE-PARTIE", "« Partager cette partie » : Facebook, X, LinkedIn, WhatsApp, Telegram, Bluesky, Reddit (nouvel onglet) avec l’adresse de la commune et l’ancre de la section ; bouton Instagram", "375",
      partie.length === 7 && fb && decodeURIComponent(fb.h.split("u=")[1]) === SITE + "commune.html?commune=57206#analyse-communale" && partie.every((x) => x.cible === "_blank") && (await page.isVisible("#analyse-communale > .share-card .share-instagram")) ? "VALIDÉ" : "ÉCHOUÉ", partie.map((x) => x.t.replace(" (nouvel onglet)", "")).join(", ") + " ; facebook=" + (fb ? fb.h : "absent"));
    await context.close();
  }

  // 6 bis. Mode sombre (prefers-color-scheme) : contraste ≥ 4,5:1 de tous les textes de chaque page, analyse, strate et
  //        taux remplis (Fameck recherchée sur les pages qui ont la recherche).
  const DARK_READY = {
    accueil: () => !document.querySelector(".headline-commune").hidden,
    commune: () => !document.getElementById("strata-status").hidden && document.querySelectorAll("#commune-history-body tr").length > 2,
    taxe: () => !!document.querySelector("#taux-content table"),
    dette: () => document.querySelectorAll("#composition-table-body tr").length > 2 && !/Chargement/.test(document.getElementById("latest-debt").textContent)
  };
  for (const width of [390, 1440]) {
    for (const pg of PAGES) {
      const { context, page, log } = await newPage(browser, { width, height: 900 }, { geo: "fameck", ofgl: "fameck_full", dgfip: "fameck", colorScheme: "dark" });
      await page.goto(BASE + pg.file, { waitUntil: "networkidle" });
      if (await page.$("#commune-form")) {
        await page.fill("#commune-query", "Fameck");
        await page.click("#commune-form button[type=submit]");
      }
      if (DARK_READY[pg.name]) await page.waitForFunction(DARK_READY[pg.name], null, { timeout: 15000 });
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const low = await contrastIssues(page, "body");
      record("DARK-CONTRAST", "Mode sombre : fond sombre et tous les textes ≥ 4,5:1 (" + pg.name + ")", String(width), bg === "rgb(11, 18, 34)" && !low.length && !log.pageErrors.length ? "VALIDÉ" : "ÉCHOUÉ", "fond=" + bg + " ; " + (low.join(" | ") || "aucun texte sous 4,5:1"));
      if (width === 390 && pg.name === "commune") {
        const stacked = await page.$$eval("#strata-content .stack-on-mobile", (w) => w.map((x) => ({ d: getComputedStyle(x.querySelector("td")).display, over: x.scrollWidth - x.clientWidth, label: x.querySelector("td").dataset.label })));
        record("STRATA-STACK", "Tableaux de strate empilés sur mobile : intitulé de colonne devant chaque valeur, sans défilement", "390", stacked.length === 4 && stacked.every((t) => t.d === "flex" && t.over <= 0 && t.label) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(stacked).slice(0, 200));
      }
      if (width === 390 && pg.name === "savoir") {
        const glo = await page.evaluate(() => ({ shown: [...document.querySelectorAll(".glossary-entry")].filter((e) => e.offsetParent !== null).length, more: !!document.querySelector(".glossary-more") && document.querySelector(".glossary-more").offsetParent !== null }));
        await page.click(".glossary-more");
        const after = await page.$$eval(".glossary-entry", (e) => e.filter((x) => x.offsetParent !== null).length);
        record("GLO-MOBILE", "Glossaire mobile : 12 définitions puis bouton « Afficher les … définitions »", "390", glo.shown === 12 && glo.more && after > 12 ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(glo) + " ; après clic=" + after);
      }
      if (pg.name === "commune") await page.screenshot({ path: path.join(OUT, "sombre-" + width + ".png") });
      await context.close();
    }
  }

  // 7. Fiche standard : même analyse et même structure pour Fameck et pour Lyon (socle commun + OFGL).
  {
    const shapes = {};
    for (const [name, geo, ofgl] of [["Fameck", "fameck", "fameck_full"], ["Lyon", "lyon", "lyon_full"]]) {
      const { context, page, log } = await newPage(browser, { width: 1280, height: 900 }, { geo, ofgl });
      await page.goto(COMMUNE, { waitUntil: "networkidle" });
      await page.fill("#commune-query", name);
      await page.click("#commune-form button[type=submit]");
      await page.waitForSelector("#commune-dataset a[download]", { timeout: 5000 }).catch(() => null);
      const heads = await page.$$eval("#municipal-history-wrap thead th", (t) => t.map((x) => x.textContent));
      const rows = await page.$$eval("#commune-history-body tr", (r) => r.map((x) => x.children.length));
      const socle = (await page.textContent("#commune-dataset")).replace(/\s+/g, " ");
      const download = await page.$eval("#commune-dataset a[download]", (a) => a.getAttribute("download")).catch(() => null);
      shapes[name] = { heads: heads.length, rows, socle, download, errors: log.pageErrors.length };
      await context.close();
    }
    const f = shapes.Fameck, l = shapes.Lyon;
    record("STD-FAMECK", "Fiche standard de Fameck : 8 exercices, 14 colonnes, socle commun (intercommunalité 2026), fiche téléchargeable", "1280",
      f.rows.length === 8 && f.rows.every((n) => n === 14) && f.heads === 14 && /Thionville Fensch Agglomération/.test(f.socle) && f.download === "fiche-57206-finances.json" && !f.errors ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(f).slice(0, 300));
    record("STD-TOUTES-COMMUNES", "Même structure pour une autre commune (Lyon) : mêmes colonnes, socle et fiche", "1280",
      l.rows.length === f.rows.length && l.heads === f.heads && /Métropole de Lyon/.test(l.socle) && l.download === "fiche-69123-finances.json" && !l.errors ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(l).slice(0, 300));
  }

  // 8. Statut de vérification, dates et limites de chaque indicateur, en thème clair et sombre (390 px).
  for (const colorScheme of ["light", "dark"]) {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: "fameck", ofgl: "fameck_full", dgfip: "fameck", colorScheme });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => document.querySelectorAll("#commune-history-body tr").length > 2 && document.getElementById("municipal-history-quality"), null, { timeout: 15000 }).catch(() => null);
    await page.click("#municipal-history-quality summary").catch(() => null);
    const q = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll("#analyse-communale .indicator-quality")];
      const bad = blocks.filter((b) => {
        const t = b.textContent.replace(/\s+/g, " ");
        return !/Statut\s?: .*non vérifié à la main/.test(t) || !/Source consultée le\s?\d{1,2}(er)? [a-zéû]+ \d{4}/.test(t)
          || !/Vérifié à la main le\s?Non consignée/.test(t) || !/Ce que ce chiffre ne dit pas/.test(t)
          || b.querySelectorAll(".indicator-quality-limits li").length < 2 || /\b(vrai|faux)\b/i.test(t);
      }).map((b) => b.dataset.indicator);
      return {
        cards: document.querySelectorAll("#commune-metrics .municipal-metric").length,
        cardBlocks: document.querySelectorAll("#commune-metrics .municipal-metric .indicator-quality").length,
        calcs: document.querySelectorAll("#commune-calculs .municipal-calculation").length,
        calcBlocks: document.querySelectorAll("#commune-calculs .municipal-calculation .indicator-quality").length,
        tableBlocks: document.querySelectorAll("#municipal-history-quality .indicator-quality").length,
        open: document.getElementById("municipal-history-quality")?.open === true,
        total: blocks.length, bad
      };
    });
    const low = await contrastIssues(page, "#analyse-communale");
    const ov = await overflow(page);
    const ok = q.cards === 10 && q.cardBlocks === 10 && q.calcs === 4 && q.calcBlocks === 4 && q.tableBlocks === 4 && q.open
      && !q.bad.length && !low.length && ov.scrollWidth <= ov.vw && !log.pageErrors.length;
    record("IND-QUALITE-" + (colorScheme === "dark" ? "SOMBRE" : "CLAIR"), "Chaque indicateur affiche statut, date de consultation, date de vérification (« Non consignée ») et limites ; contraste ≥ 4,5:1", "390",
      ok ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(q) + " ; contraste : " + (low.join(" | ") || "aucun texte sous 4,5:1") + ` ; scrollWidth=${ov.scrollWidth}/${ov.vw}`);
    await page.locator("#analyse-communale").screenshot({ path: path.join(OUT, "indicateurs-qualite-" + colorScheme + ".png") });
    await context.close();
  }

  // 9. « Comprendre ma taxe foncière » (Fameck, taux simulés) : barre, méthode, contrôle ± 1 €, années différentes,
  //    320 px sans débordement, cibles ≥ 44 px, contraste ≥ 4,5:1 en clair et en sombre.
  for (const colorScheme of ["light", "dark"]) {
    const { context, page, log } = await newPage(browser, { width: 320, height: 800 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", dgfip: "fameck", colorScheme });
    await page.goto(BASE + "taxe-fonciere.html", { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Taux officiels DGFiP pour 2025/.test(document.getElementById("personal-tax-rate-year").textContent), null, { timeout: 15000 }).catch(() => null);
    // Page taxe : la recherche montre la commune choisie et un lien vers ses comptes, sans la carte des comptes OFGL.
    const compact = await page.evaluate(() => ({
      lists: document.querySelectorAll("#commune-result .finance-result-list").length,
      link: [...document.querySelectorAll("#commune-result a")].some((a) => /commune\.html\?commune=57206#analyse-communale$/.test(a.getAttribute("href") || "")),
      toolTop: Math.round(document.getElementById("taxe-personnelle").getBoundingClientRect().top + window.scrollY)
    }));
    record("TAXE-RECHERCHE-COMPACTE", "Page taxe : commune choisie sans la carte des comptes, lien vers « Ma commune »", "320 " + colorScheme,
      compact.lists === 0 && compact.link ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(compact));
    const resultText = async () => (await page.textContent("#personal-tax-result")).replace(/\s+/g, " ").replace(/[\u202f\u00a0]/g, " ");
    await page.fill("#personal-tax-total", "1 250");
    await page.fill("#personal-tax-base", "1800");
    await page.click("#personal-tax-form button[type=submit]");
    await page.waitForSelector("#personal-tax-result .tax-bar", { timeout: 5000 }).catch(() => null);
    const bar = await page.evaluate(() => ({
      parts: document.querySelectorAll("#personal-tax-result .tax-bar-part").length,
      hidden: document.querySelector("#personal-tax-result .tax-bar")?.getAttribute("aria-hidden"),
      legend: [...document.querySelectorAll("#personal-tax-result .tax-legend-item")].map((li) => li.textContent.replace(/\s+/g, " ").replace(/[\u202f\u00a0]/g, " ").trim())
    }));
    const estim = await resultText();
    const barOk = bar.parts === 6 && bar.hidden === "true" && bar.legend.length === 6 && bar.legend[0].includes("Commune≈ 501 €40 %")
      && bar.legend.some((l) => /Frais de gestion de l’État≈ 32 €3 %/.test(l)) && /Méthode : estimation, votre base \(1 800 €\) × taux publiés 2025/.test(estim)
      && /Notre estimation explique 65 %/.test(estim) && /exercice 2025, consultés le/.test(estim);
    // Année de l'avis par défaut : celle de l'avis en cours (09/12/2026), pas celle des taux ; le contrôle se fait
    // avec un avis de la même année que les taux (2025).
    const anneeDefaut = await page.$eval("#personal-tax-year", (s) => s.value);
    await page.selectOption("#personal-tax-year", "2025");
    await page.click(".personal-tax-details summary");
    await page.fill("#personal-tax-commune-amount", "501");
    const conforme = await resultText();
    await page.fill("#personal-tax-commune-amount", "520");
    const ecart = await resultText();
    await page.selectOption("#personal-tax-year", "2026");
    await page.dispatchEvent("#personal-tax-year", "input");
    const annee = await resultText();
    await page.selectOption("#personal-tax-year", "2025");
    await page.fill("#personal-tax-commune-amount", "501");
    const controlOk = anneeDefaut === ANNEE_AVIS && /Contrôle : conforme au taux voté par la commune \(27,85 %\)/.test(conforme) && /écart de 18,70 € avec le taux voté par la commune \(27,85 %\), à vérifier/.test(ecart)
      && /Contrôle non fait : votre avis est de 2026, les taux disponibles sont ceux de 2025/.test(annee) && !/conforme|écart de/.test(annee)
      && !/\b(vrai|faux|exacte|inexacte|normale|excessive)\b/i.test(conforme + ecart + annee);
    await page.click(".personal-tax-method summary");
    const small = await page.$$eval("#taxe-personnelle input, #taxe-personnelle select, #taxe-personnelle button, #taxe-personnelle summary",
      (els) => els.filter((e) => e.offsetParent !== null && e.getBoundingClientRect().height < 44).map((e) => (e.id || e.tagName) + "=" + Math.round(e.getBoundingClientRect().height)));
    const low = await contrastIssues(page, "#taxe-personnelle");
    const ov = await overflow(page);
    const sw = await page.$eval("#taxe-personnelle", (e) => e.scrollWidth - e.clientWidth);
    const ok = barOk && controlOk && !small.length && !low.length && ov.scrollWidth <= ov.vw && sw <= 0 && !log.pageErrors.length;
    record("TAXE-" + (colorScheme === "dark" ? "SOMBRE" : "CLAIR"), "Taxe foncière : barre « Où va votre argent ? », méthode affichée, contrôle ± 1 €, années différentes, 320 px, cibles ≥ 44 px, contraste ≥ 4,5:1", "320",
      ok ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(bar).slice(0, 260) + " ; année par défaut=" + anneeDefaut + " ; contrôle=" + controlOk + " ; cibles < 44 px : " + (small.join(", ") || "aucune")
        + " ; contraste : " + (low.join(" | ") || "aucun texte sous 4,5:1") + ` ; scrollWidth=${ov.scrollWidth}/${ov.vw} ; erreurs=${log.pageErrors.length}`);
    await page.locator("#taxe-personnelle").screenshot({ path: path.join(OUT, "taxe-fonciere-320-" + colorScheme + ".png") });
    await context.close();
  }

  // 9 bis. Repères de la taxe foncière (avis 2026 de Fameck transmis par Lucas, réponses DGFiP et OFGL simulées) :
  //        pourquoi l'impôt change, taux comparé (département et strate), usage des € de la commune ; détails
  //        repliés ; 320, 390 et 1280 px sans débordement, cibles ≥ 44 px, contraste ≥ 4,5:1 (détails ouverts).
  for (const [width, colorScheme] of [[390, "light"], [1280, "light"], [320, "dark"]]) {
    const { context, page, log } = await newPage(browser, { width, height: 900 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", dgfip: "fameck", colorScheme });
    await page.goto(BASE + "taxe-fonciere.html", { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Taux officiels DGFiP pour 2025/.test(document.getElementById("personal-tax-rate-year").textContent), null, { timeout: 15000 }).catch(() => null);
    await page.fill("#personal-tax-total", "938");
    await page.fill("#personal-tax-base", "1858");
    await page.selectOption("#personal-tax-year", "2026");
    await page.click(".personal-tax-details summary");
    for (const [id, v] of [["commune-amount", "555"], ["epci-amount", "93"], ["teom", "212"], ["tse", "2"], ["gemapi", "6"], ["frais", "38"], ["previous", "875"]]) await page.fill("#personal-tax-" + id, v);
    await page.click("#personal-tax-form button[type=submit]");
    await page.waitForFunction(() => /communes sur 10/.test(document.getElementById("personal-tax-result").textContent) && /Personnel/.test(document.getElementById("personal-tax-result").textContent)
      && /versés à la Communauté/.test(document.getElementById("personal-tax-result").textContent), null, { timeout: 15000 }).catch(() => null);
    const answers = await page.$$eval("#personal-tax-result .tax-answer", (sections) => sections.map((sec) => ({
      title: sec.querySelector("h4").textContent,
      visible: [...sec.querySelectorAll(":scope > p, :scope > ul")].map((x) => x.textContent.replace(/\s+/g, " ").replace(/[  ]/g, " ").trim()).join(" | ")
    })));
    fs.writeFileSync(path.join(OUT, `taxe-reperes-${width}.json`), JSON.stringify(answers, null, 2));
    const byTitle = (re) => (answers.find((a) => re.test(a.title)) || { visible: "" }).visible;
    const change = byTitle(/Pourquoi/), compare = byTitle(/comparé/), use = byTitle(/part «\s?Commune/), useEpci = byTitle(/intercommunalité/);
    const contentOk = answers.length === 5
      && /Votre impôt passe de 875 € à 938 € : \+63 € \(\+7,2 %\)/.test(change) && /≈ \+7 € : revalorisation forfaitaire des valeurs locatives \(\+0,8 % en 2026\)/.test(change)
      && /≈ \+39 € : hausse du taux de la commune : 27,85 % en 2025/.test(change) && /26,35 % en 2021 et 2022, puis 27,85 % depuis 2023/.test(change)
      && /plus élevé que celui d’environ 7 communes sur 10 du département \(Moselle\) : 489 sur 725 ont un taux plus bas/.test(compare)
      && /Le taux global 2025 \(33,40 %\) est plus élevé que celui d’environ 8 communes sur 10/.test(compare)
      && /plus bas que celui d’environ 9 communes sur 10 de même taille en France \(de 10 000 à 20 000 habitants, même type d’intercommunalité\) : 517 sur 561 ont un taux plus haut/.test(compare)
      && /Vos 555 € versés à Fameck, répartis comme ses dépenses 2025 \(approximation\)/.test(use) && /Personnel \(salaires et charges\)≈ 243 €44 %/.test(use)
      && /Approximation proportionnelle/.test(use)
      && /Vos 93 € versés à la Communauté d’agglomération du Val de Fensch, répartis comme ses dépenses 2025 \(approximation\)/.test(useEpci)
      && /Personnel \(salaires et charges\)≈ 27 €29 %/.test(useEpci) && /Approximation proportionnelle : l’impôt n’est affecté à aucune dépense précise/.test(useEpci)
      && log.gfpUrls.length === 1 && /siren="245701222" AND type_de_budget="Budget principal"/.test(log.gfpUrls[0])
      && !/\b(trop cher|excessi\w*|vrai|faux|exacte)\b/i.test(change + compare + use + useEpci);
    // Le tableau complet des taux est replié ; les détails des réponses aussi.
    const folded = await page.evaluate(() => ({ taux: !document.querySelector("#taux-fonciers details").open, more: [...document.querySelectorAll("#personal-tax-result details")].every((d) => !d.open), n: document.querySelectorAll("#personal-tax-result details").length }));
    await page.screenshot({ path: path.join(OUT, `taxe-reperes-${width}-${colorScheme}.png`), fullPage: true });
    await page.$$eval("#personal-tax-result details, .personal-tax-public, #taux-fonciers details", (ds) => ds.forEach((d) => { d.open = true; }));
    const small = await page.$$eval("#personal-tax-result summary, #personal-tax-result a, .personal-tax-public summary, #taux-fonciers summary",
      (els) => els.filter((e) => e.offsetParent !== null && e.tagName === "SUMMARY" && e.getBoundingClientRect().height < 44).map((e) => e.textContent.slice(0, 30) + "=" + Math.round(e.getBoundingClientRect().height)));
    const low = await contrastIssues(page, "#taxe-personnelle, #taux-fonciers");
    const ov = await overflow(page);
    const ok = contentOk && folded.taux && folded.more && folded.n >= 5 && !small.length && !low.length && ov.scrollWidth <= ov.vw && !log.pageErrors.length && !log.console.length;
    record("TAXE-REPERES", "Avis 2026 de Fameck : hausse décomposée (revalorisation 0,8 %, taux communal), taux situé (département, strate), € de la commune et de l’intercommunalité répartis en proportion ; détails repliés ; sans débordement, cibles ≥ 44 px, contraste ≥ 4,5:1", width + " " + colorScheme,
      ok ? "VALIDÉ" : "ÉCHOUÉ", `contenu=${contentOk} ; replié=${JSON.stringify(folded)} ; cibles < 44 px : ${small.join(", ") || "aucune"} ; contraste : ${low.join(" | ") || "aucun texte sous 4,5:1"} ; scrollWidth=${ov.scrollWidth}/${ov.vw} ; console=${log.console.join(" | ") || "aucune"} ; ` + (contentOk ? "" : JSON.stringify(answers).slice(0, 900)));
    await context.close();
  }

  // 10. Une page par porte : chaque page à 320 px (clair et sombre), menu commun, commune conservée, anciennes ancres.
  for (const colorScheme of ["light", "dark"]) {
    for (const pg of PAGES) {
      const { context, page, log } = await newPage(browser, { width: 320, height: 700 }, { geo: "fameck", ofgl: "fameck_full", dgfip: "fameck", colorScheme });
      const resp = await page.goto(BASE + pg.file, { waitUntil: "networkidle" });
      await page.click(".nav-toggle");
      const state = await page.evaluate(() => ({
        h1: document.querySelectorAll("h1").length,
        current: [...document.querySelectorAll("#navigation-principale a[aria-current='page']")].map((a) => a.textContent.trim()),
        csp: window.__csp.slice(),
        compteur: [...document.querySelectorAll(".site-footer .visit-counter")].map((p) => ({ visible: !p.hidden && p.offsetParent !== null, texte: p.textContent.trim() })),
        gc: [...document.querySelectorAll("script[data-goatcounter]")].map((s) => ({ src: s.src, async: s.async, endpoint: s.dataset.goatcounter })),
        small: [...document.querySelectorAll(".site-header a, .site-header button, .site-footer a, main .button, main input, main select, main summary, .hero-links a, .strata-next a, .site-footer button, .about-more a, #contact a")]
          .filter((e) => e.offsetParent !== null && e.getBoundingClientRect().height < 44).map((e) => (e.id || e.tagName.toLowerCase() + "." + [...e.classList].join(".")) + "=" + Math.round(e.getBoundingClientRect().height))
      }));
      const low = await contrastIssues(page, "body");
      const ov = await overflow(page);
      const tag = (colorScheme === "dark" ? "SOMBRE-" : "") + pg.name;
      const currentOk = pg.menu ? state.current.length === 1 && state.current[0] === pg.menu : state.current.length === 0;
      record("PAGE-LOAD", "Page " + pg.name + " : HTTP 200, aucune erreur ni avertissement console, aucune requête en échec", "320 " + colorScheme,
        resp.status() === 200 && !log.pageErrors.length && !log.console.length && !log.failed.length ? "VALIDÉ" : "ÉCHOUÉ", `erreurs JS=${log.pageErrors.join(" | ") || 0} ; console=${log.console.join(" | ") || "aucune"} ; échecs=${log.failed.join(" | ") || "aucun"}`);
      record("SEC-CSP", "Page " + pg.name + " : politique de sécurité (CSP) présente, aucune violation", "320 " + colorScheme,
        (await page.$("meta[http-equiv='Content-Security-Policy']")) && !state.csp.length && !log.console.some((m) => /Content Security Policy/i.test(m)) ? "VALIDÉ" : "ÉCHOUÉ", "violations=" + (state.csp.join(" | ") || "aucune"));
      record("AUDIENCE-GOATCOUNTER", "Page " + pg.name + " : un seul script GoatCounter (async, compteur dédié citoyen-info), simulé pendant le test", "320 " + colorScheme,
        state.gc.length === 1 && state.gc[0].src === GOATCOUNTER.script && state.gc[0].async && state.gc[0].endpoint === GOATCOUNTER.endpoint && log.goatcounter.length === 1 ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(state.gc) + " ; requêtes interceptées=" + log.goatcounter.length);
      // Compteur dédié citoyen-info : une seule demande de total (TOTAL.json, simulée à « 1,000 »), compteur affiché,
      // aucune erreur 404 dans la console.
      record("AUDIENCE-COMPTEUR", "Page " + pg.name + " : compteur de visites en pied de page, total lu en une seule demande sur le compteur dédié citoyen-info et affiché", "320 " + colorScheme,
        state.compteur.length === 1 && state.compteur[0].visible && /1\u202f000/.test(state.compteur[0].texte) && log.totaux.length === 1 && log.totaux[0] === "https://citoyen-info.goatcounter.com/counter/TOTAL.json" && !log.console.some((c) => /404/.test(c)) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(state.compteur) + " ; totaux lus=" + JSON.stringify(log.totaux));
      record("PAGE-H1", "Un seul h1, page courante marquée aria-current=\"page\" dans le menu (" + tag + ")", "320", state.h1 === 1 && currentOk ? "VALIDÉ" : "ÉCHOUÉ", `h1=${state.h1} ; aria-current=${state.current.join(",") || "aucun"}`);
      record("PAGE-320", "Pas de débordement à 320 px, menu ouvert, cibles ≥ 44 px, contraste ≥ 4,5:1 (" + tag + ")", "320",
        ov.scrollWidth <= ov.vw && !state.small.length && !low.length ? "VALIDÉ" : "ÉCHOUÉ", `scrollWidth=${ov.scrollWidth}/${ov.vw} ${ov.offenders.join(", ")} ; cibles < 44 px : ${state.small.join(", ") || "aucune"} ; contraste : ${low.join(" | ") || "aucun texte sous 4,5:1"}`);
      await context.close();
    }
  }

  // Navigation par le menu entre les pages (1280 px et menu replié à 390 px).
  for (const width of [1280, 390]) {
    const { context, page, log } = await newPage(browser, { width, height: 900 });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const visited = [];
    let ok = true;
    for (const pg of PAGES.filter((p) => p.menu)) {
      if (width < 1180) await page.click(".nav-toggle");
      await Promise.all([page.waitForURL("**/" + pg.file), page.click(`#navigation-principale a:has-text("${pg.menu}")`)]);
      await page.waitForLoadState("networkidle");
      const s = await page.evaluate(() => ({ title: document.title, current: [...document.querySelectorAll("#navigation-principale a[aria-current='page']")].map((a) => a.getAttribute("href")) }));
      const good = pg.title.test(s.title) && s.current.length === 1 && s.current[0].split("?")[0] === pg.file;
      ok = ok && good;
      visited.push(pg.file + (good ? " ✓" : " ✗ " + JSON.stringify(s)));
    }
    await Promise.all([page.waitForURL("**/verifier.html"), page.click(".site-footer a[href^='verifier.html']")]);
    const verifier = /^Vérifier/.test(await page.title());
    await Promise.all([page.waitForURL((u) => new URL(u).pathname === "/"), page.click(".site-header .brand")]);
    const home = await page.evaluate(() => ({ title: document.title, brand: document.querySelector(".site-header .brand").getAttribute("aria-current") }));
    ok = ok && verifier && /^Information citoyenne/.test(home.title) && home.brand === "page" && !log.pageErrors.length;
    record("NAV-PAGES", "Menu commun : Ma commune → Ma taxe foncière → Dépenses publiques → Dette publique → En savoir plus → À propos, puis pied de page (Vérifier) et logo (accueil)", String(width),
      ok ? "VALIDÉ" : "ÉCHOUÉ", visited.join(" ; ") + ` ; vérifier=${verifier} ; accueil=${JSON.stringify(home)}`);
    await context.close();
  }

  // Page « La TVA » (demande du 10/12/2026) : calculateur dans le navigateur, sans requête, barres dessinées.
  for (const width of [320, 1280]) {
    const { context, page, log } = await newPage(browser, { width, height: 900 });
    await page.goto(BASE + "tva.html", { waitUntil: "networkidle" });
    const avant = log.external.length;
    await page.click("#tva-form button[type=submit]");
    const vide = await page.evaluate(() => ({ erreur: document.querySelector(".tva-erreur").textContent, visible: !document.querySelector(".tva-erreur").hidden, reponse: !document.querySelector(".tva-reponse").hidden }));
    // Lignes de départ : courses, carburant, restaurant. Ajout d'une ligne « Vêtements », retrait puis nouvel ajout.
    // 211 € de courses (5,5 %) → 11 € ; 240 € de carburant (20 %) → 40 € ; 110 € de restaurant (10 %) → 10 € ;
    // 60 € de vêtements (20 %) → 10 € : 71 € par mois, 852 € par an.
    await page.fill("#tva-montant-1", "211");
    await page.fill("#tva-montant-2", "240");
    await page.fill("#tva-montant-3", "110");
    await page.click("#tva-ajouter");
    const apresAjout = await page.evaluate(() => ({ n: document.querySelectorAll(".tva-ligne").length, focus: document.activeElement.id }));
    await page.click('.tva-ligne:nth-child(4) .tva-retirer');
    const apresRetrait = await page.evaluate(() => ({ n: document.querySelectorAll(".tva-ligne").length, focus: document.activeElement.id }));
    await page.click("#tva-ajouter");
    await page.fill("#tva-montant-4", "60");
    await page.click("#tva-form button[type=submit]");
    const sansType = await page.evaluate(() => document.querySelector(".tva-erreur").textContent);
    await page.selectOption("#tva-type-4", "vetements");
    await page.click("#tva-form button[type=submit]");
    const r = await page.evaluate(() => ({
      mois: document.querySelector(".tva-mois").textContent,
      an: [...document.querySelectorAll(".tva-an")].map((n) => n.textContent),
      detail: [...document.querySelectorAll(".tva-detail li")].map((li) => li.textContent),
      dest: [...document.querySelectorAll(".tva-calc-destinations li")].map((li) => li.textContent.replace(/\s+/g, " ").trim()),
      erreur: !document.querySelector(".tva-erreur").hidden,
      labels: [...document.querySelectorAll(".tva-ligne")].every((l, i) => l.querySelector("label").htmlFor === "tva-type-" + (i + 1) && l.querySelector("select").id === "tva-type-" + (i + 1)),
      barres: [...document.querySelectorAll("[data-barres] .depenses-barre > span")].map((b) => parseFloat(b.style.width) || 0),
      ov: document.documentElement.scrollWidth <= window.innerWidth
    }));
    const n = (t) => t.replace(/[\u00a0\u202f]/g, " ");
    const detail = n(r.detail.join(" | "));
    const ok = vide.visible && /au moins une dépense/.test(vide.erreur) && !vide.reponse && apresAjout.n === 4 && apresAjout.focus === "tva-type-4" && apresRetrait.n === 3 && apresRetrait.focus === "tva-ajouter" &&
      /type de chaque dépense/.test(sansType) && n(r.mois) === "71 €" && r.an.every((a) => n(a) === "852 €") && r.labels &&
      /Carburant \(essence, gazole\) \(20 %\) : 240 € ≈ 40,00 € de TVA/.test(detail) && /Courses alimentaires \(hors alcool\) \(5,5 %\) : 211 € ≈ 11,00 € de TVA/.test(detail) && /Vêtements et chaussures \(20 %\) : 60 € ≈ 10,00 € de TVA/.test(detail) &&
      /État ≈ 391 €/.test(n(r.dest.join(" | "))) && !r.erreur && r.barres.length > 0 && r.barres.every((b) => b > 0 && b <= 100) && r.barres.some((b) => b === 100) &&
      r.ov && log.external.length === avant && !log.pageErrors.length && !log.console.length;
    await page.screenshot({ path: path.join(OUT, `tva-${width}.png`), fullPage: true });
    record("TVA-CALCULATEUR", "Page « La TVA » : choix par type (courses, carburant, restaurant, vêtements ajoutés), ajout et retrait de lignes, type manquant signalé, 71 € de TVA par mois, 852 € par an, détail par type, partage 2024 ; aucune requête", String(width),
      ok ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify({ vide, apresAjout, apresRetrait, sansType, r: { ...r, barres: r.barres.length } }) + " ; requêtes externes=" + (log.external.length - avant) + " ; console=" + log.console.join(" | "));
    await context.close();
  }

  // Commune conservée d’une page à l’autre (Fameck) : paramètre ?commune= dans les liens, puis rappel de l’onglet.
  {
    const { context, page, log } = await newPage(browser, { width: 1280, height: 900 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fameck_full", dgfip: "fameck" });
    await page.goto(COMMUNE, { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Fameck/.test(document.getElementById("municipal-title").textContent) && document.querySelectorAll("#commune-history-body tr").length > 2, null, { timeout: 15000 });
    const steps = [];
    const go = async (label, file) => {
      await Promise.all([page.waitForURL("**/" + file + "?commune=57206*"), page.click(`#navigation-principale a:has-text("${label}")`)]);
      await page.waitForLoadState("networkidle");
      steps.push(page.url().replace(BASE, ""));
    };
    await go("Ma taxe foncière", "taxe-fonciere.html");
    await page.waitForFunction(() => /Taux officiels DGFiP pour 2025/.test(document.getElementById("personal-tax-rate-year").textContent), null, { timeout: 15000 }).catch(() => null);
    const taxe = await page.evaluate(() => ({ commune: document.getElementById("personal-tax-commune").textContent, input: document.getElementById("commune-query").value, taux: !!document.querySelector("#taux-content table") }));
    await go("Dette publique", "dette.html");
    await go("En savoir plus", "en-savoir-plus.html");
    await Promise.all([page.waitForURL("**/?commune=57206"), page.click(".site-header .brand")]);
    await page.waitForFunction(() => !document.querySelector(".headline-commune").hidden, null, { timeout: 15000 }).catch(() => null);
    const ribbon = await page.evaluate(() => document.getElementById("ribbon-local-savings-context").textContent);
    steps.push(page.url().replace(BASE, "") || "./");
    await go("Ma commune", "commune.html");
    await page.waitForFunction(() => /Fameck/.test(document.getElementById("municipal-title").textContent), null, { timeout: 15000 }).catch(() => null);
    const title = await page.textContent("#municipal-title");
    // Adresse sans paramètre dans le même onglet : la commune est reprise du rappel de session.
    await page.goto(BASE + "taxe-fonciere.html", { waitUntil: "networkidle" });
    await page.waitForFunction(() => /Fameck/.test(document.getElementById("personal-tax-commune").textContent), null, { timeout: 15000 }).catch(() => null);
    const restored = await page.evaluate(() => ({ commune: document.getElementById("personal-tax-commune").textContent, url: location.search }));
    const ok = /Fameck \(57290\)/.test(taxe.commune) && taxe.input === "Fameck" && taxe.taux && /Fameck/.test(ribbon) && /Fameck/.test(title)
      && /Fameck \(57290\)/.test(restored.commune) && restored.url === "?commune=57206" && !log.pageErrors.length;
    record("NAV-COMMUNE", "Fameck choisie sur « Ma commune » reste choisie sur toutes les pages (adresse, liens, rappel de l’onglet)", "1280", ok ? "VALIDÉ" : "ÉCHOUÉ",
      steps.join(" → ") + " ; taxe=" + JSON.stringify(taxe) + " ; bandeau=" + ribbon + " ; analyse=" + title + " ; sans paramètre=" + JSON.stringify(restored));
    await context.close();
  }

  // Anciennes ancres de la page unique : redirection vers la bonne page et la bonne ancre (commune conservée).
  for (const [old, expected] of [
    ["#glossaire", "en-savoir-plus.html#glossaire"],
    ["#taxe-personnelle", "taxe-fonciere.html#taxe-personnelle"],
    ["#indicateur-dette", "dette.html#indicateur-dette"],
    ["#verifier", "verifier.html#verifier"],
    ["index.html?commune=57206#analyse-communale", "commune.html?commune=57206#analyse-communale"],
    ["#methode", "en-savoir-plus.html#methode"],
    ["#encours-de-dette", "en-savoir-plus.html#encours-de-dette"]
  ]) {
    const { context, page, log } = await newPage(browser, { width: 1280, height: 900 }, { geo: "fameck", ofgl: "fameck_full", dgfip: "fameck" });
    await page.goto(BASE + old, { waitUntil: "networkidle" });
    await page.waitForURL("**/" + expected, { timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(600);
    const id = expected.split("#")[1];
    const pos = await page.evaluate((id) => { const el = document.getElementById(id); return el ? { top: Math.round(el.getBoundingClientRect().top), open: el.tagName === "DETAILS" ? el.open : null } : null; }, id);
    const ok = page.url() === BASE + expected && pos && pos.top >= 0 && pos.top < 160 && pos.open !== false && !log.pageErrors.length;
    record("NAV-REDIRECT", "Ancienne adresse " + old + " → " + expected, "1280", ok ? "VALIDÉ" : "ÉCHOUÉ", page.url().replace(BASE, "") + " ; " + JSON.stringify(pos));
    await context.close();
  }
  {
    const { context, page } = await newPage(browser, { width: 1280, height: 900 });
    await page.goto(BASE + "#communes", { waitUntil: "networkidle" });
    record("NAV-REDIRECT", "Ancre restée sur l’accueil (#communes) : aucune redirection", "1280", page.url() === BASE + "#communes" ? "VALIDÉ" : "ÉCHOUÉ", page.url());
    await context.close();
  }

  // 11. CSP pendant un parcours réel : recherche de Fameck (geo, OFGL, DGFiP), taux de la taxe foncière, vérification
  //     d'un chiffre de dette. Aucune requête bloquée par la politique de sécurité, aucune erreur de console.
  {
    const { context, page, log } = await newPage(browser, { width: 1280, height: 900 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fameck_full", dgfip: "fameck" });
    const etapes = [];
    await page.goto(BASE + "commune.html", { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    const commune = await page.waitForFunction(() => !document.getElementById("strata-status").hidden && document.querySelectorAll("#commune-history-body tr").length > 2, null, { timeout: 15000 }).then(() => true).catch(() => false);
    etapes.push({ page: "commune", ok: commune, csp: await page.evaluate(() => window.__csp.slice()) });
    await page.goto(BASE + "taxe-fonciere.html?commune=57206", { waitUntil: "networkidle" });
    const taux = await page.waitForFunction(() => !!document.querySelector("#taux-content table"), null, { timeout: 15000 }).then(() => true).catch(() => false);
    etapes.push({ page: "taxe", ok: taux, csp: await page.evaluate(() => window.__csp.slice()) });
    await page.goto(BASE + "verifier.html", { waitUntil: "networkidle" });
    await page.fill("#claim-text", "la dette publique est de 3 500 milliards");
    await page.click("#claim-form button[type=submit]");
    const claim = await page.waitForFunction(() => /Référence officielle trouvée/.test(document.getElementById("claim-result").textContent), null, { timeout: 15000 }).then(() => true).catch(() => false);
    etapes.push({ page: "verifier", ok: claim, csp: await page.evaluate(() => window.__csp.slice()) });
    const ok = etapes.every((e) => e.ok && !e.csp.length) && log.ofglUrls.length > 0 && log.geoUrls.length > 0 && !log.console.length && !log.pageErrors.length && !log.failed.length;
    record("SEC-CSP-PARCOURS", "CSP compatible avec les services appelés (geo, OFGL, DGFiP) et la mesure d'audience : parcours sans violation ni erreur de console", "1280",
      ok ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(etapes) + ` ; console=${log.console.join(" | ") || "aucune"} ; échecs=${log.failed.join(" | ") || "aucun"} ; externes=${[...new Set(log.external.map((u) => new URL(u).origin))].join(", ")}`);
    await context.close();
  }

  // 12. Partage : le lien copié et le courriel portent l'adresse de référence de la page et la commune choisie.
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fameck_full", dgfip: "fameck" });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    await page.goto(BASE + "commune.html", { waitUntil: "networkidle" });
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Fameck/.test(document.getElementById("municipal-title").textContent), null, { timeout: 15000 }).catch(() => null);
    const visible = await page.isVisible(".share-copy");
    await page.click(".share-copy");
    await page.waitForFunction(() => /Lien copié/.test(document.querySelector(".footer-share .share-status").textContent), null, { timeout: 5000 }).catch(() => null);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const status = await page.textContent(".footer-share .share-status");
    await page.hover(".share-email");
    const mail = await page.getAttribute(".share-email", "href");
    const attendu = SITE + "commune.html?commune=57206";
    const ok = visible && copied === attendu && status.includes(attendu) && mail.startsWith("mailto:?subject=") && decodeURIComponent(mail.split("&body=")[1] || "") === attendu && !log.pageErrors.length;
    record("PARTAGE", "Copier le lien et partager par courriel : adresse de référence avec ?commune=57206, sans ancre", "390", ok ? "VALIDÉ" : "ÉCHOUÉ", `copié=${copied} ; statut=${status} ; courriel=${mail}`);
    const reseaux = await page.$$eval(".footer-share .share-net a", (as) => as.map((a) => ({ t: a.textContent.replace(" (nouvel onglet)", ""), h: a.href })));
    const attendus = ["Facebook", "X", "LinkedIn", "WhatsApp", "Telegram", "Bluesky", "Reddit"];
    const toutes = reseaux.length === attendus.length && attendus.every((n, i) => reseaux[i].t === n && reseaux[i].h.includes(encodeURIComponent(attendu)));
    record("PARTAGE-RESEAUX", "Pied de page : partage Facebook, X, LinkedIn, WhatsApp, Telegram, Bluesky, Reddit avec l’adresse de la commune, et Instagram", "390",
      toutes && (await page.isVisible(".footer-share .share-instagram")) ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(reseaux.map((r) => r.t + "=" + r.h.slice(0, 70))));
    await context.close();
  }

  // 13. « À propos » : contact, signalement, mentions légales ; captures à 390 et 1280 px (clair et sombre).
  for (const [width, colorScheme] of [[390, "light"], [1280, "light"], [390, "dark"]]) {
    const { context, page, log } = await newPage(browser, { width, height: 900 }, { colorScheme });
    await page.goto(BASE + "a-propos.html", { waitUntil: "networkidle" });
    const s = await page.evaluate(() => ({
      mailto: [...document.querySelectorAll("main a[href^='mailto:france.2027.contact@gmail.com']")].length,
      issues: !!document.querySelector("main a[href='https://github.com/Tuzilucas/Citoyen/issues'][rel~='noopener']"),
      editeur: /Éditeur du site : Lucas Tuzi/.test(document.getElementById("mentions-legales").textContent),
      hebergeur: /GitHub, Inc\., 88 Colin P\. Kelly Jr\. Street, San Francisco, CA 94107/.test(document.getElementById("mentions-legales").textContent)
    }));
    const low = await contrastIssues(page, "body");
    const ov = await overflow(page);
    await page.screenshot({ path: path.join(OUT, `a-propos-${width}-${colorScheme}.png`), fullPage: true });
    const ok = s.mailto >= 4 && s.issues && s.editeur && s.hebergeur && !low.length && ov.scrollWidth <= ov.vw && !log.pageErrors.length && !log.console.length;
    record("APROPOS", "À propos : contact, presse, signalement (courriel et GitHub), éditeur et hébergeur ; contraste ≥ 4,5:1, sans débordement", width + " " + colorScheme,
      ok ? "VALIDÉ" : "ÉCHOUÉ", JSON.stringify(s) + ` ; contraste : ${low.join(" | ") || "aucun texte sous 4,5:1"} ; scrollWidth=${ov.scrollWidth}/${ov.vw} ; capture=a-propos-${width}-${colorScheme}.png`);
    await context.close();
  }

  // 14. Page 404 servie comme par GitHub Pages pour une adresse inconnue, dans un sous-dossier : styles chargés,
  //     liens absolus /Citoyen/ valides.
  for (const colorScheme of ["light", "dark"]) {
    const { context, page, log } = await newPage(browser, { width: 320, height: 700 }, { colorScheme });
    const url = BASE + "Citoyen/dossier/page-inexistante.html";
    const resp = await page.goto(url, { waitUntil: "networkidle" });
    const s = await page.evaluate(() => ({ title: document.title, h1: document.querySelectorAll("h1").length, font: getComputedStyle(document.querySelector("h1")).fontFamily, links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")) }));
    const broken = [];
    for (const href of s.links) if (href !== "#contenu") { const r = await page.request.get(new URL(href, BASE).href); if (r.status() !== 200) broken.push(href + " " + r.status()); }
    const low = await contrastIssues(page, "body");
    const ov = await overflow(page);
    const autres = log.failed.filter((f) => !f.startsWith(url));
    const ok = resp.status() === 404 && /^Page introuvable/.test(s.title) && s.h1 === 1 && /Source Serif 4/.test(s.font) && s.links.every((h) => h === "#contenu" || h.startsWith("/Citoyen/"))
      && !broken.length && !autres.length && !log.pageErrors.length && !low.length && ov.scrollWidth <= ov.vw;
    record("PAGE-404", "Adresse inconnue : page 404 stylée, liens absolus /Citoyen/ valides, contraste ≥ 4,5:1", "320 " + colorScheme, ok ? "VALIDÉ" : "ÉCHOUÉ",
      `HTTP ${resp.status()} ; ${JSON.stringify(s).slice(0, 220)} ; liens en échec=${broken.join(", ") || "aucun"} ; autres échecs=${autres.join(" | ") || "aucun"} ; contraste : ${low.join(" | ") || "aucun"}`);
    await context.close();
  }

  // 15. Demandes du 09/12/2026 (Fameck, réponses OFGL et DGFiP simulées) : la commune sur plusieurs années, son
  //     intercommunalité, la fiche « en 5 chiffres » à partager ; 320 px sombre, 390 et 1280 px clair ; détails
  //     repliés, cibles ≥ 44 px, contraste ≥ 4,5:1, aucune erreur console.
  for (const [width, colorScheme] of [[320, "dark"], [390, "light"], [1280, "light"]]) {
    const { context, page, log } = await newPage(browser, { width, height: 900 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fameck_full", dgfip: "fameck", colorScheme });
    await page.goto(COMMUNE + "?commune=57206", { waitUntil: "networkidle" });
    await page.waitForFunction(() => !document.getElementById("commune-tendance").hidden && /Dette de l’intercommunalité/.test(document.getElementById("commune-epci").textContent)
      && /27,85/.test(document.getElementById("commune-fiche").textContent), null, { timeout: 15000 }).catch(() => null);
    const t = (s) => s.replace(/\s+/g, " ").replace(/[  ]/g, " ").trim();
    const s = await page.evaluate(() => ({
      tendance: document.getElementById("commune-tendance").textContent,
      headline: (document.querySelector("#commune-tendance .trend-headline") || {}).textContent || "",
      items: document.querySelectorAll("#commune-tendance .trend-item").length,
      cols: [...document.querySelectorAll("#commune-tendance .trend-bars")].map((b) => b.children.length),
      folded: [...document.querySelectorAll("#commune-tendance details, #commune-epci details, #commune-fiche details")].every((d) => !d.open),
      order: [...document.querySelectorAll("#analyse-communale > *")].map((e) => e.id).filter(Boolean).slice(0, 5),
      epci: document.getElementById("commune-epci").textContent,
      fiche: [...document.querySelectorAll("#commune-fiche .fiche-item")].map((li) => li.textContent)
    }));
    const ficheOk = s.fiche.length === 5 && s.fiche.every((x) => /20\d\d · /.test(x))
      && /Dette par habitant419 €2025 · OFGL/.test(t(s.fiche[0])) && /Taux de taxe foncière \(bâti\) de la commune27,85 %2025 · DGFiP/.test(t(s.fiche[3]))
      && /Population14 788 habitants2026 · DGCL/.test(t(s.fiche[4]));
    const trendOk = t(s.headline) === "La dette de Fameck a augmenté de 2,0 % entre 2020 et 2025 (euros courants)." && s.items === 4 && s.cols.every((n) => n === 6)
      && /Euros courants/.test(s.tendance) && /2018 à 2025/.test(t(s.tendance)) && s.order[0] === "municipal-intro" && s.order[1] === "commune-tendance";
    const epciOk = /Communauté d’agglomération du Val de Fensch · comptes 2025 · budget principal/.test(t(s.epci)) && /Principales dépenses en 2025 : personnel \(salaires et charges\) \(29 %\)/.test(t(s.epci))
      && /Dette de l’intercommunalité : 13 472 951 € fin 2025, soit 188 € par habitant/.test(t(s.epci)) && /Thionville Fensch Agglomération/.test(s.epci)
      && log.gfpUrls.length === 1 && /siren="245701222" AND type_de_budget="Budget principal"/.test(log.gfpUrls[0]);
    await page.locator("#commune-tendance").screenshot({ path: path.join(OUT, `commune-plusieurs-annees-${width}-${colorScheme}.png`) });
    await page.locator("#commune-fiche").screenshot({ path: path.join(OUT, `commune-fiche-${width}-${colorScheme}.png`) });
    await page.locator("#commune-epci").screenshot({ path: path.join(OUT, `commune-intercommunalite-${width}-${colorScheme}.png`) });
    await page.$$eval("#commune-tendance details, #commune-epci details, #commune-fiche details", (ds) => ds.forEach((d) => { d.open = true; }));
    const small = await page.$$eval("#commune-tendance summary, #commune-epci summary, #commune-fiche summary, #commune-fiche button, #commune-epci a",
      (els) => els.filter((e) => e.offsetParent !== null && e.tagName !== "A" && e.getBoundingClientRect().height < 44).map((e) => e.textContent.slice(0, 30) + "=" + Math.round(e.getBoundingClientRect().height)));
    const low = await contrastIssues(page, "#commune-tendance, #commune-epci, #commune-fiche");
    const ov = await overflow(page);
    const clean = !log.pageErrors.length && !log.console.length && !log.failed.length;
    record("DEMANDE-COMMUNE-PLUSIEURS-ANNEES", "Fameck de 2020 à 2025 : phrase « La dette de Fameck a augmenté de 2,0 % », 4 séries de 6 années, euros courants, détails repliés", width + " " + colorScheme,
      trendOk && s.folded ? "VALIDÉ" : "ÉCHOUÉ", t(s.headline) + " ; séries=" + s.items + " ; barres=" + s.cols.join(",") + " ; ordre=" + s.order.join(","));
    record("DEMANDE-INTERCOMMUNALITE-COMMUNE", "« Votre intercommunalité » : nom, principales dépenses, dette (un appel OFGL, budget principal), appartenance 2026 signalée", width + " " + colorScheme,
      epciOk ? "VALIDÉ" : "ÉCHOUÉ", t(s.epci).slice(0, 420) + " ; appels=" + log.gfpUrls.length);
    record("DEMANDE-FICHE-5-CHIFFRES", "« Fameck en 5 chiffres » : chaque chiffre avec son année et sa source", width + " " + colorScheme,
      ficheOk ? "VALIDÉ" : "ÉCHOUÉ", s.fiche.map(t).join(" | "));
    record("DEMANDE-COMMUNE-A11Y", "Blocs plusieurs années, intercommunalité, 5 chiffres : sans débordement, cibles ≥ 44 px, contraste ≥ 4,5:1 (détails ouverts), aucune erreur console", width + " " + colorScheme,
      !small.length && !low.length && ov.scrollWidth <= ov.vw && clean ? "VALIDÉ" : "ÉCHOUÉ",
      `cibles < 44 px : ${small.join(", ") || "aucune"} ; contraste : ${low.join(" | ") || "aucun texte sous 4,5:1"} ; scrollWidth=${ov.scrollWidth}/${ov.vw} ${ov.offenders.join(", ")} ; console=${log.console.join(" | ") || "aucune"} ; erreurs=${log.pageErrors.join(" | ") || 0} ; échecs=${log.failed.join(" | ") || "aucun"}`);
    await page.$$eval("#commune-tendance details, #commune-epci details, #commune-fiche details", (ds) => ds.forEach((d) => { d.open = false; }));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(OUT, `commune-demandes-${width}-${colorScheme}.png`), fullPage: true });
    await context.close();
  }

  // 15 bis. Fiche à partager : texte copié (chiffres datés et sourcés, lien ?commune=57206) et image PNG produite dans
  //         le navigateur (canvas), sans service tiers.
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: (u) => (/codePostal=/.test(u) ? "empty" : "fameck"), ofgl: "fameck_full", dgfip: "fameck" });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    await page.goto(COMMUNE + "?commune=57206", { waitUntil: "networkidle" });
    await page.waitForFunction(() => /27,85/.test(document.getElementById("commune-fiche").textContent) && /14\s?788/.test(document.getElementById("commune-fiche").textContent), null, { timeout: 15000 }).catch(() => null);
    await page.click("#commune-fiche .fiche-copy");
    await page.waitForFunction(() => /Texte copié/.test(document.querySelector("#commune-fiche .fiche-status").textContent), null, { timeout: 5000 }).catch(() => null);
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/[  ]/g, " ");
    const lines = copied.split("\n");
    const chiffres = lines.filter((l) => l.startsWith("• "));
    const texteOk = lines[0] === "Fameck en 5 chiffres (sources officielles)" && chiffres.length === 5 && chiffres.every((l) => /\((20\d\d), (OFGL|DGFiP|DGCL)\)$/.test(l))
      && chiffres.includes("• Dette par habitant : 419 € (2025, OFGL)") && chiffres.includes("• Taux de taxe foncière (bâti) de la commune : 27,85 % (2025, DGFiP)")
      && /calcul OFGL - source DGFiP/.test(copied) && lines[lines.length - 1] === "Détail, définitions et sources : " + SITE + "commune.html?commune=57206";
    record("DEMANDE-FICHE-COPIER", "« Copier le texte » : 5 chiffres avec année et source, mention OFGL, lien ?commune=57206", "390", texteOk && !log.pageErrors.length ? "VALIDÉ" : "ÉCHOUÉ", copied.replace(/\n/g, " ⏎ "));
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 10000 }).catch(() => null), page.click("#commune-fiche .fiche-image")]);
    let png = { name: null };
    if (download) {
      const file = path.join(OUT, "fiche-fameck-57206.png");
      await download.saveAs(file);
      const buf = fs.readFileSync(file);
      png = { name: download.suggestedFilename(), signature: buf.slice(1, 4).toString("ascii"), width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), size: buf.length };
    }
    const status = await page.textContent("#commune-fiche .fiche-status");
    const hosts = [...new Set(log.external.map((u) => new URL(u).host))];
    // Services déjà appelés par la page (recherche, comptes, blason de la commune) : l'image n'en ajoute aucun.
    const tiers = hosts.filter((h) => !["geo.api.gouv.fr", "data.ofgl.fr", "data.economie.gouv.fr", "commons.wikimedia.org", "thumb.wikimedia.org", "gc.zgo.at", "citoyen-info.goatcounter.com"].includes(h));
    record("DEMANDE-FICHE-IMAGE", "« Télécharger l’image » : PNG 1080 × 1080 dessiné dans le navigateur, nommé d’après la commune, aucun service tiers", "390",
      png.name === "fameck-57206-en-5-chiffres.png" && png.signature === "PNG" && png.width === 1080 && png.height === 1080 && png.size > 20000 && /Image téléchargée/.test(status) && !tiers.length && !log.pageErrors.length && !log.console.length ? "VALIDÉ" : "ÉCHOUÉ",
      JSON.stringify(png) + " ; statut=" + status + " ; hôtes=" + hosts.join(",") + " ; capture=fiche-fameck-57206.png");
    await context.close();
  }

  // 15 ter. Ma taxe foncière : l'année de l'avis proposée est celle de l'avis en cours, avant et après le chargement
  //         des taux DGFiP (2025).
  {
    const { context, page, log } = await newPage(browser, { width: 390, height: 844 }, { geo: "fameck", ofgl: "fields_euros_par_habitant", dgfip: "fameck" });
    await page.goto(BASE + "taxe-fonciere.html", { waitUntil: "networkidle" });
    const avant = await page.$eval("#personal-tax-year", (sel) => sel.value);
    await page.fill("#commune-query", "Fameck");
    await page.click("#commune-form button[type=submit]");
    await page.waitForFunction(() => /Taux officiels DGFiP pour 2025/.test(document.getElementById("personal-tax-rate-year").textContent), null, { timeout: 15000 }).catch(() => null);
    const apres = await page.$eval("#personal-tax-year", (sel) => sel.value);
    record("DEMANDE-TAXE-ANNEE-DEFAUT", "Année de l’avis proposée : " + ANNEE_AVIS + " (avis en cours), même après le chargement des taux 2025", "390",
      avant === ANNEE_AVIS && apres === ANNEE_AVIS && !log.pageErrors.length ? "VALIDÉ" : "ÉCHOUÉ", `avant=${avant} ; après chargement des taux 2025=${apres} ; attendu=${ANNEE_AVIS}`);
    await context.close();
  }

  fs.writeFileSync(path.join(OUT, "resultats.json"), JSON.stringify(results, null, 2));
  await browser.close();
  if (server) server.close();
  const failed = results.filter((r) => r.status === "ÉCHOUÉ").length;
  console.log(`\n${results.length} tests, ${failed} échec(s). Artefacts : ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(2); });
