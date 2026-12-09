const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { parseAmount, calculate, describe, columnRates, TOLERANCE } = require("../../assets/js/taxe-fonciere.js");
const { readTaux } = require("../../assets/js/citoyen-lib.js");

// Taux de Fameck 2025 tels que la recette les simule (fiscalité locale des particuliers, relevés le 23/10/2026).
const FAMECK = readTaux({
  exercice: "2025", q03: "CA du Val de Fensch", e12vote: 27.85, e22: 0, e32vote: 5, e52: 0.111, e52a: 0,
  e52tasa: 0, e52ggemapi: 0.441, taux_global_tfb: 33.4, taux_plein_teom: 9.67
});
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const seg = (r, key) => r.segments.find((s) => s.key === key);
const texte = (r) => describe(r).lines.map((l) => l.text).join("\n");

test("parseAmount accepts French decimal commas and preserves zero", () => {
  assert.equal(parseAmount("1 234,50"), 1234.5);
  assert.equal(parseAmount("1 250 €"), 1250);
  assert.equal(parseAmount("0"), 0);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("-2"), null);
  assert.equal(parseAmount("12abc"), null);
  assert.equal(parseAmount("1e3"), null);
});

test("calculate compares only values provided and calculates the year change", () => {
  const result = calculate({ year: "2025", total: "1700", previous: "1578", base: "2000", communeAmount: "837", epciAmount: "120", teom: "300" }, {
    year: "2025", global: { tfb: 41.85 }, rows: [{ label: "Commune (taux voté)", tfb: 39.34 }]
  });
  assert.equal(result.total, 1700);
  assert.equal(result.control.expected, 786.8, "base × taux voté de la commune");
  assert.equal(result.control.status, "ecart");
  assert.equal(result.yearMatches, true);
  assert.equal(result.evolution.delta, 122);
  near(result.evolution.pct, 122 / 1578 * 100);
  assert.match(texte(result), /Par rapport à l’an dernier/);
  // Le taux global n'est plus appliqué à la base : il mélangeait les colonnes et n'expliquait pas l'avis.
  assert.equal(result.estimatedGlobal, undefined);
});

test("calculate does not invent a comparison when tax base or rates are missing", () => {
  const result = calculate({ year: "2026", total: "1700", base: "", communeAmount: "", epciAmount: "", teom: "", previous: "" }, null);
  assert.equal(result.base, null);
  assert.equal(result.method, "aucune");
  assert.equal(result.segments.length, 0);
  assert.equal(result.control, undefined);
  assert.equal(result.evolution, undefined);
  assert.match(texte(result), /Répartition impossible/);
});

test("invalid total is reported instead of treated as zero", () => {
  for (const total of ["", "abc", "-5", "0"]) assert.match(calculate({ total }, FAMECK).error, /montant de votre impôt/);
});

test("Méthode 1 : cotisations recopiées de l'avis, frais recopiés, rien d'estimé", () => {
  const r = calculate({ year: "2025", total: "1250", communeAmount: "700", epciAmount: "126", teom: "243", tseAmount: "3", gemapiAmount: "11", frais: "45" }, null);
  assert.equal(r.method, "avis");
  assert.deepEqual(r.segments.map((s) => s.key), ["commune", "interco", "teom", "autres", "frais", "reste"]);
  assert.equal(seg(r, "autres").amount, 14);
  assert.equal(seg(r, "frais").amount, 45);
  assert.ok(r.segments.every((s) => !s.estimated), "aucune part estimée");
  assert.equal(seg(r, "reste").amount, 122);
  near(seg(r, "commune").share, 56);
  assert.match(texte(r), /d’après votre avis/);
  assert.match(texte(r), /expliquent 90 %/);
});

test("Méthode 1 : frais non recopiés estimés à 3 %, 8 % et 9 % des cotisations", () => {
  const r = calculate({ year: "2025", total: "1000", communeAmount: "100", epciAmount: "100", gemapiAmount: "100", syndicatAmount: "100", teom: "100", tseAmount: "100" }, null);
  near(seg(r, "frais").amount, 3 + 3 + 3 + 8 + 8 + 9);
  assert.equal(seg(r, "frais").estimated, true);
  assert.match(texte(r), /frais de gestion estimés/);
});

test("Méthode 1 : montants saisis supérieurs à l'impôt signalés, sans part négative", () => {
  const r = calculate({ year: "2025", total: "500", communeAmount: "600", frais: "18" }, null);
  assert.equal(r.gap, -118);
  assert.equal(seg(r, "reste"), undefined);
  near(r.segments.reduce((s, x) => s + x.share, 0), 100);
  assert.match(texte(r), /dépassent votre impôt de 118/);
});

