// Sentinelle des sources (scripts/sentinelle.mjs) : réponses simulées, aucun accès réseau dans ces tests.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CODE,
  CONTROLES,
  empreinteSha256,
  executer,
  lireMetadonneesOds,
  lireMillesimeCog,
  nouvelEtat,
  rapportMarkdown
} from "../../scripts/sentinelle.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const lire = (f) => readFileSync(join(root, f), "utf8");
const json = (f) => JSON.parse(lire(f));
const lib = createRequire(import.meta.url)(join(root, "assets/js/citoyen-lib.js"));

const XLSX = Buffer.from("contenu simulé du XLSX");
const META = (modified, data_processed) => ({ metas: { default: { modified, data_processed, metadata_processed: "2026-12-09T02:21:49Z" } } });
const COG_HTML = "<p>Millésime 2026&nbsp;: …</p><p>Millésime 2025&nbsp;: …</p><p>Millésime 2019</p>";

// Réponses simulées par adresse : objet { status, corps } ou fonction qui lève (panne réseau).
function fauxFetch(table) {
  const appels = [];
  const fn = async (url) => {
    appels.push(url);
    const r = table[url];
    if (r === undefined) throw new TypeError(`fetch failed (adresse non simulée : ${url})`);
    if (typeof r === "function") return r();
    const corps = r.corps;
    return {
      status: r.status ?? 200,
      ok: (r.status ?? 200) >= 200 && (r.status ?? 200) < 300,
      arrayBuffer: async () => (Buffer.isBuffer(corps) ? corps : Buffer.from(String(corps))),
      json: async () => (typeof corps === "string" ? JSON.parse(corps) : corps),
      text: async () => (typeof corps === "string" ? corps : JSON.stringify(corps))
    };
  };
  fn.appels = appels;
  return fn;
}

const url = (id) => CONTROLES.find((c) => c.id === id).url;

function tableDeBase() {
  return {
    [url("insee-dette-xlsx")]: { corps: XLSX },
    [url("ofgl-base-communes")]: { corps: META("2026-07-29T07:17:27Z", "2026-09-05T17:53:08Z") },
    [url("dgfip-comptes-individuels-2025")]: { corps: META("2026-09-24T12:47:20Z", "2026-09-24T12:47:20Z") },
    [url("dgfip-comptes-individuels-2026")]: { status: 404, corps: { error_code: "NotFound" } },
    [url("dgfip-fiscalite-locale-des-particuliers")]: { corps: META("2026-05-21T15:52:39Z", "2026-05-21T15:52:39Z") },
    [url("insee-cog-millesime")]: { corps: COG_HTML }
  };
}

function etatDeBase() {
  return {
    etabli_le: "2026-12-09",
    controles: {
      "insee-dette-xlsx": { valeur: empreinteSha256(XLSX) },
      "ofgl-base-communes": { valeur: { modified: "2026-07-29T07:17:27Z", data_processed: "2026-09-05T17:53:08Z" } },
      "dgfip-comptes-individuels-2025": { valeur: { data_processed: "2026-09-24T12:47:20Z", modified: "2026-09-24T12:47:20Z" } },
      "dgfip-comptes-individuels-2026": { valeur: false },
      "dgfip-fiscalite-locale-des-particuliers": { valeur: { modified: "2026-05-21T15:52:39Z", data_processed: "2026-05-21T15:52:39Z" } },
      "insee-cog-millesime": { valeur: 2026 }
    }
  };
}

const opts = (fetchFn) => ({ fetchFn, delaiMs: 0 });

test("Rien de nouveau : code 0, tous les contrôles inchangés (ordre des clés indifférent)", async () => {
  const f = fauxFetch(tableDeBase());
  const b = await executer(etatDeBase(), opts(f));
  assert.equal(b.code, CODE.RIEN);
  assert.equal(b.code, 0);
  assert.deepEqual(b.resultats.map((r) => r.statut), CONTROLES.map(() => "inchange"));
  assert.equal(f.appels.length, CONTROLES.length);
  assert.match(rapportMarkdown(b), /rien de nouveau/);
});

test("Nouvelle version du XLSX INSEE : empreinte différente → changement (code 10)", async () => {
  const t = tableDeBase();
  t[url("insee-dette-xlsx")] = { corps: Buffer.from("XLSX révisé T3 2026") };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.CHANGEMENT);
  assert.equal(b.code, 10);
  const r = b.resultats.find((x) => x.controle.id === "insee-dette-xlsx");
  assert.equal(r.statut, "change");
  assert.equal(r.observe, empreinteSha256(Buffer.from("XLSX révisé T3 2026")));
  const md = rapportMarkdown(b);
  assert.match(md, /changement détecté/);
  assert.match(md, /mise-a-jour-donnees/);
  assert.match(md, /ne modifie et ne publie aucune donnée/);
});

