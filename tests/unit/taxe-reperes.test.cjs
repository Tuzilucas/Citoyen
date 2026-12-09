// Repères de la page « Ma taxe foncière » : décomposition de la hausse (revalorisation nationale, taux votés,
// reste), position du taux de la commune parmi d'autres communes, répartition proportionnelle de la cotisation
// « Commune » selon les dépenses de la commune (OFGL). Valeurs de Fameck relevées sur les API le 09/12/2026.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const lib = require("../../assets/js/citoyen-lib.js");
const t = require("../../assets/js/taxe-fonciere.js");

const racine = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const sp = (x) => (typeof x === "string" ? x.replace(/[\u202f\u00a0]/g, " ") : x);
const texte = (lines) => lines.map((l) => l.text).join("\n").replace(/[  ]/g, " ");

// Historique réel de Fameck (fiscalité locale des particuliers, exercices 2021 à 2025).
const HISTORIQUE = [
  { exercice: "2025", insee_com: "57206", e12vote: 27.85, e32vote: 5, taux_plein_teom: 9.67, taux_global_tfb: 33.4 },
  { exercice: "2024", insee_com: "57206", e12vote: 27.85, e32vote: 5, taux_plein_teom: 9.67, taux_global_tfb: 33.38 },
  { exercice: "2023", insee_com: "57206", e12vote: 27.85, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 30.46 },
  { exercice: "2022", insee_com: "57206", e12vote: 26.35, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 28.91 },
  { exercice: "2021", insee_com: "57206", e12vote: 26.35, e32vote: 2.06, taux_plein_teom: 9.67, taux_global_tfb: 28.89 }
];
const RATES = lib.readTaux({ ...HISTORIQUE[0], e52: 0.111, e52ggemapi: 0.441, e22: 0 });
const HISTORY = lib.readTauxHistory(HISTORIQUE, "57206");
// Avis 2026 de Lucas à Fameck (exemple réel transmis le 09/12/2026).
const AVIS_FAMECK = { year: "2026", total: "938", base: "1858", communeAmount: "555", epciAmount: "93", teom: "212", tseAmount: "2", gemapiAmount: "6", frais: "38", previous: "875" };

