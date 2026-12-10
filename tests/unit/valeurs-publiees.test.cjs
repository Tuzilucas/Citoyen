// Plan d'action 90 jours, phase 1 (« vérifier les calculs et données », KPI « valeurs publiées contrôlées : 100 % »).
// Chaque montant ou pourcentage écrit en dur dans les pages (hors « La TVA » et « Dépenses publiques », dont chaque
// valeur est déjà marquée data-champ et rapprochée de son fichier par tva.test.cjs et depenses-publiques.test.cjs)
// est recensé ici avec sa source : un fichier de data/indicators/ (lui-même rapproché du fichier officiel), une
// règle publiée (BOFiP) ou un simple libellé. Un nombre ajouté ou modifié sans être recensé fait échouer le test.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const json = (f) => JSON.parse(lire("data/indicators/" + f + ".json"));
const dette = json("dette-publique-composition-2026-T2");
const reval = json("revalorisation-valeurs-locatives");
const tva = json("tva");

const fr = (x, d) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(x).replace(/[  ]/g, " ");
const sousSecteurs = (id) => dette.subsectors.find((s) => s.id === id);
const somme = dette.subsectors.reduce((t, s) => t + s.debt, 0);
const taux = (id) => tva.taux.find((t) => t.id === id || t.taux === id);
const revalo = (annee) => reval.observations.find((o) => String(o.year ?? o.annee ?? o.period).startsWith(String(annee)));

// Libellés : nombres qui ne sont pas des données (titre « Où vont 1 000 € », exemple de calcul, arrondi à l'euro).
const LIBELLE = "libellé";
// Valeurs attendues par page, dans l'ordre d'apparition : [texte affiché, valeur recalculée depuis la source].
const ATTENDU = {
  "dette.html": [
    [fr(sousSecteurs("etat").change_qoq, 1) + " Md€", "subsectors.etat.change_qoq"],
    [fr(dette.headline.gross_debt_change_qoq, 1) + " Md€", "headline.gross_debt_change_qoq"],
    [fr(Math.abs(sousSecteurs("apul").change_qoq), 1) + " Md€", "subsectors.apul.change_qoq (baisse)"],
    [fr(dette.headline.net_debt, 1) + " Md€", "headline.net_debt"],
    [fr(dette.headline.net_debt_change_qoq, 1) + " Md€", "headline.net_debt_change_qoq"],
    [fr(somme, 1) + " Md€", "somme des sous-secteurs"],
    [fr(Math.round((somme - dette.headline.gross_debt) * 10) / 10, 1) + " Md€", "écart d'arrondi"],
    [fr(dette.headline.gross_debt, 1) + " Md€", "headline.gross_debt"],
    ["1 000 €", LIBELLE]
  ],
  "index.html": [
    [fr(dette.headline.gross_debt, 1) + " Md€", "headline.gross_debt (bandeau, valeur avant chargement)"],
    [fr(dette.headline.debt_gdp_percent, 1) + " %", "headline.debt_gdp_percent"],
    ["1 000 €", LIBELLE]
  ],
  "en-savoir-plus.html": [
    ["1 000 €", LIBELLE],
    ...[2023, 2024, 2025, 2026].map((a) => ["+" + fr(revalo(a).percent, 1) + " %", "revalorisation " + a]),
    ...["20", "10", "5.5", "2.1"].map((t) => [fr(Number(t), t.includes(".") ? 1 : 0) + " %", "taux de TVA " + t]),
    ["120 €", LIBELLE], ["20 %", LIBELLE], ["20 €", LIBELLE],
    ["1 000 €", LIBELLE]
  ],
  "taxe-fonciere.html": [
    ["1 €", LIBELLE],
    // BOFiP, BOI-IF-AUT-40-20211220 (frais de gestion de la fiscalité directe locale), relu le 10/12/2026 :
    // dégrèvement 2 % + assiette 1 % ; 3,6 % + 4,4 % (collectivités) ; 3,6 % + 5,4 % (autres bénéficiaires).
    [fr(2 + 1, 0) + " %", "BOFiP : 2 % + 1 %"],
    [fr(3.6 + 4.4, 0) + " %", "BOFiP : 3,6 % + 4,4 %"],
    [fr(3.6 + 5.4, 0) + " %", "BOFiP : 3,6 % + 5,4 %"],
    ["1 000 €", LIBELLE]
  ],
  "commune.html": [["1 000 €", LIBELLE]],
  "a-propos.html": [["1 000 €", LIBELLE]],
  "verifier.html": [["1 000 €", LIBELLE]],
  "404.html": [["1 000 €", LIBELLE]]
};

// Texte visible de la page (sans scripts, styles, attributs), espaces insécables ramenés à des espaces.
function texte(html) {
  return html
    .replace(/<(script|style|title)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/[  ]/g, " ");
}
const NOMBRE = /(?<![\w/#.,-])\+?(\d{1,3}(?: \d{3})+|\d+)(?:,\d+)? ?(?:%|€|Md€)/g;

for (const [page, attendus] of Object.entries(ATTENDU)) {
  test("valeurs publiées contrôlées : " + page, () => {
    const trouves = (texte(lire(page)).match(NOMBRE) || []).map((m) => m.trim());
    assert.deepEqual(trouves, attendus.map(([t]) => t), page + " : chaque nombre affiché doit être recensé avec sa source");
  });
}

test("valeurs publiées contrôlées : toutes les pages publiées sont couvertes", () => {
  const pages = fs.readdirSync(racine).filter((f) => f.endsWith(".html") && !/^google[0-9a-f]+\.html$/.test(f));
  const couvertes = new Set([...Object.keys(ATTENDU), "tva.html", "depenses-publiques.html"]);
  assert.deepEqual(pages.filter((p) => !couvertes.has(p)), [], "page sans contrôle des valeurs");
  // Les fichiers sources des valeurs ci-dessus sont eux-mêmes rapprochés des fichiers officiels.
  assert.ok(dette.source.raw_check.comparisons.every((c) => c.concorde), "dette : chaque valeur concorde avec le fichier INSEE");
  assert.ok(tva.raw_check.machine_checked, "TVA : rapprochement machine");
  for (const a of [2023, 2024, 2025, 2026]) assert.ok(revalo(a) && Number.isFinite(revalo(a).percent), "revalorisation " + a);
});
