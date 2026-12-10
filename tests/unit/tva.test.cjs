// Page « La TVA : ce que vous payez, où elle va » (demande de Lucas du 10/12/2026 : « Ajoute toute une section tva »).
// Chaque montant affiché vient du jeu data/indicators/tva.json, rapproché par scripts/tva.py du fichier XLSX de l'INSEE
// et de l'annexe « Voies et moyens » au PLF 2026 ; le calculateur ne fait que de l'arithmétique dans le navigateur.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const tva = require("../../assets/js/tva.js");

const root = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(root, f), "utf8");
const PAGE = "tva.html";
const JEU = "data/indicators/tva.json";
const j = JSON.parse(lire(JEU));
const espaces = (t) => t.replace(/[  ]/g, " ").replace(/&nbsp;/g, " ");
const fr1 = (x) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(1).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");

test("demande:section-tva — la page existe, au menu, au pied de page, au plan du site, sur la page 404 et au glossaire", () => {
  const h = lire(PAGE);
  assert.match(h, /<h1 id="page-title">La TVA : ce que vous payez, où elle va<\/h1>/);
  assert.match(h, /<a href="tva\.html" aria-current="page">TVA<\/a>/);
  for (const f of ["index.html", "commune.html", "taxe-fonciere.html", "dette.html", "depenses-publiques.html", "verifier.html", "en-savoir-plus.html", "a-propos.html"]) {
    assert.match(lire(f), /<a href="tva\.html">TVA<\/a>/, f + " : menu");
    assert.match(lire(f), /<li><a href="tva\.html">La TVA : ce que vous payez, où elle va<\/a><\/li>/, f + " : pied de page");
  }
  assert.ok(lire("sitemap.xml").includes("<loc>https://tuzilucas.github.io/Citoyen/tva.html</loc>"));
  assert.ok(lire("404.html").includes('href="/Citoyen/tva.html"'));
  const glossaire = lire("en-savoir-plus.html");
  for (const id of ["taxe-sur-la-valeur-ajoutee-tva", "tva-nette", "taux-de-tva", "credit-de-tva"]) assert.ok(glossaire.includes(`id="${id}"`), id);
  // Le compteur de visites et le lien vers la dépense publique (que devient l'argent).
  assert.match(h, /<p class="visit-counter" hidden>/);
  assert.match(h, /href="depenses-publiques\.html#mille-euros"/);
});

test("demande:section-tva — formule du calculateur : TVA comprise dans un prix = prix × taux ÷ (100 + taux)", () => {
  assert.equal(tva.tvaDansPrix(120, 20), 20);
  assert.equal(tva.tvaDansPrix(110, 10), 10);
  assert.ok(Math.abs(tva.tvaDansPrix(105.5, 5.5) - 5.5) < 1e-9);
  assert.ok(Math.abs(tva.tvaDansPrix(102.1, 2.1) - 2.1) < 1e-9);
  assert.equal(tva.tvaDansPrix(0, 20), 0);
});

test("demande:section-tva — saisie : vide = non renseigné (jamais zéro), montants français acceptés, erreurs claires", () => {
  assert.equal(tva.lireMontant(""), null);
  assert.equal(tva.lireMontant("   "), null);
  assert.equal(tva.lireMontant("1 250,50"), 1250.5);
  assert.equal(tva.lireMontant("400 €"), 400);
  assert.equal(tva.lireMontant("42.5"), 42.5);
  assert.ok(Number.isNaN(tva.lireMontant("-3")));
  assert.ok(Number.isNaN(tva.lireMontant("abc")));
  const L = (type, montant, taux) => ({ type, libelle: type, montant, taux });
  assert.match(tva.calculer([L("courses", null, 5.5)]).erreur, /au moins une dépense/);
  assert.match(tva.calculer([L("carburant", NaN, 20), L("courses", 100, 5.5)]).erreur, /montants en euros/);
  assert.match(tva.calculer([L("", 50, NaN)]).erreur, /type de chaque dépense/);
  // Type choisi sans montant : ligne ignorée ; type non choisi sans montant : aussi.
  const r = tva.calculer([L("courses", 211, 5.5), L("restaurant", 110, 10), L("carburant", 240, 20), L("presse", null, 2.1), L("", null, NaN)]);
  assert.ok(Math.abs(r.mois - (11 + 10 + 40)) < 1e-9);
  assert.ok(Math.abs(r.an - 61 * 12) < 1e-9);
  assert.deepEqual(r.detail.map((d) => [d.type, Math.round(d.tva * 100) / 100]), [["courses", 11], ["restaurant", 10], ["carburant", 40]]);
  assert.deepEqual(tva.partager(732, [45.9, 27.5, 24.7, 1.9]), [336, 201, 181, 14]);
  assert.equal(tva.euros(1234), "1 234 €");
});

