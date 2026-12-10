// Comparateur « Ce qui se dit, ce que disent les chiffres » (mission 1) : fonctions pures, découpage du fichier DILA,
// cohérence des thèmes et du jeu de discours publié.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decoupeurTableauJson, compterFichier } from "../../scripts/discours-dila.mjs";

const require = createRequire(import.meta.url);
const L = require("../../assets/js/citoyen-lib.js");
const ROOT = new URL("../../", import.meta.url).pathname;
const lireJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

test("trimestreDe : trimestre de la date de prononciation, null si invalide", () => {
  assert.equal(L.trimestreDe("2026-01-01"), "2026-T1");
  assert.equal(L.trimestreDe("2026-03-31"), "2026-T1");
  assert.equal(L.trimestreDe("2026-04-01"), "2026-T2");
  assert.equal(L.trimestreDe("2026-12-07"), "2026-T4");
  for (const v of [null, "", "2026", "2026-13-01", "2026-00-10", "07/12/2026"]) assert.equal(L.trimestreDe(v), null, String(v));
});

test("motsInterdits : repère les jugements, y compris accentués et au pluriel, pas les mots qui les contiennent", () => {
  assert.deepEqual(L.motsInterdits("Ce chiffre est FAUX."), ["faux"]);
  assert.deepEqual(L.motsInterdits("Des chiffres exagérés et des mensonges"), ["mensonge", "exagere"]);
  assert.deepEqual(L.motsInterdits("La dette a vraiment augmenté ; la donnée est provisoire."), []);
  assert.deepEqual(L.motsInterdits("Le chiffre cité correspond à la donnée officielle (à l'arrondi près)."), []);
});

test("Statuts de comparaison : six statuts, aucun « vrai » ni « faux »", () => {
  assert.deepEqual(Object.keys(L.STATUTS_COMPARAISON), ["concorde", "ecart", "sous_reserve", "non_comparable", "pas_encore_mesurable", "prevision"]);
  for (const libelle of Object.values(L.STATUTS_COMPARAISON)) assert.deepEqual(L.motsInterdits(libelle), [], libelle);
});

const THEMES = [{ id: "dette", descripteurs: ["Dette publique", "Endettement"] }, { id: "impots", descripteurs: ["TVA"] }];
const N = (date, titre, descripteurs, type_emetteur = "Gouvernement") => ({ prononciation: date, titre, descripteurs, type_emetteur, mise_a_jour: date });

test("compteurDiscours : une notice compte une fois par thème ; total du trimestre ; doublon probable signalé", () => {
  const c = L.compteurDiscours(THEMES);
  c.ajouter(N("2026-01-05", "A", ["Dette publique", "Endettement"]));
  c.ajouter(N("2026-02-05", "B", ["TVA", "Dette publique"], "Président de la République"));
  c.ajouter(N("2026-02-05", "b ", ["TVA"]));
  c.ajouter(N("2026-04-01", "C", ["Sport"]));
  c.ajouter(N(null, "D", ["Dette publique"]));
  c.ajouter(N("2026-05-01", "E", null, "NULL"));
  const r = c.resultat();
  assert.equal(r.notices_lues, 6);
  assert.equal(r.notices_sans_date, 1);
  assert.equal(r.mise_a_jour_la_plus_recente, "2026-05-01");
  assert.deepEqual(r.trimestres.map((t) => t.trimestre), ["2026-T1", "2026-T2"]);
  const t1 = r.trimestres[0];
  assert.equal(t1.total, 3);
  assert.equal(t1.doublons_probables, 1);
  assert.equal(t1.themes.dette.notices, 2);
  assert.deepEqual(t1.themes.dette.emetteurs, { Gouvernement: 1, "Président de la République": 1 });
  assert.equal(t1.themes.impots.notices, 2);
  assert.equal(t1.themes.impots.doublons_probables, 1);
  assert.equal(r.trimestres[1].total, 2);
  assert.deepEqual(r.trimestres[1].themes, {});
});