test("Méthode 2 : base × taux publiés de chaque colonne, plus les frais (Fameck, 1 800 €)", () => {
  const r = calculate({ year: "2025", total: "1250", base: "1800" }, FAMECK);
  assert.equal(r.method, "base");
  near(seg(r, "commune").amount, 501.3);
  near(seg(r, "interco").amount, 90);
  near(seg(r, "teom").amount, 174.06);
  near(seg(r, "autres").amount, 1800 * (0.111 + 0.441) / 100);
  near(seg(r, "frais").amount, 0.03 * (501.3 + 90 + 7.938) + 0.09 * 1.998 + 0.08 * 174.06);
  assert.ok(seg(r, "commune").estimated);
  near(seg(r, "reste").amount, 1250 - r.explained);
  assert.equal(Math.round(r.coverage), 65);
  assert.match(texte(r), /estimation, votre base \(1\s800\s€\) × taux publiés 2025/);
  assert.match(texte(r), /Notre estimation explique 65 % de votre montant ; le reste peut venir/);
});

test("Méthode 3 : montant seul, base estimée = montant ÷ Σ taux × (1 + frais)", () => {
  const r = calculate({ year: "2025", total: "1250" }, FAMECK);
  assert.equal(r.method, "taux");
  const divisor = (27.85 * 1.03 + 5 * 1.03 + 9.67 * 1.08 + 0.111 * 1.09 + 0.441 * 1.03) / 100;
  near(r.estimatedBase, 1250 / divisor);
  near(r.explained, 1250);
  assert.equal(seg(r, "reste"), undefined);
  assert.match(texte(r), /estimation à partir des taux publiés 2025/);
  assert.match(texte(r), /par construction/);
});

test("Méthode 3 avec frais recopiés : base estimée = (montant − frais) ÷ Σ taux", () => {
  const r = calculate({ year: "2025", total: "1250", frais: "50" }, FAMECK);
  near(r.estimatedBase, 1200 / ((27.85 + 5 + 9.67 + 0.111 + 0.441) / 100));
  assert.equal(seg(r, "frais").amount, 50);
  assert.equal(seg(r, "frais").estimated, false);
});

test("Ordre des règles par colonne : avis d'abord, puis base × taux pour les colonnes non recopiées", () => {
  const r = calculate({ year: "2025", total: "1250", base: "1800", communeAmount: "501" }, FAMECK);
  assert.equal(r.method, "avis-base");
  assert.equal(seg(r, "commune").amount, 501);
  assert.equal(seg(r, "commune").estimated, false);
  near(seg(r, "interco").amount, 90);
  assert.equal(seg(r, "interco").estimated, true);
});

test("Taux non publié : signalé et non compté, jamais remplacé par zéro", () => {
  const rates = readTaux({ exercice: "2025", e12vote: 27.85, e32vote: 5, taux_plein_teom: null });
  const r = calculate({ year: "2025", total: "1000", base: "1800" }, rates);
  assert.equal(seg(r, "teom"), undefined);
  assert.ok(r.missingRates.includes("Taxe ordures ménagères"));
  assert.match(texte(r), /Non compté \(taux non publié\) : .*Taxe ordures ménagères/);
  assert.equal(columnRates(rates).teom, null);
});

test("Contrôle : conforme à ± 1 € près, écart au-delà", () => {
  const base = { year: "2025", total: "1250", base: "1800" };
  assert.equal(TOLERANCE, 1);
  for (const [cotis, status] of [["501", "conforme"], ["502,30", "conforme"], ["500,30", "conforme"], ["502,40", "ecart"], ["500,20", "ecart"], ["520", "ecart"]]) {
    const r = calculate({ ...base, communeAmount: cotis }, FAMECK);
    assert.equal(r.control.status, status, cotis);
    assert.equal(r.control.expected, 501.3);
  }
  const ok = texte(calculate({ ...base, communeAmount: "501" }, FAMECK));
  assert.match(ok, /Contrôle : conforme au taux voté par la commune \(27,85 %\)/);
  const ko = texte(calculate({ ...base, communeAmount: "520" }, FAMECK));
  assert.match(ko, /écart de 18,70\s€ avec le taux voté par la commune \(27,85 %\), à vérifier/);
  assert.match(ko, /harmonisation des taux, locaux professionnels, année différente/);
});

test("Années différentes : contrôle non fait, estimation signalée", () => {
  const r = calculate({ year: "2026", total: "1250", base: "1800", communeAmount: "501" }, FAMECK);
  assert.equal(r.yearMatches, false);
  assert.equal(r.control.status, "annee");
  assert.equal(r.control.expected, undefined, "aucun calcul de contrôle");
  const t = texte(r);
  assert.match(t, /Contrôle non fait : votre avis est de 2026, les taux disponibles sont ceux de 2025/);
  assert.match(t, /Taux 2025 appliqués à un avis 2026/);
  assert.ok(!/conforme|écart de/.test(t));
});