test("demande:section-tva — choix par type de dépense : chaque type du jeu dans la liste, avec son taux officiel", () => {
  const h = lire(PAGE);
  const selects = [...h.matchAll(/<select id="tva-type-(\d+)" name="type">([\s\S]*?)<\/select>/g)];
  assert.equal(selects.length, 3, "trois lignes au départ");
  assert.deepEqual(selects.map((m) => [...m[2].matchAll(/<option value="([a-z-]+)"[^>]*selected/g)].map((o) => o[1])[0]), ["courses", "carburant", "restaurant"]);
  for (const [, , options] of selects) {
    const lues = [...options.matchAll(/<option value="([a-z-]+)" data-taux="([\d.]+)"(?: selected)?>([^<]+)<\/option>/g)].map((m) => [m[1], Number(m[2]), m[3]]);
    assert.deepEqual(lues.map((o) => o[0]).sort(), j.types_de_depense.map((t) => t.id).sort(), "tous les types");
    for (const [id, taux, texte] of lues) {
      const t = j.types_de_depense.find((x) => x.id === id);
      assert.equal(taux, t.taux, id);
      assert.equal(texte, `${t.libelle} (${String(t.taux).replace(".", ",")} %)`, id);
    }
    assert.match(options, /^<option value="" selected>|^<option value="">/, "choix vide en tête");
  }
  // Types demandés : carburant et énergie au taux normal, alimentation au taux réduit.
  const taux = Object.fromEntries(j.types_de_depense.map((t) => [t.id, t.taux]));
  assert.equal(taux.carburant, 20);
  assert.equal(taux.energie, 20);
  assert.equal(taux.courses, 5.5);
  assert.equal(taux.alcool, 20);
  // Chaque type est sourcé : document BOFiP consigné (identifiant, date, empreinte) ou annexe « Voies et moyens ».
  const docs = Object.fromEntries(j.sources.bofip.documents.map((d) => [d.numero, d]));
  for (const t of j.types_de_depense) {
    assert.ok(t.citation && t.reference, t.id);
    if (t.source !== "voies_et_moyens") {
      assert.ok(docs[t.source], t.id + " : document BOFiP");
      assert.match(docs[t.source].page_sha256, /^[0-9a-f]{64}$/);
      assert.ok(h.includes(`href="${docs[t.source].url}"`), t.id + " : lien vers le BOFiP");
    }
    assert.ok(espaces(h).includes(`« ${t.citation} »`), t.id + " : citation affichée");
  }
  assert.match(j.sources.bofip.licence.texte, /BOFiP-Impôts/);
  // Parts du partage reprises du jeu ; ajout et retrait de lignes ; rien n'est envoyé ni enregistré.
  const parts = [...h.matchAll(/<li data-part="([\d.]+)">/g)].map((m) => Number(m[1]));
  assert.deepEqual(parts, j.repartition.destinations.map((d) => d.part_pourcent));
  assert.match(h, /<button id="tva-ajouter" class="button button-secondary" type="button">\+ Ajouter une dépense<\/button>/);
  assert.equal((h.match(/<button class="tva-retirer" type="button" aria-label="Retirer la dépense \d">Retirer<\/button>/g) || []).length, 3);
  const code = lire("assets/js/tva.js");
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML/.test(code));
  assert.equal(tva.MAX_LIGNES, 30);
});