test("serieDiscours : part du total, seuil des petits nombres, trimestre en cours incomplet, zéro explicite", () => {
  const c = L.compteurDiscours(THEMES);
  for (let i = 0; i < 12; i++) c.ajouter(N("2026-01-0" + ((i % 9) + 1), "T" + i, ["Dette publique"]));
  for (let i = 0; i < 8; i++) c.ajouter(N("2026-01-1" + i, "U" + i, ["Sport"]));
  c.ajouter(N("2026-04-02", "V", ["TVA"]));
  const s = L.serieDiscours(c.resultat(), "dette", "2026-T2");
  assert.deepEqual(s[0], { trimestre: "2026-T1", notices: 12, total: 20, part_pourcent: 60, trop_peu: false, incomplet: false });
  assert.deepEqual(s[1], { trimestre: "2026-T2", notices: 0, total: 1, part_pourcent: 0, trop_peu: true, incomplet: true });
});

test("decoupeurTableauJson : objets coupés entre deux morceaux, accolades et guillemets dans les chaînes", () => {
  const objets = [];
  const coupe = decoupeurTableauJson((t) => objets.push(JSON.parse(t)));
  const texte = JSON.stringify([{ a: "x { y", b: { c: "\"}\"" } }, { d: "é\\\\" }, { e: [1, { f: 2 }] }], null, 4);
  for (let i = 0; i < texte.length; i += 7) coupe(texte.slice(i, i + 7));
  assert.deepEqual(objets, [{ a: "x { y", b: { c: "\"}\"" } }, { d: "é\\\\" }, { e: [1, { f: 2 }] }]);
});

test("compterFichier : même résultat et même empreinte sur deux lectures ; caractères accentués intacts", async () => {
  const dossier = mkdtempSync(join(tmpdir(), "dila-test-"));
  const chemin = join(dossier, "vp.json");
  const notices = [];
  for (let i = 0; i < 3000; i++) notices.push(N("2025-0" + ((i % 9) + 1) + "-15", "Déclaration é è à ç n° " + i, i % 3 ? ["Dette publique"] : ["Fiscalité"]));
  writeFileSync(chemin, JSON.stringify(notices, null, 4));
  const titres = [];
  const a = await compterFichier(chemin, THEMES, (n) => titres.push(n.titre));
  const b = await compterFichier(chemin, THEMES);
  assert.equal(a.erreurs, 0);
  assert.equal(a.comptage.notices_lues, 3000);
  assert.deepEqual(a, b);
  assert.ok(titres.every((t) => t.startsWith("Déclaration é è à ç n° ")));
});

test("themes.json : chaque thème a des descripteurs, une justification et des indicateurs existants", () => {
  const conf = lireJson("data/comparateur/themes.json");
  assert.ok(conf.version && conf.statut && conf.limites.length);
  const ids = new Set();
  for (const t of conf.themes) {
    assert.ok(!ids.has(t.id), "thème en double : " + t.id);
    ids.add(t.id);
    assert.ok(t.libelle && t.justification && t.descripteurs.length, t.id);
    assert.equal(new Set(t.descripteurs).size, t.descripteurs.length, t.id + " : descripteur en double");
    for (const ind of t.indicateurs) assert.ok(existsSync(join(ROOT, ind)), t.id + " : indicateur absent " + ind);
    assert.deepEqual(L.motsInterdits(t.justification + " " + t.libelle), [], t.id);
  }
});

test("discours.json : cohérent avec themes.json, sources et licence présentes, comptes plausibles", () => {
  const conf = lireJson("data/comparateur/themes.json");
  const jeu = lireJson("data/comparateur/discours.json");
  assert.equal(jeu.themes_version, conf.version, "relancer scripts/discours-dila.mjs après un changement de themes.json");
  assert.match(jeu.source.file_sha256, /^[0-9a-f]{64}$/);
  assert.match(jeu.source.file_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(jeu.source.license, /Licence Ouverte v2\.0/);
  const c = jeu.comptage;
  assert.ok(c.notices_lues > 100000, "fonds complet attendu");
  const trimestres = c.trimestres.map((t) => t.trimestre);
  assert.deepEqual(trimestres, [...trimestres].sort());
  for (const t of c.trimestres) {
    for (const [id, v] of Object.entries(t.themes)) {
      assert.ok(conf.themes.some((x) => x.id === id), "thème inconnu " + id);
      assert.ok(v.notices <= t.total);
      assert.equal(Object.values(v.emetteurs).reduce((s, n) => s + n, 0), v.notices, t.trimestre + " " + id);
    }
  }
});
