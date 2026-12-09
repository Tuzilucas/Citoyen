#!/usr/bin/env node
// Sentinelle des sources : signale les nouvelles publications (XLSX INSEE de la dette, jeux OFGL et DGFiP, millésime du COG) par rapport à l'état de référence data/sentinelle-etat.json ; ne publie aucune donnée.
//
// Node 22, aucune dépendance. Lancée à la main ou par .github/workflows/sentinelle.yml (une fois par mois).
//
//   node scripts/sentinelle.mjs                          compare et affiche le rapport Markdown
//   node scripts/sentinelle.mjs --rapport rapport.md     écrit aussi le rapport dans un fichier
//   node scripts/sentinelle.mjs --etat autre-etat.json   lit un autre état de référence
//   node scripts/sentinelle.mjs --ecrire-etat            réécrit l'état de référence avec les valeurs observées
//                                                        (refusé si un contrôle est en erreur ; à commiter par PR)
//
// Codes de sortie : 0 = rien de nouveau ; 10 = changement ; 20 = erreur (réseau, HTTP ou format de réponse).
// Une erreur n'est jamais comptée comme « rien de nouveau » : un contrôle non exécuté n'est pas un contrôle réussi.
// Si un contrôle est en erreur et un autre a changé, le code est 20 et le rapport liste les deux.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const CODE = Object.freeze({ RIEN: 0, CHANGEMENT: 10, ERREUR: 20 });
export const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const ETAT_PAR_DEFAUT = join(RACINE, "data", "sentinelle-etat.json");

const ODS_OFGL = "https://data.ofgl.fr/api/explore/v2.1/catalog/datasets/";
const ODS_ECO = "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/";

// Contrôles. Les jeux OFGL et DGFiP sont ceux qu'appelle le site (assets/js/citoyen-lib.js : OFGL, DGFIP, TAUX).
// Pour les métadonnées, seuls « modified » et « data_processed » sont suivis : « metadata_processed » change à chaque
// réindexation du portail sans nouvelle donnée.
export const CONTROLES = [
  {
    id: "insee-dette-xlsx",
    libelle: "Dette publique trimestrielle (XLSX INSEE)",
    type: "sha256",
    url: "https://www.insee.fr/fr/statistiques/fichier/2830301/econ-gen-dette-trim-adm-pub-2.xlsx",
    concerne: ["data/indicators/dette-publique-france.json"]
  },
  {
    id: "ofgl-base-communes",
    libelle: "Comptes des communes (OFGL)",
    type: "metadonnees-ods",
    url: ODS_OFGL + "ofgl-base-communes",
    concerne: ["lu en direct par le navigateur (citoyen-lib.js, OFGL)"]
  },
  {
    id: "dgfip-comptes-individuels-2025",
    libelle: "Comptes individuels des communes 2025 (DGFiP)",
    type: "metadonnees-ods",
    url: ODS_ECO + "comptes-individuels-des-communes-fichier-global-2025",
    concerne: ["lu en direct par le navigateur (citoyen-lib.js, DGFIP)"]
  },
  {
    id: "dgfip-comptes-individuels-2026",
    libelle: "Comptes individuels des communes 2026 (DGFiP, exercice suivant)",
    type: "existence-ods",
    url: ODS_ECO + "comptes-individuels-des-communes-fichier-global-2026",
    concerne: ["citoyen-lib.js (DGFIP) pointe vers l'exercice 2025"]
  },
  {
    id: "dgfip-fiscalite-locale-des-particuliers",
    libelle: "Fiscalité locale des particuliers (DGFiP)",
    type: "metadonnees-ods",
    url: ODS_ECO + "fiscalite-locale-des-particuliers",
    concerne: ["lu en direct par le navigateur (citoyen-lib.js, TAUX)"]
  },
  {
    id: "insee-cog-millesime",
    libelle: "Code officiel géographique (dernier millésime INSEE)",
    type: "cog-millesime",
    url: "https://www.insee.fr/fr/information/2560452",
    concerne: ["data/entities.json", "data/entities/", "scripts/socle/construire-socle.py"]
  }
];

class ErreurFormat extends Error {}

// ——— Lecture des réponses (fonctions pures) ———
export function empreinteSha256(octets) {
  return createHash("sha256").update(Buffer.from(octets)).digest("hex");
}

