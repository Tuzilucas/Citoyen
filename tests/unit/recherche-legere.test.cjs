// Recherche de commune allégée (demande de Lucas du 09/12/2026) : l'ancien index unique data/entities/recherche.json
// (1,4 Mo) est découpé en un manifeste, un fichier par département et un fichier de noms seuls, lus à la demande.
// Non-régression : les résultats attendus ont été calculés avec l'ancien index avant son découpage
// (tests/fixtures/recherche-legere-attendu.json) ; la recherche découpée doit donner les mêmes.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const lib = require("../../assets/js/citoyen-lib.js");

const root = path.join(__dirname, "../..");
const dossier = path.join(root, "data/entities/recherche");
const attendu = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/recherche-legere-attendu.json"), "utf8"));
const lus = [];
const lire = (nom) => { lus.push(nom); return JSON.parse(fs.readFileSync(path.join(dossier, nom + ".json"), "utf8")); };
const octets = (nom) => fs.statSync(path.join(dossier, nom + ".json")).size;
const gzip = (nom) => zlib.gzipSync(fs.readFileSync(path.join(dossier, nom + ".json")), { level: 9 }).length;

// Même enchaînement que searchSocle (assets/js/app.js), fichiers lus sur le disque.
function rechercher(kind) {
  const manifest = lire("index");
  let deps = lib.socleSearchParts(manifest, kind, null, 10);
  if (deps === null) deps = lib.socleSearchParts(manifest, kind, lire("noms"), 10);
  return lib.searchSocleIndex(lib.assembleSocleIndex(deps.map(lire)), kind, 10);
}

test("demande:recherche-legere — l'ancien index unique est remplacé par des fichiers plus petits", () => {
  assert.ok(!fs.existsSync(path.join(root, "data/entities/recherche.json")), "ancien index de 1,4 Mo retiré");
  const app = fs.readFileSync(path.join(root, "assets/js/app.js"), "utf8");
  assert.ok(!app.includes("recherche.json"), "le site ne lit plus l'ancien index");
  assert.match(app, /data\/entities\/recherche\//, "le site lit l'index découpé");
  const manifest = lire("index");
  assert.equal(manifest.communes, 34875, "toutes les communes du socle");
  assert.ok(manifest.departements.length >= 100, "un fichier par département");
  assert.ok(octets("index") < 5000, "manifeste de moins de 5 Ko : " + octets("index"));
  // Noms seuls (préchargés par « Vérifier une affirmation ») : moins de 40 % de l'ancien index (1 400 131 octets).
  assert.ok(octets("noms") < 560000 && gzip("noms") < 200000, `noms.json : ${octets("noms")} octets, ${gzip("noms")} compressés`);
  let total = 0;
  for (const dep of manifest.departements) {
    const part = lire(dep);
    assert.equal(part.departement, dep);
    assert.ok(octets(dep) < 40000, `${dep}.json : ${octets(dep)} octets (moins de 40 Ko)`);
    part.communes.forEach((c) => assert.equal(lib.socleDepartment(c[0]), dep, c[0]));
    total += part.communes.length;
  }
  assert.equal(total, manifest.communes, "aucune commune perdue ni doublée");
  const entities = JSON.parse(fs.readFileSync(path.join(root, "data/entities.json"), "utf8"));
  assert.equal(total, entities.counts.communes, "même nombre que le socle publié");
});

test("demande:recherche-legere — mêmes résultats que l'ancien index (nom, code postal, code INSEE, accents, homonymes)", () => {
  assert.ok(attendu.cas.length >= 50, "échantillon de requêtes");
  const types = new Set(attendu.cas.map((c) => c.type));
  for (const t of ["name", "postal", "insee"]) assert.ok(types.has(t), "échantillon : " + t);
  for (const cas of attendu.cas) {
    // Un code INSEE n'est plus cherchable depuis la saisie (refusé comme code invalide) : la recherche "insee"
    // ne sert qu'à rouvrir la commune de l'adresse (?commune=), elle reste vérifiée ici.
    const saisi = lib.classifyCommuneQuery(cas.requete);
    const kind = cas.type === "insee" ? { type: "insee", value: cas.requete.toUpperCase() } : saisi;
    assert.equal(saisi.type, cas.type === "insee" ? "invalid-code" : cas.type, cas.requete);
    assert.deepEqual(rechercher(kind), cas.resultat, "requête « " + cas.requete + " »");
  }
  // Homonymes : plusieurs communes, de départements différents, pour un même nom.
  const homonymes = attendu.cas.find((c) => c.requete === "Saint-Denis").resultat;
  assert.ok(new Set(homonymes.map((c) => c.codeDepartement)).size > 1);
});

test("demande:recherche-legere — une recherche par code ne lit que le manifeste et un ou deux départements", () => {
  lus.length = 0;
  assert.ok(rechercher({ type: "postal", value: "57290" }).some((c) => c.code === "57206"));
  assert.deepEqual(lus, ["index", "57"]);
  lus.length = 0;
  assert.equal(rechercher({ type: "insee", value: "2A004" })[0].nom, "Ajaccio");
  assert.deepEqual(lus, ["index", "2A"]);
  // Code postal corse : les deux départements (2A, 2B) sont lus, rien d'autre.
  lus.length = 0;
  rechercher({ type: "postal", value: "20000" });
  assert.deepEqual(lus, ["index", "2A", "2B"]);
  // Par nom : noms seuls puis le seul département de Fameck.
  lus.length = 0;
  assert.deepEqual(rechercher({ type: "name", value: "fameck" }).map((c) => c.code), ["57206"]);
  assert.deepEqual(lus, ["index", "noms", "57"]);
});

test("demande:recherche-legere — reconnaissance des communes dans « Vérifier » avec les noms seuls", () => {
  const isCommune = lib.communeNameSet(lire("noms"));
  for (const { phrase, sujet } of attendu.phrases) assert.equal(lib.detectTopic(phrase, "auto", isCommune), sujet, phrase);
  for (const { nom, reconnu } of attendu.noms_reconnus) assert.equal(isCommune(nom), reconnu, nom);
});
