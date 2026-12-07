// Statut de vérification, limites et dates de chaque indicateur de la fiche communale.
// Toutes les communes sont servies par la même lecture de l'API de l'OFGL : ces tests portent sur la fonction
// commune (citoyen-lib.js, indicatorQuality et buildCommuneDataset), sur les fiches de référence publiées et sur
// les identifiants utilisés par l'affichage (app.js).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const lib = require("../../assets/js/citoyen-lib.js");

const ROOT = path.join(__dirname, "..", "..");
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/ofgl-fameck-57206.json"), "utf8"));
const FAMECK = { code: "57206", nom: "Fameck", codesPostaux: ["57290"], codeDepartement: "57" };
const DATE = "2026-10-23T05:48:19.779Z";
const QUALITY_KEYS = ["status", "status_label", "limits", "retrieved_at", "verification_date", "verification_date_label"];
const FINANCES = path.join(ROOT, "data/communes/finances");
const fiches = fs.readdirSync(FINANCES).filter((f) => f.endsWith(".json"))
  .map((f) => [f, JSON.parse(fs.readFileSync(path.join(FINANCES, f), "utf8"))]);

// Contrôle commun : statut, limites et dates présents et honnêtes pour un indicateur.
function assertQuality(item, retrievedAt, where) {
  for (const key of QUALITY_KEYS) assert.ok(key in item, `${where} : champ « ${key} » manquant`);
  assert.match(item.status, /^[a-z_]+$/, `${where} : code de statut`);
  assert.ok(item.status_label.length > 20, `${where} : libellé de statut`);
  assert.ok(Array.isArray(item.limits) && item.limits.length >= 2, `${where} : au moins deux limites`);
  for (const l of item.limits) assert.ok(typeof l === "string" && l.trim().length > 10, `${where} : limite vide`);
  assert.equal(new Set(item.limits).size, item.limits.length, `${where} : limites en double`);
  assert.ok(item.limits.some((l) => /budget principal/i.test(l)), `${where} : périmètre (budget principal) signalé`);
  assert.equal(item.retrieved_at, retrievedAt, `${where} : date de récupération reprise telle quelle`);
  // Aucune vérification à la main n'est consignée : la date reste null et le libellé le dit.
  assert.equal(item.verification_date, null, `${where} : aucune date de vérification inventée`);
  assert.match(item.verification_date_label, /^Non consignée/, where);
  assert.match(item.status_label, /non vérifié à la main/, `${where} : statut non vérifié tant qu'aucune date n'est consignée`);
  // Jamais de verdict « vrai / faux ».
  const texte = [item.status_label, item.verification_date_label, ...item.limits].join(" ");
  assert.ok(!/\b(vrai|faux|fausse|exacte|inexacte|mensonger)\b/i.test(texte), `${where} : aucun verdict`);
}

test("Chaque indicateur source et calculé de la fiche standard a statut, limites et dates", () => {
  const d = lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count, DATE);
  assert.equal(d.indicators.length, lib.COMMUNE_INDICATORS.length);
  for (const i of d.indicators) {
    assertQuality(i, DATE, i.id);
    assert.equal(i.status, lib.INDICATOR_STATUS.source.code, `${i.id} : repris de la source`);
    assert.ok(i.limits.some((l) => /euros courants/i.test(l)), `${i.id} : unité (euros courants) signalée`);
    assert.ok(i.limits.some((l) => /OFGL/.test(l) && /écriture comptable/.test(l)), `${i.id} : agrégat OFGL, pas écriture comptable`);
  }
  assert.ok(d.calculated_indicators.length >= 4);
  for (const c of d.calculated_indicators) {
    assertQuality(c, DATE, c.id);
    assert.equal(c.status, lib.INDICATOR_STATUS.calcul.code, `${c.id} : calcul du site`);
    assert.ok(c.limits.some((l) => /pas un chiffre publié/.test(l)), `${c.id} : calcul distingué de la source`);
  }
});

test("Limites propres : dette = encours (stock) et non dépense annuelle ; annuité, remboursement, désendettement", () => {
  const q = (id) => lib.indicatorQuality(id, DATE).limits.join(" ");
  assert.match(q("debt_outstanding"), /Stock/);
  assert.match(q("debt_outstanding"), /non dépense de l'année/);
  assert.match(q("debt_service"), /non dette restante/);
  assert.match(q("debt_repayment"), /intérêts ne sont pas compris/);
  assert.match(q("debt_to_gross_savings"), /théorique/);
  assert.match(q("equipment_expenses"), /pas son total/);
  assert.match(q("investment_revenue"), /emprunts/);
  // Chaque indicateur a au moins une limite qui lui est propre, en plus des limites communes.
  const communes = new Set(lib.indicatorQuality("operating_revenue", DATE).limits.slice(-3));
  for (const id of Object.keys(lib.INDICATOR_QUALITY))
    assert.ok(lib.indicatorQuality(id, DATE).limits.some((l) => !communes.has(l) && !/^Calcul du site/.test(l)), `${id} : limite propre`);
});

test("Date absente : « non consignée », jamais une date inventée", () => {
  const d = lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count);
  for (const i of [...d.indicators, ...d.calculated_indicators]) assertQuality(i, null, i.id + " sans date");
  assert.equal(lib.formatQualityDate(null), "non consignée");
  assert.equal(lib.formatQualityDate(""), "non consignée");
  assert.equal(lib.formatQualityDate("pas une date"), "non consignée");
  assert.equal(lib.formatQualityDate("2026-10-23T05:48:40.658Z"), "23 octobre 2026");
  // Heure de Paris : 23 h 30 UTC le 31 décembre est déjà le 1er janvier en France.
  assert.equal(lib.formatQualityDate("2025-12-31T23:30:00Z"), "1er janvier 2026");
  assert.equal(lib.indicatorQuality("identifiant_inconnu", DATE), null);
});

