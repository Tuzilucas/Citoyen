// Registre des sources et socle commun : le registre décrit l'usage réel du site (adresses d'API réellement appelées,
// fréquence de publication, dernière version) ; le socle consigne ses empreintes, porte un statut qui dit ce qui a été
// fait (ingestion automatique, pas vérification) et refuse d'écrire quand un contrôle bloquant échoue.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const lire = (f) => readFileSync(join(root, f), "utf8");
const json = (f) => JSON.parse(lire(f));
const lib = require(join(root, "assets/js/citoyen-lib.js"));
const sources = json("data/sources.json").sources;
const parId = Object.fromEntries(sources.map((s) => [s.source_id, s]));

test("Registre : chaque API appelée par le navigateur y figure avec son adresse réelle", () => {
  const appJs = lire("assets/js/app.js");
  const appelees = [lib.OFGL.endpoint, lib.DGFIP.endpoint, lib.TAUX.endpoint];
  assert.ok(appJs.includes('"https://geo.api.gouv.fr/communes?'), "recherche de commune par geo.api.gouv.fr");
  appelees.push("https://geo.api.gouv.fr/communes");
  for (const url of appelees) {
    const s = sources.find((x) => x.download_or_api_url === url);
    assert.ok(s, `${url} : absente du registre`);
    assert.equal(s.retrieval_status, "lecture_api_au_moment_de_l_affichage", `${s.source_id} : statut de récupération`);
    assert.match(s.validation_status, /lecture_automatique/, `${s.source_id} : lecture automatique, pas vérification`);
  }
  // Une source lue en direct n'est jamais décrite comme « fichier non récupéré ».
  for (const s of sources.filter((x) => x.retrieval_status === "lecture_api_au_moment_de_l_affichage"))
    assert.ok(!/non_recupere|non récupéré/.test(JSON.stringify(s.retrieval_status)), s.source_id);
  assert.equal(parId["dgfip-comptes-individuels-communes-2025"].download_or_api_url, lib.DGFIP.endpoint);
  assert.equal(parId["ofgl-comptes-communes-2018-2025"].download_or_api_url, lib.OFGL.endpoint);
});

test("Registre : fréquence de publication, dernière version et usage par le site documentés pour chaque source", () => {
  for (const s of sources) {
    for (const k of ["publication_frequency", "latest_version_used", "site_usage"])
      assert.ok(typeof s[k] === "string" && s[k].trim(), `${s.source_id} : ${k}`);
  }
});

