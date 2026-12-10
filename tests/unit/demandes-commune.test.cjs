// Demandes du propriétaire du 09/12/2026 (tracer l'argent payé, vulgariser, pages lisibles) : tests d'acceptation.
// Chaque test porte l'étiquette « demande:<identifiant> » ; il échoue sans la modification correspondante.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const lib = require("../../assets/js/citoyen-lib.js");
const taxe = require("../../assets/js/taxe-fonciere.js");
const fixture = JSON.parse(lire("tests/fixtures/ofgl-fameck-57206.json"));
const sources = JSON.parse(lire("data/sources.json")).sources;
const FAMECK = { code: "57206", nom: "Fameck", codesPostaux: ["57290"], codeDepartement: "57" };
const sp = (t) => String(t).replace(/[  ]/g, " ");
const dataset = () => lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count, "2026-12-09T00:00:00Z");

// Comptes 2025 de la Communauté d'agglomération du Val de Fensch (OFGL, groupements à fiscalité propre,
// budget principal), lus dans l'API le 09/12/2026.
const EPCI_2025 = [
  ["Achats et charges externes", 4900205.55, 68.34603330683292], ["Autres dépenses de fonctionnement", 1344055.15, 18.746323416600415],
  ["Charges financières", 261785.33, 3.651273135556578], ["Dépenses d'intervention", 9505641.58, 132.5807436852309],
  ["Dépenses d'investissement hors remb", 8797209.0, 122.69982007615381], ["Dépenses totales", 37505584.37, 523.1123250624154],
  ["Encours de dette", 13472951.34, 187.91513368760198], ["Frais de personnel", 10996355.23, 153.37259899298436],
  ["Remboursements d'emprunts hors GAD", 1700332.53, 23.715532449056447]
].map(([agregat, montant, euros_par_habitant]) => ({ exer: "2025", agregat, montant, euros_par_habitant, ptot: 71697, epci_name: "Communauté d'agglomération du Val de Fensch" }));