test("Jeu OFGL ou DGFiP modifié → changement ; « metadata_processed » seul ne compte pas", async () => {
  const t = tableDeBase();
  const m = META("2026-07-29T07:17:27Z", "2026-09-05T17:53:08Z");
  m.metas.default.metadata_processed = "2027-01-01T00:00:00Z";
  t[url("ofgl-base-communes")] = { corps: m };
  assert.equal((await executer(etatDeBase(), opts(fauxFetch(t)))).code, CODE.RIEN);
  t[url("dgfip-fiscalite-locale-des-particuliers")] = { corps: META("2027-05-20T10:00:00Z", "2027-05-20T10:00:00Z") };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.CHANGEMENT);
  assert.deepEqual(b.resultats.filter((r) => r.statut === "change").map((r) => r.controle.id), ["dgfip-fiscalite-locale-des-particuliers"]);
});

test("Publication du jeu DGFiP de l'exercice suivant et nouveau millésime du COG → changement", async () => {
  const t = tableDeBase();
  t[url("dgfip-comptes-individuels-2026")] = { corps: META("2027-09-20T10:00:00Z", "2027-09-20T10:00:00Z") };
  t[url("insee-cog-millesime")] = { corps: "Millésime 2027&nbsp;: x " + COG_HTML };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.CHANGEMENT);
  const ids = b.resultats.filter((r) => r.statut === "change").map((r) => r.controle.id);
  assert.deepEqual(ids, ["dgfip-comptes-individuels-2026", "insee-cog-millesime"]);
  assert.equal(b.resultats.find((r) => r.controle.id === "insee-cog-millesime").observe, 2027);
});

test("Panne réseau : jamais « rien », code 20, même si tout le reste est inchangé", async () => {
  const t = tableDeBase();
  t[url("ofgl-base-communes")] = () => {
    throw new TypeError("fetch failed");
  };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.ERREUR);
  assert.equal(b.code, 20);
  const r = b.resultats.find((x) => x.controle.id === "ofgl-base-communes");
  assert.equal(r.statut, "erreur");
  assert.match(r.erreur, /réseau/);
  assert.match(rapportMarkdown(b), /erreur \(contrôle non exécuté\)/);
});

test("Panne totale (aucune adresse joignable) : code 20 ; une seconde tentative est faite", async () => {
  const f = fauxFetch({});
  const b = await executer(etatDeBase(), { fetchFn: f, delaiMs: 0, tentatives: 2 });
  assert.equal(b.code, CODE.ERREUR);
  assert.ok(b.resultats.every((r) => r.statut === "erreur"));
  assert.equal(f.appels.length, 2 * CONTROLES.length);
});

test("Panne passagère : la seconde tentative réussit → pas d'erreur", async () => {
  const t = tableDeBase();
  let n = 0;
  const reponse = t[url("insee-cog-millesime")];
  t[url("insee-cog-millesime")] = () => {
    n++;
    if (n === 1) throw new TypeError("fetch failed");
    return { status: 200, ok: true, text: async () => reponse.corps };
  };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.RIEN);
  assert.equal(n, 2);
});

test("Réponse HTTP en erreur (500, ou 404 sur un fichier attendu) → code 20", async () => {
  const t = tableDeBase();
  t[url("insee-dette-xlsx")] = { status: 404, corps: "introuvable" };
  let b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.ERREUR);
  assert.match(b.resultats[0].erreur, /HTTP 404/);
  const t2 = tableDeBase();
  t2[url("dgfip-comptes-individuels-2026")] = { status: 503, corps: "indisponible" };
  b = await executer(etatDeBase(), opts(fauxFetch(t2)));
  assert.equal(b.code, CODE.ERREUR);
});

test("Format de réponse changé (schéma d'API, page COG remaniée, fichier vide) → code 20, pas « rien »", async () => {
  const cas = [
    ["ofgl-base-communes", { corps: { autre: 1 } }],
    ["dgfip-comptes-individuels-2025", { corps: "<html>pas du JSON</html>" }],
    ["insee-cog-millesime", { corps: "<p>Page sans liste de millésimes</p>" }],
    ["insee-dette-xlsx", { corps: Buffer.alloc(0) }]
  ];
  for (const [id, rep] of cas) {
    const t = tableDeBase();
    t[url(id)] = rep;
    const b = await executer(etatDeBase(), opts(fauxFetch(t)));
    assert.equal(b.code, CODE.ERREUR, id);
    assert.match(b.resultats.find((r) => r.controle.id === id).erreur, /format/, id);
  }
});