export function lireMetadonneesOds(corps) {
  const m = corps && corps.metas && corps.metas.default;
  if (!m || typeof m !== "object") throw new ErreurFormat("réponse sans metas.default");
  const valeur = { modified: m.modified ?? null, data_processed: m.data_processed ?? null };
  if (!valeur.modified && !valeur.data_processed) throw new ErreurFormat("ni « modified » ni « data_processed »");
  return valeur;
}

export function lireMillesimeCog(html) {
  const annees = [...String(html).matchAll(/Mill[ée]sime\s+(\d{4})/gi)].map((m) => Number(m[1]));
  if (annees.length === 0) throw new ErreurFormat("aucun « Millésime AAAA » trouvé dans la page");
  return Math.max(...annees);
}

// ——— Accès réseau (fetch injectable pour les tests) ———
async function telecharger(fetchFn, url, { tentatives, delaiMs, delaiMaxMs }) {
  let derniere;
  for (let i = 0; i < tentatives; i++) {
    try {
      return await fetchFn(url, {
        signal: AbortSignal.timeout(delaiMaxMs),
        headers: { "user-agent": "sentinelle-information-citoyenne" }
      });
    } catch (e) {
      derniere = e;
      if (i + 1 < tentatives && delaiMs > 0) await new Promise((r) => setTimeout(r, delaiMs));
    }
  }
  throw derniere;
}

export async function observer(controle, fetchFn, options) {
  const rep = await telecharger(fetchFn, controle.url, options);
  if (controle.type === "existence-ods") {
    if (rep.status === 404) return false;
    if (rep.ok) {
      lireMetadonneesOds(await rep.json());
      return true;
    }
    throw new Error(`HTTP ${rep.status}`);
  }
  if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
  if (controle.type === "sha256") {
    const octets = await rep.arrayBuffer();
    if (octets.byteLength === 0) throw new ErreurFormat("fichier vide");
    return empreinteSha256(octets);
  }
  if (controle.type === "metadonnees-ods") {
    let corps;
    try {
      corps = await rep.json();
    } catch {
      throw new ErreurFormat("réponse non JSON");
    }
    return lireMetadonneesOds(corps);
  }
  if (controle.type === "cog-millesime") return lireMillesimeCog(await rep.text());
  throw new Error(`type de contrôle inconnu : ${controle.type}`);
}

// Comparaison stable (ordre des clés indifférent).
function canonique(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonique(v[k])).join(",") + "}";
}

export async function executer(etat, { fetchFn = globalThis.fetch, controles = CONTROLES, tentatives = 2, delaiMs = 2000, delaiMaxMs = 30000 } = {}) {
  const references = (etat && etat.controles) || {};
  const resultats = [];
  for (const c of controles) {
    const ref = Object.prototype.hasOwnProperty.call(references, c.id) ? references[c.id].valeur : null;
    try {
      const observe = await observer(c, fetchFn, { tentatives, delaiMs, delaiMaxMs });
      let statut;
      if (ref === null || ref === undefined) statut = "reference-absente";
      else statut = canonique(ref) === canonique(observe) ? "inchange" : "change";
      resultats.push({ controle: c, reference: ref ?? null, observe, statut });
    } catch (e) {
      const nature = e instanceof ErreurFormat ? "format" : "réseau";
      resultats.push({ controle: c, reference: ref ?? null, observe: null, statut: "erreur", erreur: `${nature} : ${e.message}` });
    }
  }
  return { resultats, code: codeDeSortie(resultats) };
}

export function codeDeSortie(resultats) {
  if (resultats.length === 0) return CODE.ERREUR;
  if (resultats.some((r) => r.statut === "erreur")) return CODE.ERREUR;
  if (resultats.some((r) => r.statut !== "inchange")) return CODE.CHANGEMENT;
  return CODE.RIEN;
}

// ——— Rapport Markdown ———
const LIBELLE_STATUT = {
  inchange: "inchangé",
  change: "**changé**",
  "reference-absente": "**référence absente** (à établir)",
  erreur: "**erreur**"
};

