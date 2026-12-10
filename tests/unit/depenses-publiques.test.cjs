// Page « Où vont 1 000 € d'argent public » (demande de Lucas du 09/12/2026) : chaque montant affiché vient du jeu
// data/indicators/depenses-publiques-fonctions-2025.json, rapproché du tableau 3.301 de l'INSEE ; la source est datée
// et liée.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(root, f), "utf8");
const PAGE = "depenses-publiques.html";
const JEU = "data/indicators/depenses-publiques-fonctions-2025.json";
const espaces = (t) => t.replace(/[  ]/g, " ").replace(/&nbsp;/g, " ");
const fr1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");

test("demande:ou-vont-1000-euros — la page existe, au menu, au plan du site et au compteur", () => {
  assert.ok(fs.existsSync(path.join(root, PAGE)), PAGE);
  const h = lire(PAGE);
  assert.match(h, /<h1 id="page-title">Où vont 1&nbsp;000&nbsp;€ d’argent public<\/h1>/);
  assert.match(h, /<a href="depenses-publiques\.html" aria-current="page">Dépenses publiques<\/a>/);
  assert.ok(lire("sitemap.xml").includes("https://tuzilucas.github.io/Citoyen/depenses-publiques.html"));
  // Compteur : le total du compteur dédié couvre toutes les pages ; la page charge le script et porte le bloc.
  assert.match(h, /<script src="assets\/js\/compteur\.js" defer><\/script>/);
  assert.match(h, /<p class="visit-counter" hidden>/);
  assert.ok(lire("404.html").includes('href="/Citoyen/depenses-publiques.html"'));
  // Liens croisés : intérêts de la dette (échelle nationale) et taxe foncière (échelle locale).
  assert.match(h, /href="dette\.html#indicateur-dette"/);
  assert.match(h, /href="taxe-fonciere\.html#taxe-personnelle"/);
});

test("demande:ou-vont-1000-euros — la somme des fonctions retombe sur le total du fichier, regroupements recalculés", () => {
  const j = JSON.parse(lire(JEU));
  assert.equal(j.fonctions.length, 10, "dix fonctions COFOG");
  const somme = j.fonctions.reduce((a, f) => a + f.value_md_eur, 0);
  assert.ok(Math.abs(somme - j.total.value_md_eur) < 0.01, `somme ${somme} ≠ total ${j.total.value_md_eur}`);
  for (const f of j.fonctions) {
    const sous = f.sous_fonctions.reduce((a, s) => a + s.value_md_eur, 0);
    assert.ok(Math.abs(sous - f.value_md_eur) < 0.01, `${f.code} : sous-fonctions ${sous}`);
    assert.ok(f.libelle_officiel && f.libelle_simple, f.code);
  }
  const code = Object.fromEntries(j.fonctions.flatMap((f) => [[f.code, f.value_md_eur], ...f.sous_fonctions.map((s) => [s.code, s.value_md_eur])]));
  const lignes = j.calculs.sur_1000_eur.lignes;
  for (const l of lignes) {
    const md = l.codes_ajoutes.reduce((a, c) => a + code[c], 0) - l.codes_retires.reduce((a, c) => a + code[c], 0);
    assert.ok(Math.abs(md - l.value_md_eur) < 0.001, l.id);
    assert.equal(l.sur_1000_eur, Math.round((md / j.total.value_md_eur) * 1000), l.id);
  }
  // Les lignes couvrent toute la dépense, une seule fois.
  assert.ok(Math.abs(lignes.reduce((a, l) => a + l.value_md_eur, 0) - j.total.value_md_eur) < 0.01);
  assert.equal(j.calculs.sur_1000_eur.somme_des_lignes_arrondies, lignes.reduce((a, l) => a + l.sur_1000_eur, 0));
});

test("demande:ou-vont-1000-euros — rapprochement machine complet avec le fichier officiel", () => {
  const j = JSON.parse(lire(JEU));
  const rc = j.source.raw_check;
  assert.equal(rc.machine_checked, true);
  assert.match(rc.file_sha256, /^[0-9a-f]{64}$/);
  assert.equal(rc.file_sha256, j.source.file_sha256);
  const attendues = 1 + j.fonctions.reduce((a, f) => a + 1 + f.sous_fonctions.length, 0);
  assert.equal(rc.comparisons.length, attendues, "chaque valeur du jeu est comparée");
  assert.equal(rc.observations_compared, attendues);
  assert.equal(rc.observations_matching, attendues);
  assert.ok(rc.comparisons.every((c) => c.concorde === true && c.valeur_du_site === c.valeur_du_fichier_arrondie));
  const source = JSON.parse(lire("data/sources.json")).sources.find((s) => s.source_id === "insee-depenses-apu-fonctions-2025");
  assert.ok(source, "source consignée au registre");
  assert.equal(source.file_sha256, rc.file_sha256);
  assert.equal(source.download_or_api_url, j.source.file_url);
  assert.ok(j.source.publication_approval.approved_by && j.source.publication_approval.approved_on);
});