test("Contrôle impossible sans taux communal : dit tel quel", () => {
  const r = calculate({ year: "2025", total: "1250", base: "1800", communeAmount: "501" }, readTaux({ exercice: "2025", e12vote: null, e32vote: 5 }));
  assert.equal(r.control.status, "indisponible");
});

test("Valeurs facultatives invalides : ignorées et signalées, jamais converties en zéro", () => {
  const r = calculate({ year: "2025", total: "1250", base: "abc", communeAmount: "-3", previous: "0" }, FAMECK);
  assert.equal(r.base, null);
  assert.equal(r.cotisations.commune, undefined);
  assert.equal(r.method, "taux");
  assert.deepEqual(r.invalid, ["Base (colonne Commune)", "Cotisation Commune"]);
  assert.match(texte(r), /Valeur ignorée/);
  assert.equal(r.evolution.pct, null, "pas de pourcentage sur une base nulle");
  assert.equal(calculate({ year: "2025", total: "1250", base: "0" }, FAMECK).base, null);
});

test("Évolution sur un an : une ligne, hausse ou baisse", () => {
  assert.match(texte(calculate({ total: "1250", previous: "1200" }, null)), /\+50,00\s€ \(\+4,2 %\)/);
  assert.match(texte(calculate({ total: "1150", previous: "1200" }, null)), /−50,00\s€ \(−4,2 %\)/);
  assert.match(texte(calculate({ total: "1200", previous: "1200" }, null)), /montant identique/);
});

test("Aucun mot de verdict dans l'outil ni dans ses phrases de résultat", () => {
  const verdict = /\b(vrai|faux|fausse|exacte|inexacte|mensonger|normale|excessive|anormale)\b/i;
  const source = fs.readFileSync(path.join(__dirname, "../../assets/js/taxe-fonciere.js"), "utf8");
  assert.ok(!verdict.test(source), (source.match(verdict) || [""])[0]);
  const cas = [
    calculate({ year: "2025", total: "1250", base: "1800", communeAmount: "520", previous: "1100" }, FAMECK),
    calculate({ year: "2026", total: "1250", base: "1800", communeAmount: "501" }, FAMECK),
    calculate({ year: "2025", total: "1250" }, FAMECK),
    calculate({ year: "2025", total: "100", communeAmount: "600" }, null)
  ];
  for (const r of cas) assert.ok(!verdict.test(texte(r)));
});

// Depuis le 09/12/2026 (décision du propriétaire), l'année de l'avis proposée est celle de l'avis en cours et ne suit
// plus l'année des derniers taux publiés (voir tests/unit/demandes-commune.test.cjs, demande:taxe-annee-par-defaut).
test("commune tax rates are displayed from the DGFiP payload; the year of the notice no longer follows the rates", () => {
  const source = fs.readFileSync(path.join(__dirname, "../../assets/js/taxe-fonciere.js"), "utf8");
  assert.match(source, /function showPublicRates\(\)/);
  assert.match(source, /Taux voté par la commune/);
  assert.match(source, /Taux global bâti/);
  assert.match(source, /rates\.teom/);
  assert.ok(!/yearSelect\.value = String\(rates\.year\)/.test(source));
  assert.match(source, /yearSelect\.value = year;/);
  assert.match(source, /const year = defaultAvisYear\(new Date\(\)\);/);
});

test("Formulaire : libellés de l'avis, seul le montant est obligatoire, schéma simplifié", () => {
  // L'outil est sur la page « Ma taxe foncière », suivi de la section des taux par bénéficiaire.
  const html = fs.readFileSync(path.join(__dirname, "../../taxe-fonciere.html"), "utf8");
  assert.ok(html.indexOf('id="taxe-personnelle"') > 0 && html.indexOf('id="taux-fonciers"') > html.indexOf('id="taxe-personnelle"'));
  const section = html.slice(html.indexOf('id="taxe-personnelle"'), html.indexOf('id="taux-fonciers"'));
  assert.ok(!/Base nette imposable/i.test(section), "libellé absent de l'avis");
  assert.match(section, /Montant de votre impôt \(€\)/);
  assert.match(section, /«\sBase\s»,\scolonne\s«\sCommune\s»/);
  assert.match(section, /Schéma simplifié, pas la reproduction d’un avis/);
  assert.match(section, /rubrique\s«\sDocuments\s»/);
  assert.match(section, /Frais de gestion de la fiscalité directe locale/);
  assert.equal((section.match(/>obligatoire</g) || []).length, 1, "un seul champ obligatoire");
  assert.match(section, /restent dans votre navigateur/);
  for (const id of ["commune-amount", "epci-amount", "teom", "syndicat", "tse", "gemapi", "frais", "previous"])
    assert.match(section, new RegExp(`<details class="personal-tax-details">[\\s\\S]*id="personal-tax-${id}"`), id);
  assert.match(section, /<summary>Comment ce calcul est fait \?<\/summary>/);
});
