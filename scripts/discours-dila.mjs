#!/usr/bin/env node
// Comparateur, niveau A « discours » : compte, par trimestre et par thème, les notices du fonds « Discours publics »
// de la DILA (vie-publique.fr), selon les descripteurs retenus dans data/comparateur/themes.json.
//
// Source : https://echanges.dila.gouv.fr/OPENDATA/DISCOURS_PUBLICS/vp_discours.json (refait chaque jour, ≈ 240 Mo),
// Licence Ouverte v2.0 (mention : DILA, adresse du fichier, nom et date du fichier). Le fichier est lu en flux,
// notice par notice : il n'est jamais chargé entier en mémoire. Node seul, aucune dépendance.
//
// Usage :
//   node scripts/discours-dila.mjs --fichier vp_discours.json [--date-fichier AAAA-MM-JJ] [--ecrire] [--revue]
//   node scripts/discours-dila.mjs --telecharger [--ecrire] [--revue]
// Sans --ecrire : compare le résultat à data/comparateur/discours.json et sort avec le code 1 s'il diffère (rien
// n'est écrit). Avec --ecrire : réécrit data/comparateur/discours.json. --revue : écrit en plus la liste des
// descripteurs à valider avec des exemples (docs/comparateur/DESCRIPTEURS-A-VALIDER.md).
// Le résultat ne dépend que du fichier lu et de themes.json : deux exécutions sur le même fichier donnent le même
// résultat.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lib = createRequire(import.meta.url)(join(ROOT, "assets/js/citoyen-lib.js"));
export const SOURCE_URL = "https://echanges.dila.gouv.fr/OPENDATA/DISCOURS_PUBLICS/vp_discours.json";
const THEMES = join(ROOT, "data/comparateur/themes.json");
const SORTIE = join(ROOT, "data/comparateur/discours.json");
const REVUE = join(ROOT, "docs/comparateur/DESCRIPTEURS-A-VALIDER.md");

// Découpe un tableau JSON [ {...}, {...} ] en objets, morceau par morceau, en suivant la profondeur des accolades
// hors des chaînes. Appelle surObjet(texte) pour chaque objet de premier niveau.
export function decoupeurTableauJson(surObjet) {
  let profondeur = 0, dansChaine = false, echappe = false, debut = -1, tampon = "";
  return function morceau(texte) {
    let base = tampon.length;
    tampon += texte;
    for (let i = base; i < tampon.length; i++) {
      const c = tampon[i];
      if (dansChaine) {
        if (echappe) echappe = false;
        else if (c === "\\") echappe = true;
        else if (c === '"') dansChaine = false;
        continue;
      }
      if (c === '"') dansChaine = true;
      else if (c === "{") { if (profondeur === 0) debut = i; profondeur++; }
      else if (c === "}") {
        profondeur--;
        if (profondeur === 0) {
          surObjet(tampon.slice(debut, i + 1));
          tampon = tampon.slice(i + 1); i = -1; debut = -1;
        }
      }
    }
    if (profondeur === 0) tampon = "";
  };
}

// Les morceaux lus peuvent couper un caractère multioctet : on décode avec un TextDecoder en flux.
async function* lireTexte(chemin) {
  const dec = new TextDecoder("utf-8");
  for await (const bloc of createReadStream(chemin)) yield { brut: bloc, texte: dec.decode(bloc, { stream: true }) };
}

export async function compterFichier(chemin, themes, exemples) {
  const compteur = lib.compteurDiscours(themes);
  const hash = createHash("sha256");
  let erreurs = 0;
  const coupe = decoupeurTableauJson((texte) => {
    let notice;
    try { notice = JSON.parse(texte); } catch { erreurs++; return; }
    compteur.ajouter(notice);
    if (exemples) exemples(notice);
  });
  for await (const { brut, texte } of lireTexte(chemin)) { hash.update(brut); coupe(texte); }
  return { comptage: compteur.resultat(), sha256: hash.digest("hex"), erreurs };
}

async function telecharger() {
  const dossier = mkdtempSync(join(tmpdir(), "dila-"));
  const chemin = join(dossier, "vp_discours.json");
  const rep = await fetch(SOURCE_URL);
  if (!rep.ok) throw new Error("Téléchargement refusé : HTTP " + rep.status);
  await pipeline(Readable.fromWeb(rep.body), createWriteStream(chemin));
  const lm = rep.headers.get("last-modified");
  return { chemin, dateFichier: lm ? new Date(lm).toISOString().slice(0, 10) : null };
}