test("demande:commune-plusieurs-annees — dette, investissement, épargne brute et recettes de 2020 à 2025, phrase simple, euros courants", () => {
  const t = lib.communeTrend(dataset());
  assert.equal(t.from, 2020);
  assert.equal(t.to, 2025);
  assert.deepEqual(t.years, [2020, 2021, 2022, 2023, 2024, 2025]);
  assert.deepEqual(t.available, [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], "exercices servis par l'OFGL");
  assert.deepEqual(t.indicators.map((i) => i.key), ["debt", "investment_expense", "gross_savings", "revenue"]);
  // Encours de dette de Fameck : 6 132 217,94 € en 2020, 6 252 678,62 € en 2025 (OFGL) → +2,0 %.
  assert.equal(sp(t.headline), "La dette de Fameck a augmenté de 2,0 % entre 2020 et 2025 (euros courants).");
  assert.equal(sp(t.indicators[2].sentence), "L'épargne brute de Fameck a baissé de 24,0 % entre 2020 et 2025 (euros courants).");
  assert.match(sp(t.indicators[1].sentence), /^Les dépenses d'investissement de Fameck ont augmenté de 10,3 % entre 2020 et 2025/);
  for (const i of t.indicators) assert.equal(i.points.length, 6, i.key);
  // Valeur absente : null, jamais 0, et l'évolution part de la première valeur publiée.
  const d = dataset();
  d.annual_series.find((y) => y.year === 2020).debt = null;
  const t2 = lib.communeTrend(d);
  assert.equal(t2.indicators[0].points[0].value, null);
  assert.equal(t2.indicators[0].first.year, 2021);
  // Base nulle ou négative : non calculable, aucune phrase de hausse ou de baisse.
  d.annual_series.find((y) => y.year === 2021).debt = 0;
  assert.match(lib.communeTrend(d).headline, /non calculable/);
  assert.equal(lib.communeTrend(null), null);
  assert.equal(lib.deCommune("Le Havre"), "du Havre");
  assert.equal(lib.deCommune("Arles"), "d'Arles");
  // Page : bloc en haut de l'analyse, aucun appel réseau de plus (fiche déjà chargée), euros courants dits.
  const html = lire("commune.html");
  assert.ok(html.indexOf('id="commune-tendance"') > html.indexOf('id="municipal-intro"') && html.indexOf('id="commune-tendance"') < html.indexOf('id="commune-metrics"'));
  const app = lire("assets/js/app.js");
  assert.match(app, /function renderTrend\(commune, dataset\)/);
  assert.match(sp(app), /Euros courants : montants de chaque année, non corrigés de l’inflation/);
  assert.match(app, /Voir les montants année par année/);
});

test("demande:intercommunalite-a-quoi-servent — dépenses et dette de l'intercommunalité (OFGL), répartition proportionnelle de la cotisation", () => {
  // L'intercommunalité est lue dans les lignes OFGL de la commune (code SIREN 2025, comme les comptes).
  assert.deepEqual(lib.epciOfCommune([{ exer: "2024", epci_code: "245701222", epci_name: "A" }, { exer: "2025", epci_code: "245701222", epci_name: "Communauté d'agglomération du Val de Fensch" }]),
    { siren: "245701222", name: "Communauté d'agglomération du Val de Fensch" });
  assert.equal(lib.epciOfCommune(fixture.results), null, "sans code d'intercommunalité : aucun appel");
  const p = lib.buildEpciParams("245701222");
  assert.equal(lib.OFGL_GFP.endpoint, "https://data.ofgl.fr/api/explore/v2.1/catalog/datasets/ofgl-base-gfp/records");
  assert.match(p.get("where"), /^siren="245701222" AND type_de_budget="Budget principal" AND agregat in \(/);
  for (const [, agregat] of lib.DEPENSES_POSTES) assert.ok(p.get("where").includes('"' + agregat + '"'), agregat);
  assert.ok(p.get("where").includes('"Encours de dette"') && p.get("where").includes('"Dépenses totales"'));
  assert.ok(Number(p.get("limit")) <= 100, "un seul appel (100 lignes au plus)");
  assert.throws(() => lib.buildEpciParams("24570122' OR 1=1"));
  // La page « Ma taxe foncière » lit le code de l'intercommunalité dans la même requête que les dépenses de la commune.
  assert.match(lib.buildDepensesParams("57206").get("select"), /epci_code, epci_name/);

  const e = lib.readEpci(EPCI_2025.concat([{ exer: "2024", agregat: "Frais de personnel", montant: 1 }]), "245701222");
  assert.equal(e.year, "2025");
  assert.equal(e.name, "Communauté d'agglomération du Val de Fensch");
  assert.equal(e.label, "la Communauté d'agglomération du Val de Fensch");
  assert.equal(e.depenses.complete, true);
  assert.equal(e.debt, 13472951.34);
  assert.equal(Math.round(e.debtPerCapita), 188);
  assert.equal(e.population, 71697);
  const split = taxe.shareCommune(93, e.depenses);
  assert.equal(split.postes[0].key, "personnel");
  assert.equal(Math.round(split.postes[0].euros), 27);
  assert.equal(Math.round(split.postes.reduce((s, x) => s + x.euros, 0)), 93);
  // Poste manquant : aucune part calculée.
  assert.equal(lib.readEpci(EPCI_2025.filter((r) => r.agregat !== "Charges financières")).depenses.complete, false);
  assert.equal(lib.readEpci([]), null);

  // Affichage : approximation dite, impôt non affecté, source OFGL citée, appartenance 2026 signalée.
  const js = sp(lire("assets/js/taxe-fonciere.js"));
  assert.match(js, /function renderUseEpci\(container, result, commune, context\)/);
  assert.match(js, /À quoi servent vos € versés à l’intercommunalité/);
  assert.match(js, /Approximation proportionnelle : l’impôt n’est affecté à aucune dépense précise/);
  assert.match(js, /comptes des groupements à fiscalité propre", "https:\/\/data\.ofgl\.fr\/explore\/dataset\/ofgl-base-gfp\/"/);
  const app = sp(lire("assets/js/app.js"));
  assert.match(app, /h\.textContent = "Votre intercommunalité"/);
  assert.match(lire("commune.html"), /id="commune-epci"/);
  // Registre des sources : adresse réellement appelée, licence prouvée.
  const s = sources.find((x) => x.download_or_api_url === lib.OFGL_GFP.endpoint);
  assert.ok(s, "source « comptes des groupements à fiscalité propre » au registre");
  assert.match(s.license_and_obligations, /^Licence Ouverte v2\.0/);
  assert.match(s.license_proof_url, /^https:\/\/data\.ofgl\.fr\/explore\/dataset\/ofgl-base-gfp\//);
  assert.equal(s.retrieval_status, "lecture_api_au_moment_de_l_affichage");
  // CSP : data.ofgl.fr est déjà autorisé sur toutes les pages, rien à ouvrir de plus.
  for (const f of ["commune.html", "taxe-fonciere.html"]) assert.match(lire(f), /connect-src [^;"]*https:\/\/data\.ofgl\.fr/);
});

test("demande:taxe-annee-par-defaut — l'année de l'avis proposée est celle de l'avis en cours, pas celle des derniers taux publiés", () => {
  assert.equal(taxe.defaultAvisYear(new Date(2026, 11, 9)), "2026", "9 décembre 2026 : avis 2026");
  assert.equal(taxe.defaultAvisYear(new Date(2026, 8, 1)), "2026", "1er septembre : l'avis de l'année est arrivé");
  assert.equal(taxe.defaultAvisYear(new Date(2027, 2, 15)), "2026", "mars 2027 : le dernier avis reçu est celui de 2026");
  assert.equal(taxe.defaultAvisYear(new Date(2027, 8, 20)), "2027");
  const js = lire("assets/js/taxe-fonciere.js");
  assert.ok(!/yearSelect\.value = String\(rates\.year\)/.test(js), "l'année ne suit plus celle des taux DGFiP");
  assert.match(js, /yearSelect\.value = year;/);
  // Sans script, la liste propose déjà l'avis 2026 ; la règle est décrite à l'utilisateur.
  const html = sp(lire("taxe-fonciere.html"));
  assert.match(html, /<option value="2026" selected>2026<\/option>/);
  assert.ok(!/<option value="2025" selected>/.test(html));
  assert.match(html, /Année de l’avis proposée : celle de l’avis en cours/);
});

test("demande:fiche-commune-partage — « Fameck en 5 chiffres », chaque chiffre daté et sourcé, texte avec le lien ?commune=", () => {
  const fiche = lib.ficheCommune({
    commune: FAMECK, dataset: dataset(),
    dgfip: lib.readDgfip({ an: "2025", tfb: 27.85 }),
    socle: { population: { municipale: 14788, en_vigueur_au: "2026-01-01" } }
  });
  assert.equal(fiche.title, "Fameck en 5 chiffres");
  assert.equal(fiche.url, "https://tuzilucas.github.io/Citoyen/commune.html?commune=57206");
  assert.deepEqual(fiche.items.map((i) => i.id), ["dette-par-habitant", "epargne-brute", "investissement-par-habitant", "taux-foncier-bati", "population"]);
  const by = Object.fromEntries(fiche.items.map((i) => [i.id, i]));
  // Lignes brutes fournies : même arrondi que les cartes (225,497… € par habitant → 225 €, et non 225,50 → 226 €).
  const avecLignes = lib.ficheCommune({ commune: FAMECK, dataset: dataset(), rows: fixture.results, dgfip: null, socle: null });
  assert.equal(sp(avecLignes.items.find((i) => i.id === "investissement-par-habitant").display), "225 €");
  assert.equal(sp(by["dette-par-habitant"].display), "419 €");
  assert.equal(sp(by["epargne-brute"].display), "1 473 652 €");
  assert.equal(sp(by["taux-foncier-bati"].display), "27,85 %");
  assert.equal(sp(by.population.display), "14 788 habitants");
  for (const i of fiche.items) {
    assert.match(i.year, /^20\d\d$/, i.id + " : année");
    assert.ok(i.source && i.source.length > 3, i.id + " : source");
  }
  const texte = sp(lib.ficheTexte(fiche));
  assert.match(texte, /^Fameck en 5 chiffres/);
  assert.match(texte, /• Dette par habitant : 419 € \(2025, OFGL\)/);
  assert.match(texte, /• Taux de taxe foncière \(bâti\) de la commune : 27,85 % \(2025, DGFiP\)/);
  assert.match(texte, /• Population : 14 788 habitants \(2026, DGCL\)/);
  assert.match(texte, /calcul OFGL - source DGFiP/);
  assert.ok(texte.trim().endsWith("https://tuzilucas.github.io/Citoyen/commune.html?commune=57206"));
  // Aucun chiffre sans source et année : une donnée absente n'apparaît pas comme chiffre.
  const sans = lib.ficheCommune({ commune: FAMECK, dataset: dataset(), dgfip: null, socle: null });
  assert.equal(sans.items.find((i) => i.id === "taux-foncier-bati").value, null);
  assert.equal(sans.items.find((i) => i.id === "population").display, "Non disponible");
  const t2 = lib.ficheTexte(sans);
  assert.ok(!/Population :/.test(t2) && /Non disponible : taux de taxe foncière \(bâti\) de la commune, population\./.test(t2));
  for (const line of t2.split("\n").filter((l) => l.startsWith("• "))) assert.match(line, /\(20\d\d, [A-Z]/, line);
  // Image dessinée dans le navigateur (canvas), sans service tiers ; boutons de copie et de téléchargement.
  const app = lire("assets/js/app.js");
  assert.match(app, /document\.createElement\("canvas"\)/);
  assert.match(app, /canvas\.toBlob\(/);
  assert.match(app, /"Copier le texte"/);
  assert.match(app, /"Télécharger l’image"/);
  assert.match(app, /Sources : OFGL \(calcul OFGL - source DGFiP\), DGFiP, DGCL\./);
  assert.ok(!/html2canvas|cdn\.|googleapis|cloudinary/i.test(app));
  assert.match(lire("commune.html"), /id="commune-fiche"/);
});

// Demandes de Lucas du 10/12/2026 : recherche par nom ou code postal, rapport PDF, lecture en fiches, partage.
test("demande:recherche-nom-ou-code-postal — un nombre à 5 chiffres est un code postal, jamais un code INSEE", () => {
  assert.deepEqual(lib.classifyCommuneQuery("57390"), { type: "postal", value: "57390" });
  assert.equal(lib.classifyCommuneQuery("2B033").type, "invalid-code");
  const app = lire("assets/js/app.js");
  assert.ok(!/postal-or-insee/.test(app + lire("assets/js/citoyen-lib.js")), "plus de recherche combinée code postal + code INSEE");
  assert.ok(!/"Code INSEE : " \+ commune\.code/.test(app), "le code INSEE n'est plus affiché dans les résultats");
  for (const f of ["index.html", "commune.html", "taxe-fonciere.html"]) {
    assert.match(lire(f), /<label for="commune-query">Nom de la commune ou code postal<\/label>/, f);
    assert.ok(!/placeholder="[^"]*57206/.test(lire(f)), f + " : exemple sans code INSEE");
  }
});

test("demande:rapport-pdf — bouton « rapport complet (PDF) » par impression, avec liens vers le site et les sources", () => {
  const app = lire("assets/js/app.js");
  assert.match(app, /Télécharger le rapport complet \(PDF\)/);
  assert.match(app, /window\.print\(\)/);
  for (const lien of ["commune.html?commune=", "en-savoir-plus.html#methode", "en-savoir-plus.html#limites", "a-propos.html#contact", "lib.ofglDatasetLink(commune.code)", "comptes-individuels-des-communes-fichier-global-2025"]) assert.ok(app.includes(lien), lien);
  const css = lire("assets/css/app.css");
  assert.match(css, /@media print \{[\s\S]*#commune-form[\s\S]*\.print-only \{\s*display: block !important;/);
  assert.match(css, /main a\[href\^="http"\]::after \{\s*content: " \(" attr\(href\) "\)";/);
});

test("demande:lecture-en-fiches — le bloc « Lire les comptes » est découpé en fiches (montant, phrase, « À savoir »)", () => {
  const app = lire("assets/js/app.js");
  for (const c of ["readout-cards", "readout-card", "readout-value", "À savoir", "readout-changes", "Limites indispensables"]) assert.ok(app.includes(c), c);
  assert.match(lire("assets/css/app.css"), /\.readout-cards \{[^}]*display: grid;/);
});

test("demande:partage-reseaux — Facebook, X, LinkedIn, WhatsApp, Telegram, Bluesky, Reddit, e-mail ; Instagram et partage par partie", () => {
  const url = "https://tuzilucas.github.io/Citoyen/commune.html?commune=57206";
  const liens = lib.shareLinks(url, "Fameck & co");
  assert.deepEqual(liens.map((l) => l.id), ["facebook", "x", "linkedin", "whatsapp", "telegram", "bluesky", "reddit", "email"]);
  for (const l of liens) {
    assert.ok(l.href.includes(encodeURIComponent(url)), l.id + " : adresse encodée");
    assert.ok(!l.href.includes("Fameck & co"), l.id + " : titre encodé");
    assert.match(l.href, l.id === "email" ? /^mailto:/ : /^https:\/\//, l.id);
  }
  const app = lire("assets/js/app.js");
  assert.match(app, /share-instagram/);
  assert.match(app, /Partager cette partie/);
  assert.match(app, /shareUrl\(\) \+ "#" \+ section\.id/);
});