test("demande:ou-vont-1000-euros — chaque valeur affichée vient du jeu", () => {
  const j = JSON.parse(lire(JEU));
  const h = espaces(lire(PAGE));
  const lignes = Object.fromEntries(j.calculs.sur_1000_eur.lignes.map((l) => [l.id, l]));
  const fonctions = Object.fromEntries(j.fonctions.map((f) => [f.code, f]));
  const attendu = (champ) => {
    let m;
    if ((m = champ.match(/^calculs\.sur_1000_eur\.([a-z-]+)\.part_pourcent$/))) return fr1(lignes[m[1]].part_pourcent) + " %";
    if (champ === "calculs.sur_1000_eur.somme_des_lignes_arrondies") return String(j.calculs.sur_1000_eur.somme_des_lignes_arrondies);
    if ((m = champ.match(/^calculs\.sur_1000_eur\.([a-z-]+)$/))) return "≈ " + lignes[m[1]].sur_1000_eur + " €";
    if (champ === "total.value_md_eur") return fr1(j.total.value_md_eur) + " Md€";
    if (champ === "pib.depenses_pourcent_pib") return fr1(j.pib.depenses_pourcent_pib) + " %";
    if ((m = champ.match(/^fonctions\.(GF\d\d)\.value_md_eur$/))) return fr1(fonctions[m[1]].value_md_eur) + " Md€";
    if ((m = champ.match(/^fonctions\.(GF\d\d)\.sous_fonctions\.(GF\d{4})\.value_md_eur$/)))
      return fr1(fonctions[m[1]].sous_fonctions.find((s) => s.code === m[2]).value_md_eur) + " Md€";
    throw new Error("champ inconnu : " + champ);
  };
  const marques = [...h.matchAll(/data-champ="([^"]+)">([^<]*)</g)];
  assert.ok(marques.length >= 12 + 12 + 10 + 30, "toutes les valeurs sont marquées : " + marques.length);
  for (const [, champ, texte] of marques) assert.equal(texte, attendu(champ), champ);
  // Toutes les lignes du jeu sont affichées, dans l'ordre, et la barre reprend le même montant.
  const liste = h.slice(h.indexOf('<ul class="depenses-liste"'), h.indexOf("</ul>", h.indexOf('<ul class="depenses-liste"')));
  assert.deepEqual([...liste.matchAll(/data-champ="calculs\.sur_1000_eur\.([a-z-]+)"/g)].map((m) => m[1]), j.calculs.sur_1000_eur.lignes.map((l) => l.id));
  assert.deepEqual([...liste.matchAll(/data-valeur="(\d+)"/g)].map((m) => Number(m[1])), j.calculs.sur_1000_eur.lignes.map((l) => l.sur_1000_eur));
  // Aucun montant en euros sans marque dans la réponse, la liste et les détails.
  const zone = h.slice(h.indexOf('<section id="mille-euros"'), h.indexOf('<div class="data-actions">')) + h.slice(h.indexOf('<section id="liens-depenses"'), h.indexOf("</main>"));
  const sansMarque = zone.replace(/<[^>]*data-champ="[^"]+"[^>]*>[^<]*</g, "<").replace(/<[^>]+>/g, " ");
  const montants = (sansMarque.match(/\d[\d ,]*\s?(€|Md€|%)/g) || []).filter((m) => !/^1 000 €$/.test(m.trim()));
  assert.deepEqual(montants, [], "montants non marqués");
  // La phrase de réponse en haut de page.
  assert.match(h, /Sur 1 000 € de dépense publique en 2025, <strong class="depenses-montant" data-champ="calculs\.sur_1000_eur\.retraites">≈ \d+ €<\/strong> vont à la vieillesse/);
});

test("demande:ou-vont-1000-euros — source datée, liée, licence et statut affichés, sans jugement", () => {
  const j = JSON.parse(lire(JEU));
  const h = espaces(lire(PAGE));
  assert.ok(h.includes(`href="${j.source.file_url}"`), "fichier officiel lié");
  assert.ok(h.includes(`href="${j.source.url}"`), "page officielle liée");
  assert.ok(h.includes('href="data/indicators/depenses-publiques-fonctions-2025.json"'), "jeu du site lié");
  assert.ok(h.includes("Source : Insee, comptes nationaux annuels (base 2020)"), "mention de la licence");
  assert.ok(h.includes("publié le 3 décembre 2026 ; fichier consulté le 9 décembre 2026"), "dates");
  assert.equal(j.source.publication_date, "2026-12-03");
  assert.equal(j.source.retrieved_on, "2026-12-09");
  assert.ok(h.includes("rapprochée du fichier officiel le 9 décembre 2026"), "statut affiché");
  assert.ok(h.includes(`${j.source.raw_check.observations_matching} valeurs sur ${j.source.raw_check.observations_compared} identiques`));
  const texte = h.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  assert.ok(!/\b(trop|gaspill\w*|excessi\w*|vrai|faux|exacte)\b/i.test(texte), "aucun jugement");
});