test("Revalorisation : la copie du site est identique au fichier de données sourcé, sans année non consignée", () => {
  const data = JSON.parse(lire("data/indicators/revalorisation-valeurs-locatives.json"));
  const fichier = Object.fromEntries(data.observations.map((o) => [String(o.year), o.percent]));
  assert.deepEqual(lib.REVALORISATION, fichier);
  assert.deepEqual(Object.keys(fichier).sort(), ["2023", "2024", "2025", "2026"]);
  for (const o of data.observations) {
    assert.ok(o.sources.length >= 1, `${o.year} : source`);
    for (const s of o.sources) {
      assert.match(s.url, /^https:\/\/www\.(impots\.gouv\.fr|collectivites-locales\.gouv\.fr)\//, `${o.year} : source officielle`);
      assert.match(s.consulted_on, /^\d{4}-\d{2}-\d{2}$/);
    }
    assert.ok(o.official_wording.includes(String(o.percent).replace(".", ",")), `${o.year} : citation conforme au chiffre`);
  }
  const registre = JSON.parse(lire("data/sources.json")).sources.find((s) => s.source_id === "revalorisation-valeurs-locatives");
  assert.ok(registre, "source consignée dans le registre");
  assert.deepEqual(registre.available_vintages, ["2023", "2024", "2025", "2026"]);
});

test("Historique des taux : un exercice par ligne, du plus ancien au plus récent, autre commune écartée, null conservé", () => {
  assert.deepEqual(HISTORY.map((h) => h.year), ["2021", "2022", "2023", "2024", "2025"]);
  assert.equal(HISTORY[0].commune, 26.35);
  const h = lib.readTauxHistory([...HISTORIQUE, { exercice: "2025", insee_com: "57206", e12vote: 99 }, { exercice: "2020", insee_com: "01001", e12vote: 10 }, { exercice: "2019", insee_com: "57206", e12vote: null }], "57206");
  assert.equal(h.find((x) => x.year === "2025").commune, 27.85, "premier enregistrement gardé, doublon ignoré");
  assert.equal(h.find((x) => x.year === "2020"), undefined, "autre commune écartée");
  assert.equal(h.find((x) => x.year === "2019").commune, null, "taux absent : null, pas 0");
  assert.equal(lib.buildTauxParams("57206").get("limit"), "10");
  assert.equal(sp(t.rateStepsText(t.rateSteps(HISTORY, "commune"))), "26,35 % en 2021 et 2022, puis 27,85 % depuis 2023");
  assert.equal(sp(t.rateStepsText(t.rateSteps(HISTORY, "interco"))), "2,06 % de 2021 à 2023, puis 5,00 % depuis 2024");
  assert.equal(sp(t.rateStepsText(t.rateSteps(HISTORY, "teom"))), "9,67 % de 2021 à 2025, sans changement");
  assert.equal(t.rateStepsText([]), null);
});

test("Pourquoi l'impôt change (Fameck, avis 2026) : revalorisation 0,8 %, taux communal tiré de l'avis, reste non attribué", () => {
  const r = t.calculate(AVIS_FAMECK, RATES);
  const ch = t.explainChange(r, HISTORY, lib.REVALORISATION);
  assert.equal(ch.status, "decompose");
  assert.equal(ch.delta, 63);
  near(ch.reval, 875 * 0.008);
  const commune = ch.rates.find((x) => x.key === "commune");
  assert.equal(commune.from, "avis");
  near(commune.after, 555 / 1858 * 100);
  near(commune.effect, 1858 * (555 / 1858 * 100 - 27.85) / 100 * 1.03);
  const interco = ch.rates.find((x) => x.key === "interco");
  assert.equal(interco.changed, false, "93 ÷ 1 858 = 5,005 % : écart dans l'arrondi de l'avis");
  assert.equal(ch.rates.find((x) => x.key === "teom").after, null, "taux 2026 non publié : non chiffré");
  near(ch.rest, 63 - 7 - commune.effect);
  const s = texte(t.changeLines(ch));
  assert.match(s, /Votre impôt passe de 875 € à 938 € : \+63 € \(\+7,2 %\)/);
  assert.match(s, /≈ \+7 € : revalorisation forfaitaire des valeurs locatives \(\+0,8 % en 2026\)/);
  assert.match(s, /≈ \+39 € : hausse du taux de la commune : 27,85 % en 2025 \(DGFiP\), 29,87 % \(2026, d’après votre avis/);
  assert.match(s, /sans changement notable entre 2025 et 2026 : intercommunalité \(5,00 %\)/);
  assert.match(s, /≈ \+17 € : non attribué ici.*ordures ménagères \(2026 non publié par la DGFiP\)/);
});

test("Pourquoi l'impôt change : taux publiés des deux années, base absente, année sans source", () => {
  // Avis 2024 : taux de l'intercommunalité passé de 2,06 % à 5,00 % (publiés), revalorisation 3,9 %.
  const r = t.calculate({ year: "2024", total: "900", base: "1800", previous: "820" }, RATES);
  const ch = t.explainChange(r, HISTORY, lib.REVALORISATION);
  near(ch.reval, 820 * 0.039);
  const interco = ch.rates.find((x) => x.key === "interco");
  assert.equal(interco.from, "dgfip");
  near(interco.effect, 1800 * (5 - 2.06) / 100 * 1.03);
  assert.equal(ch.rates.find((x) => x.key === "commune").changed, false);
  // Sans base : le changement de taux est dit, sans montant inventé.
  const sansBase = t.explainChange(t.calculate({ year: "2024", total: "900", previous: "820" }, RATES), HISTORY, lib.REVALORISATION);
  assert.equal(sansBase.rates.find((x) => x.key === "interco").effect, null);
  assert.equal(sansBase.needsBase, true);
  assert.match(texte(t.changeLines(sansBase)), /Hausse du taux de l’intercommunalité : 2,06 % en 2023 \(DGFiP\), 5,00 % \(2024, DGFiP\)\./);
  assert.match(texte(t.changeLines(sansBase)), /Ajoutez la « Base »/);
  // Année sans pourcentage consigné : aucune décomposition, aucune valeur supposée.
  const ancien = t.explainChange(t.calculate({ year: "2022", total: "900", previous: "820" }, RATES), HISTORY, lib.REVALORISATION);
  assert.equal(ancien.status, "coefficient-inconnu");
  assert.equal(ancien.reval, undefined);
  assert.match(texte(t.changeLines(ancien)), /Décomposition impossible pour un avis 2022.*2023, 2024, 2025, 2026\). Aucune valeur n’est supposée/);
  // Sans montant de l'an dernier : rien à décomposer.
  assert.equal(t.explainChange(t.calculate({ year: "2026", total: "900" }, RATES), HISTORY, lib.REVALORISATION), null);
});

test("Position dans une distribution : agrégats lus, tranches recoupées avec l'effectif, phrase en dixièmes", () => {
  const p = lib.buildRepartitionParams("e12vote", 'dep="57" and exercice="2025"', 27.85);
  assert.match(p.stats.get("select"), /count\(\*\) as n, min\(e12vote\).*median\(e12vote\)/);
  assert.equal(p.tranches.get("group_by"), "range(e12vote, *, 27.85, 27.8500010, *) as tranche");
  assert.match(p.tranches.get("where"), /e12vote is not null$/);
  assert.throws(() => lib.buildRepartitionParams("e12vote; drop", "x", 1));
  assert.throws(() => lib.buildRepartitionParams("e12vote", "x", null));
  // Réponses réelles (Moselle, 2025, 09/12/2026).
  const stats = { results: [{ n: 725, mini: 9.53, maxi: 65.62, mediane: 26.113333333333333 }] };
  const tranches = { results: [{ tranche: "[*, 27.85[", n: 489 }, { tranche: "[27.85, 27.850001[", n: 1 }, { tranche: "[27.850001, *[", n: 235 }] };
  const rep = lib.readRepartition(stats, tranches);
  assert.deepEqual([rep.n, rep.below, rep.equal, rep.above, rep.min, rep.max], [725, 489, 1, 235, 9.53, 65.62]);
  assert.equal(lib.readRepartition(stats, { results: [{ tranche: "[*, 27.85[", n: 489 }] }), null, "tranches incomplètes : rien n'est affiché");
  assert.equal(lib.readRepartition(null, tranches), null);
  assert.deepEqual(t.situer(rep), { side: "haut", tenths: 7, text: "plus élevé que celui d’environ 7 communes sur 10" });
  const strate = { n: 561, below: 43, equal: 1, above: 517, min: 10, max: 72.81, median: 42.18 };
  assert.equal(t.situer(strate).side, "bas");
  assert.equal(t.situer(strate).tenths, 9);
  assert.equal(t.situer({ n: 10, below: 5, equal: 0, above: 5 }).side, "milieu");
  assert.equal(t.situer({ n: 100, below: 99, equal: 1, above: 0 }).text, "plus élevé que celui de presque toutes les communes");
  assert.equal(t.situer({ n: 1, below: 0, equal: 1, above: 0 }), null);
  const phrase = t.compareText({ subject: "Le taux de la commune en 2025", value: 27.85, scope: "du département (Moselle)", rep });
  assert.equal(phrase.replace(/[  ]/g, " "), "Le taux de la commune en 2025 (27,85 %) est plus élevé que celui d’environ 7 communes sur 10 du département (Moselle) : 489 sur 725 ont un taux plus bas. Médiane : 26,11 % ; de 9,53 % à 65,62 %.");
  assert.match(sp(t.compareText({ subject: "S", value: 27.85, scope: "de même taille", rep: strate })), /plus bas que celui d’environ 9 communes sur 10 de même taille : 517 sur 561 ont un taux plus haut/);
});

test("Dépenses de la commune (OFGL) : sept postes du dernier exercice, parts, répartition proportionnelle de 555 €", () => {
  const p = lib.buildDepensesParams("57206");
  assert.match(p.get("where"), /com_code="57206" AND type_de_budget="Budget principal" AND agregat in \(/);
  for (const [, agregat] of lib.DEPENSES_POSTES) assert.ok(p.get("where").includes('"' + agregat + '"'), agregat);
  assert.ok(p.get("where").includes('"Dépenses totales"'));
  // Lignes réelles de Fameck, exercice 2025 (et une ligne 2024 qui doit être ignorée).
  const rows = [
    ["Achats et charges externes", 2917650.88], ["Autres dépenses de fonctionnement", 327514.749999998], ["Charges financières", 197547.52],
    ["Dépenses d'intervention", 1716898.93], ["Dépenses d'investissement hors remb", 2445110.34], ["Dépenses totales", 15153453.36],
    ["Frais de personnel", 6630096.66], ["Remboursements d'emprunts hors GAD", 918634.28]
  ].map(([agregat, montant]) => ({ exer: "2025", agregat, montant })).concat([{ exer: "2024", agregat: "Frais de personnel", montant: 6825280.72 }]);
  const d = lib.readDepenses(rows);
  assert.equal(d.year, "2025");
  assert.equal(d.complete, true);
  near(d.postes.reduce((s, x) => s + x.share, 0), 100);
  near(d.postes.find((x) => x.key === "personnel").share, 6630096.66 / 15153453.36 * 100, 1e-6);
  const split = t.shareCommune(555, d);
  assert.equal(split.postes[0].key, "personnel", "postes triés par part décroissante");
  near(split.postes[0].euros, 555 * 6630096.66 / 15153453.36);
  near(split.postes.reduce((s, x) => s + x.euros, 0), 555);
  assert.equal(t.shareCommune(null, d).postes[0].euros, null, "sans montant : parts seulement");
  // Poste absent ou total incohérent : aucune part affichée.
  const incomplet = lib.readDepenses(rows.filter((r) => r.agregat !== "Charges financières"));
  assert.equal(incomplet.complete, false);
  assert.deepEqual(incomplet.missing, ["Charges financières"]);
  assert.equal(t.shareCommune(555, incomplet), null);
  const incoherent = lib.readDepenses(rows.map((r) => (r.agregat === "Dépenses totales" ? { ...r, montant: 20000000 } : r)));
  assert.equal(incoherent.complete, false);
  assert.equal(lib.readDepenses([]), null);
});

test("Repères : aucun verdict, la répartition est dite proportionnelle, la source OFGL est citée mot pour mot", () => {
  const source = lire("assets/js/taxe-fonciere.js");
  const verdict = /\b(trop cher|trop élevé|excessi\w*|abusi\w*|mauvaise gestion|bonne gestion|vrai|faux|exacte|inexacte)\b/i;
  assert.ok(!verdict.test(source), (source.match(verdict) || [""])[0]);
  assert.match(source, /Approximation proportionnelle : l’impôt n’est affecté à aucune dépense précise/);
  assert.match(source, /Source : calcul OFGL - source DGFiP/);
  assert.match(source, /Budget principal de " \+ nom \+ ", exercice " \+ split\.year/);
  assert.match(source, /Un taux plus élevé ne veut pas dire un impôt plus élevé/);
  const ch = t.explainChange(t.calculate(AVIS_FAMECK, RATES), HISTORY, lib.REVALORISATION);
  assert.ok(!verdict.test(texte(t.changeLines(ch))));
  // Le grand tableau des taux est replié ; l'outil reste avant lui.
  const html = lire("taxe-fonciere.html");
  assert.match(html, /<details class="municipal-source-note taux-details">\s*<summary>[^<]+<\/summary>\s*<div id="taux-content"/);
});