test("demande:section-tva — rapprochement machine complet avec les deux documents officiels", () => {
  const rc = j.raw_check;
  assert.equal(rc.machine_checked, true);
  assert.equal(rc.observations_compared, rc.comparisons.length);
  assert.equal(rc.observations_matching, rc.observations_compared);
  assert.ok(rc.comparisons.every((c) => c.concorde === true && c.valeur_du_site === c.valeur_du_fichier_arrondie));
  // Chaque valeur publiée est comparée : 31 années, 6 impôts, 7 lignes × 3 années du tableau officiel.
  assert.equal(j.serie_tva.valeurs.length, 31);
  assert.equal(rc.observations_compared, j.serie_tva.valeurs.length + j.impots_2025.length + j.repartition.tableau_officiel.length * 3);
  for (const s of ["insee", "voies_et_moyens"]) {
    assert.match(j.sources[s].file_sha256, /^[0-9a-f]{64}$/, s);
    assert.match(j.sources[s].url, /^https:\/\//, s);
  }
  const registre = JSON.parse(lire("data/sources.json")).sources;
  for (const [id, s] of [["insee-impots-annuels-1995-2025", "insee"], ["plf2026-voies-et-moyens-tome1", "voies_et_moyens"]]) {
    const r = registre.find((x) => x.source_id === id);
    assert.ok(r, id + " consignée au registre des sources");
    assert.equal(r.file_sha256, j.sources[s].file_sha256, id);
  }
  assert.ok(j.publication_approval.approved_on && j.publication_approval.basis.includes("Ajoute toute une section tva"));
});

test("demande:section-tva — cohérence du jeu : passage brute → nette → État, parts, calculs", () => {
  const t = Object.fromEntries(j.repartition.tableau_officiel.map((l) => [l.id, l.valeurs]));
  for (let k = 0; k < 3; k++) {
    const v = (id) => t[id][k].value_md_eur;
    assert.ok(Math.abs(v("brute") + v("remboursements") - v("nette")) <= 0.15, "brute − remboursements = nette (" + t.brute[k].annee + ")");
    assert.ok(Math.abs(v("nette") + v("securite-sociale") + v("collectivites") + v("audiovisuel") - v("etat")) <= 0.15, "nette − transferts = État");
    assert.equal(t.brute[k].nature, k === 0 ? "exécution" : "prévision");
  }
  const nette = t.nette[0].value_md_eur;
  for (const d of j.repartition.destinations) {
    assert.equal(d.part_pourcent, Math.round((d.value_md_eur / nette) * 1000) / 10, d.id);
    assert.equal(d.sur_100_eur, Math.round((d.value_md_eur / nette) * 100), d.id);
  }
  assert.equal(j.repartition.destinations.reduce((a, d) => a + d.sur_100_eur, 0), 100);
  const s = Object.fromEntries(j.serie_tva.valeurs.map((p) => [p.annee, p.valeur_du_fichier]));
  assert.equal(j.calculs.multiplication_depuis_debut.rapport, Math.round((s[2025] / s[1995]) * 100) / 100);
  assert.equal(j.calculs.evolution_depuis_2020_pourcent, Math.round((s[2025] / s[2020] - 1) * 1000) / 10);
  assert.deepEqual(j.serie_tva.valeurs.slice(-2).map((p) => p.statut), ["semi-définitif", "provisoire"]);
});

test("demande:section-tva — chaque valeur affichée vient du jeu, aucun montant sans marque", () => {
  const h = espaces(lire(PAGE));
  const imp = Object.fromEntries(j.impots_2025.map((a) => [a.id, a]));
  const serie = Object.fromEntries(j.serie_tva.valeurs.map((p) => [p.annee, p]));
  const dest = Object.fromEntries(j.repartition.destinations.map((d) => [d.id, d]));
  const tab = Object.fromEntries(j.repartition.tableau_officiel.map((l) => [l.id, l]));
  const attendu = (champ) => {
    let m;
    if ((m = champ.match(/^impots_2025\.([a-z-]+)$/))) return fr1(imp[m[1]].value_md_eur) + " Md€";
    if ((m = champ.match(/^serie_tva\.(\d{4})$/))) return fr1(serie[m[1]].value_md_eur) + " Md€";
    if ((m = champ.match(/^repartition\.([a-z-]+)\.sur_100_eur$/))) return "≈ " + dest[m[1]].sur_100_eur + " €";
    if ((m = champ.match(/^repartition\.([a-z-]+)\.part_pourcent$/))) return fr1(dest[m[1]].part_pourcent) + " %";
    if ((m = champ.match(/^repartition\.tableau\.remboursements\.(\d{4})\.valeur_absolue$/)))
      return fr1(Math.abs(tab.remboursements.valeurs.find((v) => v.annee === Number(m[1])).value_md_eur)) + " Md€";
    if ((m = champ.match(/^repartition\.tableau\.([a-z-]+)\.(\d{4})$/))) return fr1(tab[m[1]].valeurs.find((v) => v.annee === Number(m[2])).value_md_eur) + " Md€";
    if (champ === "repartition.somme_des_destinations_md_eur") return fr1(j.repartition.somme_des_destinations_md_eur) + " Md€";
    if (champ === "calculs.multiplication_depuis_debut.rapport") return String(j.calculs.multiplication_depuis_debut.rapport).replace(".", ",");
    if (champ === "calculs.evolution_depuis_2020_pourcent") return fr1(j.calculs.evolution_depuis_2020_pourcent) + " %";
    if (champ === "calculs.remboursements_sur_brute_pourcent") return fr1(j.calculs.remboursements_sur_brute_pourcent) + " %";
    if ((m = champ.match(/^taux\.([\d-]+)$/))) return String(Number(m[1].replace("-", "."))).replace(".", ",") + " %";
    if ((m = champ.match(/^types\.([a-z-]+)\.taux$/))) return String(j.types_de_depense.find((t) => t.id === m[1]).taux).replace(".", ",") + " %";
    throw new Error("champ inconnu : " + champ);
  };
  const marques = [...h.matchAll(/data-champ="([^"]+)">([^<]*)</g)];
  assert.ok(marques.length >= 6 + 11 + 31 + 8 + 21 + 4, "toutes les valeurs sont marquées : " + marques.length);
  for (const [, champ, texte] of marques) assert.equal(texte, attendu(champ), champ);
  // Les barres reprennent les montants affichés.
  for (const [, v, texte] of h.matchAll(/data-champ="[^"]+">([^<]*)<\/strong><span class="depenses-part"[^>]*>[^<]*<\/span><span class="depenses-barre" aria-hidden="true"><span data-valeur="([\d.]+)">/g))
    assert.ok(v.replace(/[≈ ]/g, "").startsWith(String(texte).replace(".", ",").replace(/,0$/, "")), v + " / " + texte);
  // Aucun montant en euros ou en pourcentage sans marque, hors exemples de calcul et taux expliqués en toutes lettres.
  const zone = h.slice(h.indexOf('<main id="contenu">'), h.indexOf('<div class="data-actions">'));
  const sansMarque = zone.replace(/<[^>]*data-champ="[^"]+"[^>]*>[^<]*</g, "<").replace(/<[^>]+>/g, " ");
  const permis = /^(100 €|120 €|20 €|20 %|10 %|5,5 %|2,1 %|13 %|1 000 €)$/;
  const montants = (sansMarque.match(/\d[\d ,]*\s?(€|Md€|%)/g) || []).map((m) => m.trim()).filter((m) => !permis.test(m));
  assert.deepEqual(montants, [], "montants non marqués");
});

test("demande:section-tva — sources datées et liées, nature des chiffres affichée, sans jugement", () => {
  const h = espaces(lire(PAGE));
  for (const u of [j.sources.insee.file_url, j.sources.insee.url, j.sources.voies_et_moyens.url]) assert.ok(h.includes(`href="${u.replace(/&/g, "&amp;")}"`) || h.includes(`href="${u}"`), u);
  assert.ok(h.includes('href="data/indicators/tva.json"'));
  assert.ok(h.includes("Source : Insee") || h.includes("Sources : Insee"));
  assert.ok(h.includes("fichier consulté le 10 décembre 2026"));
  assert.ok(h.includes(`${j.raw_check.observations_matching} valeurs sur ${j.raw_check.observations_compared} identiques`));
  assert.ok(h.includes("(exécution)") && h.includes("(prévision)"), "exécution et prévisions distinguées");
  assert.ok(h.includes("euros courants"), "unité : euros courants");
  const texte = h.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  assert.ok(!/\b(trop|gaspill\w*|excessi\w*|vrai|faux|injuste|scandal\w*)\b/i.test(texte), "aucun jugement");
});