function cellule(v) {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "publié" : "non publié";
  const t = typeof v === "object" ? Object.entries(v).map(([k, x]) => `${k} = ${x}`).join(" ; ") : String(v);
  return "`" + t.replace(/\|/g, "\\|").replace(/`/g, "'") + "`";
}

export function rapportMarkdown({ resultats, code }, { date = new Date().toISOString(), etatEtabliLe = null } = {}) {
  const titre = {
    [CODE.RIEN]: "rien de nouveau",
    [CODE.CHANGEMENT]: "changement détecté",
    [CODE.ERREUR]: "erreur (contrôle non exécuté)"
  }[code];
  const l = [];
  l.push(`# Sentinelle des sources — ${titre}`, "");
  l.push(`Exécution : ${date}. État de référence établi le ${etatEtabliLe ?? "date inconnue"} (\`data/sentinelle-etat.json\`).`);
  l.push(`Code de sortie : ${code} (0 = rien, 10 = changement, 20 = erreur).`, "");
  l.push("| Contrôle | Référence | Observé | Résultat |", "|---|---|---|---|");
  for (const r of resultats) {
    const res = r.statut === "erreur" ? `${LIBELLE_STATUT.erreur} : ${r.erreur.replace(/\|/g, "\\|")}` : LIBELLE_STATUT[r.statut];
    l.push(`| [${r.controle.libelle}](${r.controle.url}) | ${cellule(r.reference)} | ${cellule(r.observe)} | ${res} |`);
  }
  l.push("");
  const aSuivre = resultats.filter((r) => r.statut !== "inchange");
  if (aSuivre.length) {
    l.push("## À faire", "");
    for (const r of aSuivre) {
      const quoi =
        r.statut === "erreur"
          ? "relancer la sentinelle ; si l'erreur persiste, vérifier l'adresse et le format de la source"
          : "vérifier la nouvelle publication, puis mettre à jour ce qui en dépend";
      l.push(`- ${r.controle.libelle} : ${quoi} (concerne : ${r.controle.concerne.join(" ; ")}).`);
    }
    l.push("");
    l.push(
      "Procédure : skill `.claude/skills/mise-a-jour-donnees/SKILL.md` et `RUNBOOK_MAINTENANCE.md`. Une fois les données " +
        "mises à jour et relues, actualiser `data/sentinelle-etat.json` (`node scripts/sentinelle.mjs --ecrire-etat`) dans la même Pull Request."
    );
    l.push("");
  }
  l.push("La sentinelle ne modifie et ne publie aucune donnée : toute mise à jour passe par une Pull Request relue.");
  return l.join("\n") + "\n";
}

export function nouvelEtat(etatPrecedent, resultats, date) {
  const controles = {};
  for (const r of resultats) controles[r.controle.id] = { libelle: r.controle.libelle, url: r.controle.url, valeur: r.observe };
  return {
    schema_version: "1.0.0",
    etabli_le: date,
    note: (etatPrecedent && etatPrecedent.note) || "État de référence relevé par scripts/sentinelle.mjs --ecrire-etat.",
    controles
  };
}

// ——— Ligne de commande ———
function lireArguments(argv) {
  const o = { etat: ETAT_PAR_DEFAUT, rapport: null, ecrireEtat: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--etat") o.etat = argv[++i];
    else if (a === "--rapport") o.rapport = argv[++i];
    else if (a === "--ecrire-etat") o.ecrireEtat = true;
    else throw new Error(`argument inconnu : ${a}`);
  }
  if (!o.etat || (o.rapport === undefined)) throw new Error("valeur manquante après --etat ou --rapport");
  return o;
}

async function principal() {
  let o;
  try {
    o = lireArguments(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    return CODE.ERREUR;
  }
  const etat = JSON.parse(readFileSync(o.etat, "utf8"));
  const bilan = await executer(etat);
  const date = new Date().toISOString();
  const md = rapportMarkdown(bilan, { date, etatEtabliLe: etat.etabli_le });
  process.stdout.write(md);
  if (o.rapport) writeFileSync(o.rapport, md);
  if (o.ecrireEtat) {
    if (bilan.code === CODE.ERREUR) {
      console.error("État non réécrit : au moins un contrôle est en erreur.");
      return CODE.ERREUR;
    }
    writeFileSync(o.etat, JSON.stringify(nouvelEtat(etat, bilan.resultats, date.slice(0, 10)), null, 2) + "\n");
    console.error(`État de référence réécrit : ${o.etat}`);
  }
  return bilan.code;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal().then(
    (code) => process.exit(code),
    (e) => {
      console.error(e);
      process.exit(CODE.ERREUR);
    }
  );
}