test("Même règle pour toute commune : métadonnées indépendantes de la commune et des montants", () => {
  const rows = [{ com_code: "2A004", exer: "2025", type_de_budget: "Budget principal", agregat: "Encours de dette", montant: 0, ptot: 10 }];
  const other = lib.buildCommuneDataset({ code: "2A004", nom: "Ajaccio" }, rows, 1, DATE);
  const ref = lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count, DATE);
  const meta = (d) => [...d.indicators, ...d.calculated_indicators].map((i) => [i.id, ...QUALITY_KEYS.map((k) => JSON.stringify(i[k]))]);
  assert.deepEqual(meta(other), meta(ref));
  // Une valeur absente garde ses métadonnées (on sait ce qu'elle ne dirait pas) et reste null.
  assert.equal(other.indicators.find((i) => i.id === "gross_savings").value_eur, null);
});

test("Fiches de référence publiées : statut, limites et dates conformes à la fonction commune, montants intacts", () => {
  assert.ok(fiches.length >= 3);
  for (const [f, d] of fiches) {
    assert.equal(d.schema_version, lib.COMMUNE_DATASET_VERSION, f);
    const date = d.provenance.retrieved_at;
    assert.match(date, /^\d{4}-\d{2}-\d{2}T/, `${f} : date de récupération consignée`);
    for (const i of [...d.indicators, ...d.calculated_indicators]) {
      assertQuality(i, date, `${f} ${i.id}`);
      const attendu = lib.indicatorQuality(i.id, date);
      for (const k of QUALITY_KEYS) assert.deepEqual(i[k], attendu[k], `${f} ${i.id} ${k}`);
    }
  }
  // Fameck : les montants publiés restent ceux de la réponse OFGL conservée dans tests/fixtures.
  const fameck = fiches.find(([f]) => f === "57206.json")[1];
  const ref = lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count, DATE);
  // (Les montants de la fiche publiée ne sont pas tous arrondis au centime, ceux de la fonction le sont.)
  const cents = (v) => (v === null ? null : Math.round(v * 100) / 100);
  assert.deepEqual(fameck.indicators.map((i) => [i.id, cents(i.value_eur), cents(i.value_per_capita_eur)]), ref.indicators.map((i) => [i.id, i.value_eur, i.value_per_capita_eur]));
});

test("Affichage : chaque indicateur montré sur la fiche a un statut, des limites et des dates", () => {
  const app = fs.readFileSync(path.join(ROOT, "assets/js/app.js"), "utf8");
  const cartes = [...app.matchAll(/\{ id: "([a-z_]+)", key: "/g)].map((m) => m[1]);
  const calculs = [...app.matchAll(/addCalculation\("[^"]+", [^\n]*, "([a-z_]+)"\);/g)].map((m) => m[1]);
  const autres = [...app.matchAll(/appendIndicatorQuality\(article, "([a-z_]+)"/g)].map((m) => m[1]);
  const tableau = [...(app.match(/const HISTORY_ONLY_INDICATORS = \[([\s\S]*?)\];/) || ["", ""])[1].matchAll(/\["([a-z_]+)", "/g)].map((m) => m[1]);
  assert.equal(cartes.length, 10, "dix cartes d'indicateurs");
  assert.equal(calculs.length, 3, "trois ratios calculés");
  assert.deepEqual(autres, ["operating_gap"]);
  assert.equal(tableau.length, 4, "quatre colonnes sans carte");
  const affiches = [...cartes, ...calculs, ...autres, ...tableau];
  for (const id of affiches) assert.ok(lib.indicatorQuality(id, DATE), `${id} : métadonnées connues`);
  assert.match(app, /appendIndicatorQuality\(card, definition\.id, retrievedAt\)/, "chaque carte affiche le bloc");
  // Tous les indicateurs de la fiche sont couverts à l'écran, sauf le remboursement du capital, qui ne figure
  // que dans la fiche téléchargeable (JSON), où il porte aussi ses métadonnées.
  const nonAffiches = Object.keys(lib.INDICATOR_QUALITY).filter((id) => !affiches.includes(id));
  assert.deepEqual(nonAffiches, ["debt_repayment"]);
});