test("Changement et erreur ensemble : code 20, le rapport liste les deux", async () => {
  const t = tableDeBase();
  t[url("insee-dette-xlsx")] = { corps: Buffer.from("autre") };
  t[url("insee-cog-millesime")] = () => {
    throw new Error("ECONNRESET");
  };
  const b = await executer(etatDeBase(), opts(fauxFetch(t)));
  assert.equal(b.code, CODE.ERREUR);
  const md = rapportMarkdown(b);
  assert.match(md, /\*\*changé\*\*/);
  assert.match(md, /\*\*erreur\*\*/);
});

test("Référence absente (valeur null) : jamais « rien »", async () => {
  const e = etatDeBase();
  e.controles["insee-cog-millesime"].valeur = null;
  delete e.controles["ofgl-base-communes"];
  const b = await executer(e, opts(fauxFetch(tableDeBase())));
  assert.equal(b.code, CODE.CHANGEMENT);
  assert.equal(b.resultats.filter((r) => r.statut === "reference-absente").length, 2);
  assert.equal((await executer({}, opts(fauxFetch(tableDeBase())))).code, CODE.CHANGEMENT);
});

test("Lecteurs : métadonnées ODS, millésime COG, empreinte SHA-256", () => {
  assert.deepEqual(lireMetadonneesOds(META("a", "b")), { modified: "a", data_processed: "b" });
  assert.throws(() => lireMetadonneesOds({ metas: { default: {} } }));
  assert.throws(() => lireMetadonneesOds(null));
  assert.equal(lireMillesimeCog(COG_HTML), 2026);
  assert.equal(lireMillesimeCog("Millesime 2031"), 2031);
  assert.throws(() => lireMillesimeCog(""));
  assert.equal(empreinteSha256(Buffer.from("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("nouvelEtat reprend les valeurs observées et la date", async () => {
  const b = await executer(etatDeBase(), opts(fauxFetch(tableDeBase())));
  const e = nouvelEtat({ note: "n" }, b.resultats, "2027-01-03");
  assert.equal(e.etabli_le, "2027-01-03");
  assert.equal(e.note, "n");
  assert.equal(e.controles["insee-cog-millesime"].valeur, 2026);
  assert.equal(e.controles["dgfip-comptes-individuels-2026"].valeur, false);
});

test("État de référence du dépôt : complet et cohérent avec l'empreinte consignée de la dette", () => {
  const etat = json("data/sentinelle-etat.json");
  assert.ok(etat.etabli_le && etat.note);
  for (const c of CONTROLES) assert.ok(c.id in etat.controles, `${c.id} présent dans l'état`);
  const sha = etat.controles["insee-dette-xlsx"].valeur;
  const indicateur = json("data/indicators/dette-publique-france.json");
  assert.equal(sha, indicateur.source.raw_file_sha256, "même empreinte que l'indicateur");
  const source = json("data/sources.json").sources.find((s) => s.source_id === "insee-dette-maastricht-trimestrielle");
  assert.equal(sha, source.file_sha256, "même empreinte que le registre des sources");
  assert.equal(url("insee-dette-xlsx"), source.download_or_api_url);
  assert.equal(url("insee-dette-xlsx"), indicateur.source.raw_file_url);
});

test("La sentinelle suit les jeux réellement appelés par le site (citoyen-lib.js)", () => {
  const suivis = CONTROLES.filter((c) => c.type === "metadonnees-ods").map((c) => c.url + "/records");
  for (const jeu of [lib.OFGL, lib.DGFIP, lib.TAUX]) assert.ok(suivis.includes(jeu.endpoint), `jeu suivi : ${jeu.endpoint}`);
  const annee = Number(lib.DGFIP.endpoint.match(/global-(\d{4})\/records$/)[1]);
  assert.ok(url("dgfip-comptes-individuels-2026").endsWith(`global-${annee + 1}`), "exercice suivant du jeu DGFiP");
});

test("Workflow sentinelle : mensuel, court, droits minimaux, une seule issue ouverte à la fois", () => {
  const y = lire(".github/workflows/sentinelle.yml");
  const cron = y.match(/cron:\s*"([^"]+)"/)[1].split(/\s+/);
  assert.equal(cron.length, 5);
  assert.match(cron[0], /^\d+$/);
  assert.notEqual(Number(cron[0]) % 15, 0, "minute non ronde");
  assert.match(cron[2], /^\d+$/, "un jour fixe du mois");
  assert.deepEqual(cron.slice(3), ["*", "*"], "chaque mois");
  assert.match(y, /workflow_dispatch:/);
  assert.match(y, /timeout-minutes:\s*5\b/);
  assert.match(y, /permissions:\s*\n\s+contents: read\s*\n\s+issues: write/);
  assert.doesNotMatch(y, /playwright|npm install|contents: write/i);
  assert.match(y, /node scripts\/sentinelle\.mjs/);
  assert.match(y, /gh issue list/);
  assert.match(y, /gh issue create/);
});