function args(argv) {
  const a = { ecrire: false, revue: false, telecharger: false, fichier: null, dateFichier: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--ecrire") a.ecrire = true;
    else if (argv[i] === "--revue") a.revue = true;
    else if (argv[i] === "--telecharger") a.telecharger = true;
    else if (argv[i] === "--fichier") a.fichier = argv[++i];
    else if (argv[i] === "--date-fichier") a.dateFichier = argv[++i];
    else throw new Error("Argument inconnu : " + argv[i]);
  }
  if (!a.fichier && !a.telecharger) throw new Error("Préciser --fichier <chemin> ou --telecharger.");
  return a;
}

async function main() {
  const a = args(process.argv.slice(2));
  const conf = JSON.parse(readFileSync(THEMES, "utf8"));
  let chemin = a.fichier, dateFichier = a.dateFichier;
  if (a.telecharger) ({ chemin, dateFichier } = await telecharger());
  // Exemples pour la revue : les 3 notices les plus récentes de chaque descripteur retenu.
  const ex = {};
  const retenus = new Set(conf.themes.flatMap((t) => t.descripteurs));
  const exemples = a.revue ? (n) => {
    for (const d of n.descripteurs || []) {
      if (!retenus.has(d)) continue;
      const l = ex[d] || (ex[d] = { total: 0, liste: [] });
      l.total++;
      l.liste.push({ date: n.prononciation, titre: n.titre, url: (n.url || "").split("?")[0] });
      l.liste.sort((x, y) => String(y.date).localeCompare(String(x.date)));
      l.liste.length = Math.min(l.liste.length, 3);
    }
  } : null;
  const { comptage, sha256, erreurs } = await compterFichier(chemin, conf.themes, exemples);
  if (erreurs) throw new Error(erreurs + " notice(s) illisible(s) : format du fichier DILA à vérifier, rien n'est écrit.");
  if (!comptage.notices_lues) throw new Error("Aucune notice lue : format du fichier DILA à vérifier.");
  const jeu = {
    schema_version: "1.0.0",
    dataset_id: "comparateur-discours-dila",
    title: "Déclarations publiques indexées par la DILA, par trimestre et par thème",
    themes_version: conf.version,
    source: {
      producer: "DILA (Direction de l'information légale et administrative) — vie-publique.fr",
      exact_name: "Métadonnées des discours publics de vie-publique.fr",
      file_url: SOURCE_URL,
      file_name: "vp_discours.json",
      file_date: dateFichier,
      file_sha256: sha256,
      license: "Licence Ouverte v2.0 (data.gouv.fr : « Les métadonnées sont réutilisables gratuitement sous licence ouverte v2.0 »)",
      license_proof_url: "https://www.data.gouv.fr/datasets/metadonnees-des-discours-publics-de-vie-publique-fr"
    },
    methode: "Une notice compte une fois par thème si au moins un descripteur du thème lui est attribué par la DILA ; trimestre de la date de prononciation. Doublon probable : même date et même titre (compté et signalé). Seuil de lecture : " + lib.SEUIL_PETITS_NOMBRES + " notices.",
    limites: conf.limites,
    comptage
  };
  const texte = JSON.stringify(jeu, null, 2) + "\n";
  if (a.revue) writeFileSync(REVUE, revue(conf, ex, jeu));
  if (a.ecrire) { writeFileSync(SORTIE, texte); console.log("Écrit : " + SORTIE); }
  else {
    const actuel = existsSync(SORTIE) ? readFileSync(SORTIE, "utf8") : "";
    if (actuel !== texte) { console.log("Différent du jeu publié (relancer avec --ecrire après relecture)."); process.exitCode = 1; }
    else console.log("Identique au jeu publié.");
  }
  console.log(`${comptage.notices_lues} notices lues, ${comptage.trimestres.length} trimestres, empreinte ${sha256}`);
}

function revue(conf, ex, jeu) {
  const l = ["# Descripteurs DILA proposés par thème — à valider par Lucas", "",
    "Généré par `node scripts/discours-dila.mjs --revue` à partir du fichier du " + (jeu.source.file_date || "?") +
    " (empreinte `" + jeu.source.file_sha256.slice(0, 16) + "…`). Pour chaque descripteur : nombre de notices (toutes années) et les trois plus récentes. Valider, retirer ou ajouter un descripteur dans `data/comparateur/themes.json`.", ""];
  for (const t of conf.themes) {
    l.push("## " + t.libelle + " (`" + t.id + "`)", "", t.justification, "");
    for (const d of t.descripteurs) {
      const e = ex[d] || { total: 0, liste: [] };
      l.push("- **" + d + "** — " + e.total + " notices" + (e.total ? "" : " (descripteur absent du fonds)"));
      for (const n of e.liste) l.push("  - " + n.date + " — " + n.titre.replace(/\s+/g, " ").slice(0, 180) + " — " + n.url);
    }
    l.push("");
  }
  return l.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exitCode = 2; });
}