test("Socle publié : statut d'ingestion automatique (pas « verified »), date stable, empreintes consignées", () => {
  const index = json("data/entities.json");
  const statuts = new Set();
  const dates = new Set();
  let n = 0;
  for (const f of readdirSync(join(root, "data/entities/communes"))) {
    for (const e of json("data/entities/communes/" + f).entities) {
      statuts.add(e.verification_status);
      dates.add(e.verification_date);
      n += 1;
    }
  }
  assert.equal(n, index.counts.communes, "nombre de communes conforme à l'index");
  assert.deepEqual([...statuts], ["ingestion_automatique_cog_2026"]);
  assert.equal(dates.size, 1, "une seule date d'ingestion, pas la date de chaque exécution");
  assert.match([...dates][0], /^\d{4}-\d{2}-\d{2}$/);
  assert.match(index.verification_status_definition, /^ingestion_automatique_cog_2026 : /);
  const fichiers = Object.fromEntries(index.source_files.map((f) => [f.fichier, f]));
  for (const nom of ["v_commune_2026.csv", "v_departement_2026.csv", "v_region_2026.csv", "epcicom2026.xlsx"]) {
    assert.match(fichiers[nom]?.sha256 ?? "", /^[0-9a-f]{64}$/, `${nom} : empreinte`);
    assert.match(fichiers[nom].url, /^https:\/\//, `${nom} : adresse`);
  }
  assert.equal(parId["insee-cog-2026"].file_sha256, fichiers["v_commune_2026.csv"].sha256, "registre et socle concordent");
  assert.equal(parId["dgcl-epci-2026"].file_sha256, fichiers["epcicom2026.xlsx"].sha256, "registre et socle concordent");
});

test("Script du socle : millésime paramétrable, pas de date du jour comme date de vérification, mode essai", () => {
  const py = lire("scripts/socle/construire-socle.py");
  assert.ok(!/verified_from/.test(py), "aucun statut « verified » pour une ingestion automatique");
  assert.ok(!/TODAY/.test(py), "aucune date du jour imposée à chaque exécution");
  for (const option of ["--millesime", "--rafraichir", "--essai", "--accepter-ecart"]) assert.ok(py.includes(option), option);
  assert.match(py, /AVERTISSEMENT : \{name\} réutilisé depuis le cache/, "avertissement de réutilisation du cache");
  assert.match(py, /sha256/);
});

// Contrôles bloquants du script, exécutés réellement par Python (aucune dépendance : openpyxl n'est chargé que
// pour la construction).
function controler(cas) {
  const code = [
    "import importlib.util, json, sys",
    "spec = importlib.util.spec_from_file_location('socle', sys.argv[1])",
    "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)",
    "cas = json.loads(sys.argv[2])",
    "e, a = m.controler(cas['communes'], cas['counts'], cas.get('precedent'), cas.get('accepter', False))",
    "print(json.dumps({'erreurs': e, 'avertissements': a}, ensure_ascii=False))"
  ].join("\n");
  const out = execFileSync("python3", ["-c", code, join(root, "scripts/socle/construire-socle.py"), JSON.stringify(cas)], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  return JSON.parse(out);
}
const commune = (code, extra = {}) => ({ entity_id: code, official_name: "Commune " + code, department_code: "57", department_name: "Moselle", region_code: "44", region_name: "Grand Est", parent_epci: { entity_id: "1" }, population: { municipale: 10 }, ...extra });
const COUNTS = { communes: 34875, epci: 1253, communes_sans_epci: 4, communes_sans_code_postal: 0 };

test("Socle : contrôles bloquants (nombre de communes, champs vides, doublons, écarts avec le socle publié)", () => {
  const ok = controler({ communes: [commune("57206"), commune("57207")], counts: COUNTS, precedent: COUNTS });
  assert.deepEqual(ok, { erreurs: [], avertissements: [] });

  const peu = controler({ communes: [commune("57206")], counts: { ...COUNTS, communes: 1200 } });
  assert.match(peu.erreurs.join(" "), /1200 communes seulement/);

  const vides = controler({ communes: [commune("57206", { official_name: "" }), commune("57207", { region_name: null, population: null })], counts: COUNTS });
  assert.match(vides.erreurs.join(" | "), /« official_name » vide pour 1/);
  assert.match(vides.erreurs.join(" | "), /« region_name » vide pour 1/);
  assert.match(vides.erreurs.join(" | "), /« population\.municipale » vide pour 1/);

  assert.match(controler({ communes: [commune("57206"), commune("57206")], counts: COUNTS }).erreurs.join(" "), /en double : 57206/);

  const ecart = { communes: [commune("57206")], counts: { ...COUNTS, communes: 34000 }, precedent: COUNTS };
  assert.match(controler(ecart).erreurs.join(" "), /communes : 34875 → 34000/);
  const accepte = controler({ ...ecart, accepter: true });
  assert.deepEqual(accepte.erreurs, []);
  assert.match(accepte.avertissements.join(" "), /accepté par --accepter-ecart/);

  assert.match(controler({ communes: [commune("57206")], counts: { ...COUNTS, communes_sans_epci: 40 } }).erreurs.join(" "), /40 communes sans intercommunalité/);
});

test("Cartes : le titre de la carte racine ne dépend pas du nom du dossier (clone « Citoyen », worktree)", async () => {
  const { lireConfig, construire } = await import(join(root, "scripts/carte.mjs"));
  const cfg = lireConfig(root);
  assert.equal(cfg.titre, "citoyen");
  const autreNom = construire(root, cfg).cartes.get("");
  assert.match(autreNom, /^# citoyen — carte du dossier\n/);
  assert.match(lire("CARTE.md"), /^# citoyen — carte du dossier\n/);
  assert.match(lire("scripts/carte.mjs"), /cfg\.titre \|\| nomDepot\(racine\)/, "le titre configuré prime sur le nom du dossier");
});
