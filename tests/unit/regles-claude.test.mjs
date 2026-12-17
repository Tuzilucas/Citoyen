// Règles de CLAUDE.md vérifiées automatiquement. Chaque test porte l'étiquette « regle:<identifiant> » lue par la
// porte de qualité livraison-coordonnee (scripts/regles.mjs). Les règles de processus ou de jugement humain sont
// classées en revue humaine dans .claude/livraison.json, sans test.
import { createHash } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const lire = (f) => readFileSync(join(root, f), "utf8");
const json = (f) => JSON.parse(lire(f));
const lib = require(join(root, "assets/js/citoyen-lib.js"));

// Une page par porte (7 décembre 2026), plus « À propos » (9 décembre 2026) : les contrôles portent sur la page qui contient le contenu visé, ou sur
// toutes les pages quand la règle vaut pour tout le site.
const PAGES = ["index.html", "commune.html", "taxe-fonciere.html", "dette.html", "depenses-publiques.html", "tva.html", "verifier.html", "en-savoir-plus.html", "a-propos.html"];
// Page d'erreur de GitHub Pages : hors navigation, liens absolus (contrôlée dans tests/unit/pages.test.cjs).
const PAGE_404 = "404.html";
const page = Object.fromEntries(PAGES.map((f) => [f, lire(f)]));
const html = PAGES.map((f) => page[f]).join("\n");
const appJs = lire("assets/js/app.js");
const libJs = lire("assets/js/citoyen-lib.js");
const taxeJs = lire("assets/js/taxe-fonciere.js");
const css = lire("assets/css/app.css");
const pkg = json("package.json");
const sources = json("data/sources.json").sources;
const fixture = json("tests/fixtures/ofgl-fameck-57206.json");
const FAMECK = { code: "57206", nom: "Fameck", codesPostaux: ["57290"], codeDepartement: "57" };
const fiche = () => lib.buildCommuneDataset(FAMECK, fixture.results, fixture.total_count, "2026-10-23T00:00:00Z");
// Texte visible approximatif de toutes les pages : balises retirées.
const texteHtml = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");

test("Aucune donnée inventée : montants repris de la source, chaque source a producteur et adresse officielle", () => {
  // regle:regles-non-negociables-ne-jamais-inventer-chiffres-sources-url
  const d = fiche();
  for (const i of d.indicators) {
    if (i.value_eur === null) continue;
    const row = fixture.results.find((r) => String(r.exer) === String(d.display_year) && r.agregat === i.source_aggregate);
    assert.ok(row, `${i.id} : une valeur sans ligne source serait inventée`);
    assert.equal(i.value_eur, Math.round(row.montant * 100) / 100, i.id);
  }
  assert.ok(sources.length > 0);
  for (const s of sources) {
    assert.ok(s.producer && s.exact_name, `${s.source_id} : producteur et intitulé exact`);
    assert.match(s.official_page_url ?? "", /^https:\/\//, `${s.source_id} : page officielle`);
  }
});

test("Donnée absente : null et « Non disponible », jamais zéro", () => {
  // regle:regles-non-negociables-une-donnee-absente-n-est-jamais-remplace
  assert.equal(lib.pickAmount({}), null);
  assert.equal(lib.pickAmount({ montant: null }), null);
  assert.equal(lib.pickAmount({ montant: "n.d." }), null);
  assert.equal(lib.pickAmount({ montant: 0 }), 0, "un vrai zéro reste zéro");
  assert.equal(lib.formatEuros(null), "Non disponible");
  assert.equal(lib.percentChange(10, null), null);
  const rows = [
    { com_code: "01001", exer: "2025", type_de_budget: "Budget principal", agregat: "Recettes de fonctionnement", montant: 1000, ptot: 10 }
  ];
  const d = lib.buildCommuneDataset({ code: "01001", nom: "Essai" }, rows, 1);
  const absents = d.indicators.filter((i) => i.source_aggregate !== "Recettes de fonctionnement");
  assert.ok(absents.length > 0);
  for (const i of absents) assert.equal(i.value_eur, null, `${i.id} absent → null`);
  assert.ok(d.notes.some((n) => /null .*jamais 0/.test(n)));
});

test("Fichiers bruts et libellés officiels préservés ; brut, normalisé et calculé séparés", () => {
  // regle:regles-non-negociables-preserver-les-fichiers-bruts-et-les-libe
  const d = fiche();
  const libellesOfgl = new Set(fixture.results.map((r) => r.agregat));
  for (const i of d.indicators) assert.ok(libellesOfgl.has(i.source_aggregate), `libellé officiel conservé : ${i.source_aggregate}`);
  for (const c of d.calculated_indicators) {
    assert.ok(c.formula, `${c.id} : un indicateur calculé expose sa formule`);
    assert.equal(c.source_aggregate, undefined, `${c.id} : un calcul n'est pas présenté comme une ligne source`);
  }
  // La fixture brute (réponse OFGL) reste intacte et datée.
  assert.ok(fixture.retrieved_at && fixture.query && Array.isArray(fixture.results));
});

test("Aucun score, classement de collectivités ni jugement de gestion", () => {
  // regle:regles-non-negociables-aucun-score-politique-classement-de-coll
  const interdit = /\bscore\b|palmar[eè]s|classement (des|de) (communes|collectivit)|meilleures? communes?|pires? communes?/i;
  for (const [nom, texte] of [["pages HTML", texteHtml], ["app.js", appJs], ["citoyen-lib.js", libJs]]) {
    assert.ok(!interdit.test(texte), `${nom} : ${(texte.match(interdit) || [""])[0]}`);
    // « bonne / mauvaise gestion » n'apparaît que dans une phrase négative (« ne prouve pas… »).
    for (const m of texte.matchAll(/(bonne|mauvaise) gestion|bien ou mal géré/gi)) {
      const phrase = texte.slice(Math.max(0, m.index - 120), m.index);
      assert.match(phrase.split(/[.!?]\s/).pop(), /\bne\b|\bn['’]|\bpas\b|\bsi\b/, `${nom} : jugement affirmatif « ${m[0]} »`);
    }
  }
  const cles = Object.keys(fiche()).concat(fiche().indicators.flatMap(Object.keys));
  for (const cle of cles) assert.ok(!/score|rank|classement|^rang$|^note$/i.test(cle), cle);
  assert.ok(fiche().notes.some((n) => /pas un jugement sur la gestion/.test(n)));
});

test("Budget voté, exécution, paiement, stock/flux, budget principal/annexes et commune/EPCI distingués", () => {
  // regle:regles-non-negociables-distinguer-budget-vote-execution-paiemen
  for (const id of ["credits-votes", "compte-administratif-compte-financier-unique", "mandat-de-paiement", "stock-et-flux", "budget-principal", "budget-annexe", "comptes-consolides", "etablissement-public-de-cooperation-intercommunale-epci"])
    assert.ok(page["en-savoir-plus.html"].includes(`id="${id}"`), `définition du glossaire : ${id}`);
  assert.match(lib.buildOfglParams("57206").get("where"), /type_de_budget="Budget principal"/);
  const d = fiche();
  assert.equal(d.budget_scope, "budget principal");
  assert.match(d.provenance.primary_data_origin, /comptes de gestion/);
  const publiee = json("data/communes/finances/57206.json");
  assert.notEqual(publiee.entity.parent_epci.entity_id, publiee.entity.insee_code, "commune et EPCI sont deux entités");
});

test("Licences consignées pour chaque source ; les montants personnels ne quittent pas le navigateur", () => {
  // regle:regles-non-negociables-verifier-les-licences-avant-reutilisatio
  for (const s of sources) assert.ok((s.license_and_obligations ?? "").trim(), `${s.source_id} : licence ou statut de vérification`);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(taxeJs), "taxe-fonciere.js n'envoie ni ne stocke rien");
  assert.ok(!/google-analytics|googletagmanager|gtag\(|matomo|facebook\.net|hotjar/i.test(html + appJs), "aucun traceur");
});

test("Aucune analyse générée par IA publiée automatiquement : aucun appel à un service d'IA", () => {
  // regle:regles-non-negociables-ne-jamais-publier-automatiquement-une-an
  const ia = /openai|anthropic|api\.mistral|generativelanguage|huggingface|chatgpt|claude\.ai/i;
  for (const f of [...PAGES, "assets/js/app.js", "assets/js/citoyen-lib.js", "assets/js/taxe-fonciere.js", "assets/js/anciennes-ancres.js", "assets/js/tva.js"])
    assert.ok(!ia.test(lire(f)), f);
});

test("Architecture : huit pages, une par porte (dont « Dépenses publiques » et « TVA »), plus « À propos » et la page 404, styles, polices et scripts aux emplacements décrits", () => {
  // regle:architecture-huit-pages-une-par-porte-index-html-accu
  assert.ok(PAGES.includes("depenses-publiques.html") && PAGES.includes("tva.html"));
  assert.ok(existsSync(join(root, "assets/css/app.css")));
  assert.ok(readdirSync(join(root, "assets/fonts")).some((f) => f.endsWith(".woff2")));
  // Seul autre fichier HTML admis : le fichier de vérification Google Search Console (contenu imposé par Google).
  const VERIFICATION_GOOGLE = /^google[0-9a-f]{16}\.html$/;
  const html = readdirSync(root).filter((f) => f.endsWith(".html"));
  assert.deepEqual(html.filter((f) => !VERIFICATION_GOOGLE.test(f)).sort(), [...PAGES, PAGE_404].sort());
  for (const f of html.filter((f) => VERIFICATION_GOOGLE.test(f))) {
    assert.equal(lire(f).trim(), `google-site-verification: ${f}`, f + " : contenu exact du fichier Google");
  }
  assert.match(lire(PAGE_404), /href="\/Citoyen\/assets\/css\/app\.css"/, PAGE_404);
  for (const f of PAGES) assert.match(page[f], /href="assets\/css\/app\.css"/, f);
  // Les anciennes ancres de index.html sont redirigées vers la page qui porte la section.
  assert.match(page["index.html"], /<script src="assets\/js\/anciennes-ancres\.js"><\/script>/);
});

test("citoyen-lib.js : fonctions pures sans DOM ni réseau, buildCommuneDataset exposée", () => {
  // regle:architecture-assets-js-citoyen-lib-js-fonctions-pures
  const code = libJs.replace(/\/\/.*$/gm, "");
  assert.ok(!/\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|localStorage/.test(code));
  assert.equal(typeof lib.buildCommuneDataset, "function");
});

test("app.js chargé par chaque page, taxe-fonciere.js par « Ma taxe foncière » seulement ; la taxe foncière reste locale", () => {
  // regle:architecture-assets-js-app-js-comportement-d-interfac
  for (const f of PAGES) {
    assert.match(page[f], /src="assets\/js\/app\.js"/, f);
    assert.match(page[f], /src="assets\/js\/citoyen-lib\.js"/, f);
    assert.equal(/src="assets\/js\/taxe-fonciere\.js"/.test(page[f]), f === "taxe-fonciere.html", f + " : taxe-fonciere.js seulement si utile");
  }
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(taxeJs));
});

test("Données : socle des communes, fiches de référence, indicateurs nationaux et registre des sources", () => {
  // regle:architecture-data-entities-json-et-data-entities-socl
  const socle = json("data/entities.json");
  assert.ok(socle.sources["insee-cog-2026"] && socle.sources["dgcl-epci-2026"]);
  assert.ok(readdirSync(join(root, "data/entities/communes")).length > 90, "un fichier par département");
  assert.ok(readdirSync(join(root, "data/communes/finances")).some((f) => /^\d{5}\.json$/.test(f)));
  assert.ok(readdirSync(join(root, "data/indicators")).length > 0);
  assert.ok(sources.every((s) => s.source_id && s.retrieval_status && s.validation_status !== undefined));
});

test("Scripts du socle présents ; la fiche de référence publiée a la structure de buildCommuneDataset", () => {
  // regle:architecture-scripts-socle-construction-du-socle-cons
  assert.ok(existsSync(join(root, "scripts/socle/construire-socle.py")));
  assert.ok(existsSync(join(root, "scripts/socle/fiche-commune.cjs")));
  assert.match(lire("scripts/socle/fiche-commune.cjs"), /buildCommuneDataset/);
  assert.deepEqual(Object.keys(json("data/communes/finances/57206.json")), Object.keys(fiche()));
});

test("Contrôles avant publication : nuls, zéros, négatifs, doublons et changement de schéma", () => {
  // regle:controles-obligatoires-avant-publication-tester-valeurs-nulles-zeros-valeurs-nega
  assert.equal(lib.pickAmount({ montant: null }), null);
  assert.equal(lib.pickAmount({ montant: 0 }), 0);
  assert.equal(lib.percentChange(10, 0), null, "base nulle");
  assert.equal(lib.percentChange(10, -5), null, "base négative");
  const fusion = lib.mergeCommunes([
    { communes: [{ nom: "Fameck", code: "57206" }], matchedBy: "nom" },
    { communes: [{ nom: "Fameck", code: "57206" }], matchedBy: "code" }
  ]);
  assert.equal(fusion.length, 1, "doublon fusionné");
  // Schéma inattendu (champ montant renommé) : aucune valeur n'est inventée.
  const renomme = fixture.results.map(({ montant, ...r }) => ({ ...r, amount: montant }));
  const d = lib.buildCommuneDataset(FAMECK, renomme, renomme.length);
  assert.ok(d.indicators.every((i) => i.value_eur === null));
  // Réponse tronquée : pas de fiche plutôt qu'une fiche fausse.
  assert.equal(lib.buildCommuneDataset(FAMECK, fixture.results.slice(0, 5), fixture.total_count), null);
});

test("Commandes : test:unit lance les tests unitaires Node sans dépendance", () => {
  // regle:commandes-npm-run-test-unit-fonctions-pures-de-ass
  assert.match(pkg.scripts["test:unit"], /^node --test tests\/unit\//);
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), [], "aucune dépendance applicative");
});

test("Commandes : test:e2e lance la recette Playwright, réseau officiel simulé, 320 à 1440 px", () => {
  // regle:commandes-npm-run-test-e2e-recette-playwright-320
  assert.equal(pkg.scripts["test:e2e"], "node tests/e2e/audit.spec.cjs");
  const spec = lire("tests/e2e/audit.spec.cjs");
  assert.match(spec, /require\("playwright"\)/);
  for (const hote of ["https://geo.api.gouv.fr/", "https://data.ofgl.fr/", "https://data.economie.gouv.fr/"])
    assert.ok(spec.includes(`url.startsWith("${hote}")`), `réponses simulées pour ${hote}`);
  assert.match(spec, /route\.abort\("blockedbyclient"\)/, "tout autre accès réseau est bloqué");
  assert.match(spec, /\b320\b/);
  assert.match(spec, /\b1440\b/);
});

test("Commandes : npm test enchaîne les deux suites, npm run check vérifie les cartes", () => {
  // regle:commandes-npm-test-les-deux-suites-npm-run-check-v
  assert.equal(pkg.scripts.test, "npm run test:unit && npm run test:e2e");
  assert.equal(pkg.scripts.check, "npm run carte:verifier");
  assert.equal(pkg.scripts["carte:verifier"], "node scripts/carte.mjs --verifier");
  assert.equal(pkg.scripts.build, undefined, "aucune étape de construction");
});

test("Workflow : pull requests et lancement manuel seulement, tests sans publication", () => {
  // regle:commandes-le-workflow-github-workflows-tests-yml-s
  const wf = lire(".github/workflows/tests.yml");
  const on = wf.match(/^on:\n((?:\s+.*\n)+?)(?=\S)/m)[1];
  assert.match(on, /pull_request:/);
  assert.match(on, /workflow_dispatch:/);
  assert.ok(!/\bpush:/.test(on), "pas de déclenchement à chaque push");
  assert.match(wf, /npm run test:unit/);
  assert.match(wf, /npm run test:e2e/);
  assert.match(wf, /contents: read/);
  assert.ok(!/deploy-pages|upload-pages-artifact|gh-pages/.test(wf), "le workflow ne publie pas");
});

test("Valeur source, valeur normalisée et indicateurs calculés présentés séparément", () => {
  // regle:exigences-ux-et-verification-citoyenne-presenter-separement-valeur-officielle-s
  const d = fiche();
  assert.ok(Array.isArray(d.indicators) && Array.isArray(d.calculated_indicators));
  for (const i of d.indicators) assert.ok(i.source_aggregate && "value_eur" in i && "value_per_capita_eur" in i);
  const idsSource = new Set(d.indicators.map((i) => i.id));
  for (const c of d.calculated_indicators) {
    assert.ok(!idsSource.has(c.id), `${c.id} n'est pas mélangé aux valeurs source`);
    assert.ok(c.formula);
  }
});

test("Comparaisons trompeuses signalées : stock/flux, voté/exécuté, euros courants/constants", () => {
  // regle:exigences-ux-et-verification-citoyenne-ne-jamais-comparer-dette-encours-avec-de
  assert.ok(appJs.includes("La dette est un stock : elle se mesure à une date."));
  assert.ok(appJs.includes("Ne comparez donc pas directement les dépenses de l’année et la dette."));
  assert.ok(appJs.includes("Montants en euros courants, non corrigés de l’inflation."));
  assert.ok(appJs.includes("Les crédits votés au budget de l'État et les dépenses réellement exécutées ne sont pas la même chose."));
  assert.ok(appJs.includes("Précisez aussi s'il s'agit d'euros courants ou d'euros constants"));
});

test("Aucun verdict « vrai » ou « faux » n'est émis par la vérification d'affirmation", () => {
  // regle:exigences-ux-et-verification-citoyenne-ne-jamais-afficher-vrai-ou-faux-si-le-pe
  const sansMention = appJs.replace("Aucun verdict « vrai » ou « faux » n'est émis.", "");
  assert.ok(!/\b(vrai|faux|fausse|exacte|inexacte|mensonger)\b/i.test(sansMention), "aucun verdict dans app.js");
  assert.ok(!/«\s?(vrai|faux)\s?»/i.test(texteHtml.replace(/Aucun verdict[^.]*\./g, "")));
  // Dette demandée pour une année entière : période à préciser, aucune comparaison.
  assert.ok(appJs.includes("Aucune comparaison n'est produite tant que la période n'est pas précisée."));
  assert.ok(appJs.includes("Cet écart ne suffit pas à qualifier l'affirmation"));
});

test("Donnée transcrite non rapprochée du fichier brut : statut affiché et consigné", () => {
  // regle:exigences-ux-et-verification-citoyenne-toute-donnee-transcrite-mais-non-rapproc
  const dette = json("data/indicators/dette-publique-france.json");
  const controle = dette.extraction.cross_check;
  if (controle.raw_xlsx_machine_checked) {
    // Série rapprochée (07/12/2026) : la preuve du rapprochement doit être complète et consignée.
    assert.match(dette.source.raw_file_sha256, /^[0-9a-f]{64}$/, "empreinte du XLSX consignée");
    assert.equal(controle.raw_xlsx_check.file_sha256, dette.source.raw_file_sha256);
    assert.equal(controle.raw_xlsx_check.observations_compared, dette.records.length, "toutes les observations comparées");
    assert.equal(controle.raw_xlsx_check.observations_matching, dette.records.length, "aucun écart avec le XLSX");
    assert.ok(page["dette.html"].includes("rapprochées automatiquement du fichier XLSX officiel le 7 décembre 2026"), "rapprochement affiché");
  } else {
    assert.ok(page["dette.html"].includes("Le rapprochement automatique avec le fichier XLSX reste à faire."), "statut affiché sur la page");
  }
  // Validation de publication seulement après rapprochement ET visa humain consigné.
  if (dette.extraction.validated_for_publication) {
    assert.equal(controle.raw_xlsx_machine_checked, true);
    assert.equal(controle.human_publication_approval_pending, false);
    assert.ok(dette.extraction.publication_approval?.approved_by && dette.extraction.publication_approval?.approved_on);
  } else {
    assert.equal(controle.human_publication_approval_pending, true);
  }
  // Composition du T2 2026 : transcrite de la publication ; si elle est rapprochée du fichier brut, la preuve doit être
  // complète (empreinte, chaque valeur comparée, aucun écart) et le statut, visa humain compris, affiché à côté.
  const compo = json("data/indicators/dette-publique-composition-2026-T2.json");
  const composition = page["dette.html"].slice(page["dette.html"].indexOf('class="composition-source"'));
  const noteCompo = composition.slice(0, composition.indexOf("</p>"));
  const verif = compo.source.raw_check;
  if (verif && verif.machine_checked) {
    assert.match(verif.file_sha256, /^[0-9a-f]{64}$/, "empreinte du fichier de la composition consignée");
    assert.match(verif.file_url, /^https:\/\/www\.insee\.fr\//);
    const attendues = 5 + 2 * compo.subsectors.length;
    assert.equal(verif.comparisons.length, attendues, "chaque valeur du jeu est comparée");
    assert.ok(verif.comparisons.every((c) => c.concorde === true && c.valeur_du_site === c.valeur_du_fichier_arrondie));
    assert.equal(verif.observations_compared, attendues);
    assert.equal(verif.observations_matching, attendues);
    for (const s of compo.subsectors) {
      const lue = verif.values_read_million_eur["2026T2"][s.id];
      assert.equal(Math.round(lue / 100) / 10, s.debt, `${s.id} : encours relu dans le fichier`);
    }
    assert.ok(noteCompo.includes("rapprochés automatiquement le 9 décembre 2026"), "rapprochement de la composition affiché");
    if (verif.human_publication_approval_pending) {
      assert.match(compo.source.validation_status, /visa_humain_de_publication_en_attente/);
      assert.ok(noteCompo.includes("attend encore le visa"), "visa humain en attente affiché");
    } else {
      assert.ok(compo.source.publication_approval?.approved_by && compo.source.publication_approval?.approved_on, "visa consigné");
      assert.ok(noteCompo.includes("Publication validée par le responsable du site le"), "visa humain affiché");
    }
  } else {
    assert.match(compo.source.validation_status, /non_effectue/);
    assert.ok(noteCompo.includes("Le rapprochement automatique avec le fichier XLSX reste à faire."), "statut de la composition affiché");
  }
});

test("Direction « La planche » : marine #16306a, bande #0f2350, rouge #c4000d pour l'action, #9db7ff en sombre", () => {
  // regle:direction-visuelle-la-planche-couleurs-marine-16306a-titres-liens-acce
  const clair = css.match(/:root \{([\s\S]*?)\n\}/)[1];
  const sombre = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\) \{([\s\S]*?)\}/)[1];
  assert.match(clair, /--color-accent: #16306a;/);
  assert.match(clair, /--color-link: #16306a;/);
  assert.match(clair, /--color-band: #0f2350;/);
  assert.match(clair, /--color-primary: #c4000d;/);
  assert.match(clair, /--color-paper: #fbf9f4;/);
  assert.match(sombre, /--color-link: #9db7ff;/);
  assert.match(sombre, /--color-accent: #9db7ff;/);
  // Neutralité : aucune évolution n'est colorée en rouge ou en vert par le bandeau ou la carte d'identité.
  assert.ok(!/commune-identite[^{]*\{[^}]*color-(error|confirmed)/.test(css));
});

test("Polices Source Serif 4 et Source Sans 3 auto-hébergées, licence SIL OFL 1.1, aucun service tiers", () => {
  // regle:direction-visuelle-la-planche-titres-et-grands-chiffres-en-source-seri
  for (const [famille, fichier] of [["Source Serif 4", "source-serif-4-variable-latin.woff2"], ["Source Sans 3", "source-sans-3-variable-latin.woff2"]]) {
    assert.ok(css.includes(`font-family: "${famille}";`), famille);
    assert.ok(css.includes(`url("../fonts/${fichier}")`), fichier);
    assert.ok(existsSync(join(root, "assets/fonts", fichier)), fichier);
  }
  assert.match(css, /--font-display: "Source Serif 4"/);
  for (const ofl of ["OFL-source-serif-4.txt", "OFL-source-sans-3.txt"])
    assert.match(lire(`assets/fonts/${ofl}`), /SIL OPEN FONT LICENSE Version 1\.1/i);
  assert.ok(!/Archivo/.test(css), "ancienne police retirée");
  assert.ok(!/fonts\.googleapis|fonts\.gstatic|typekit|fonts\.bunny/.test(html + css));
});

test("Commune demandée dès l'arrivée, rappelée sur chaque page, gardée dans le navigateur, sans commune par défaut", () => {
  // regle:direction-visuelle-la-planche-commune-demandee-des-l-arrivee-decision
  const accueil = page["index.html"];
  assert.match(accueil, /Quelle est votre commune \?/);
  assert.ok(accueil.indexOf('id="commune-form"') < accueil.indexOf('class="headline-ribbon"'), "la question vient avant tout chiffre");
  assert.match(accueil, /id="commune-identite" class="commune-identite commune-identite-vide"/, "carte vide à l'arrivée");
  assert.ok(!/value="[^"]*Fameck/i.test(accueil) && !/placeholder="[^"]*Fameck/i.test(accueil), "aucune commune par défaut");
  assert.match(appJs, /function initCommuneBar\(\)/);
  assert.match(appJs, /Indiquer ma commune/);
  assert.match(appJs, /Changer de commune/);
  assert.match(appJs, /Oublier ma commune/);
  assert.match(appJs, /window\[store\]\.setItem\(COMMUNE_KEY, code\)/, "commune gardée (session et navigateur)");
  assert.match(appJs, /removeItem\(COMMUNE_KEY\)/, "commune effaçable");
  assert.ok(page["a-propos.html"].includes("localStorage") || page["a-propos.html"].includes("stockage local"), "stockage expliqué dans « À propos »");
});

test("Blason : index local (Wikidata P94 par code INSEE), image Commons, repli dit en toutes lettres, jamais de Wikidata en direct", () => {
  // regle:direction-visuelle-la-planche-blason-de-la-commune-index-publie-avec-l
  const credits = json("data/credits-images.json");
  const index = json("data/blasons/communes/index.json");
  assert.ok(index.communes_avec_blason > 15000, "index complet");
  assert.equal(index.departements.length, 101);
  // Non-régression du 17/12/2026 : Fameck a un blason sur Wikidata, le site doit le trouver sans requête en direct.
  const moselle = json("data/blasons/communes/57.json");
  const fameck = lib.blasonFromIndex(moselle, "57206");
  assert.equal(fameck.statut, "trouve");
  assert.equal(fameck.file, "Blason de la ville de Fameck (Moselle).svg");
  // Chemin direct par le réseau de cache (MD5 du nom : 33…), Special:FilePath en secours.
  assert.equal(fameck.image, "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Blason_de_la_ville_de_Fameck_%28Moselle%29.svg/250px-Blason_de_la_ville_de_Fameck_%28Moselle%29.svg.png");
  assert.equal(fameck.imageSecours, "https://commons.wikimedia.org/wiki/Special:FilePath/Blason_de_la_ville_de_Fameck_(Moselle).svg?width=250");
  assert.equal(lib.BLASON_WIDTH, 250, "largeur de vignette standard de Wikimedia");
  for (const dep of index.departements) {
    const t = json(`data/blasons/communes/${dep}.json`);
    assert.equal(t.releve_le, index.releve_le, dep);
    for (const [code, [fichier, md5]] of Object.entries(t.blasons)) {
      assert.ok(lib.isInseeCode(code) && /^[0-9a-f]{2}$/.test(md5), dep + " " + code);
      assert.equal(md5, createHash("md5").update(fichier.replace(/ /g, "_"), "utf8").digest("hex").slice(0, 2), dep + " " + code + " : MD5");
      assert.ok(lib.blasonFromIndex(t, code).image.startsWith("https://thumb.wikimedia.org/"), dep + " " + code);
    }
    for (const code of t.ambigus) assert.ok(!(code in t.blasons), "ambigu jamais choisi : " + code);
  }
  assert.equal(lib.blasonFromIndex(moselle, "57999").statut, "absent");
  assert.equal(lib.blasonFromIndex(null, "57206").statut, "illisible", "index non lu : jamais « absent »");
  assert.equal(lib.blasonFromIndex({ blasons: {}, ambigus: ["92004"] }, "92004").statut, "ambigu");
  assert.equal(lib.commonsFile("x.exe"), null);
  assert.equal(lib.blasonFallback("57", credits).kind, "departement");
  assert.equal(lib.blasonFallback("2A", credits).kind, "region", "Corse-du-Sud sans blason : celui de la région");
  assert.equal(lib.blasonFallback("75", credits).kind, "aucun", "Paris : ni département ni région, écusson neutre");
  for (const [cle, b] of Object.entries(credits.blasons)) {
    assert.ok(existsSync(join(root, "assets/img/blasons", cle + ".webp")), cle);
    assert.match(b.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, cle);
    assert.ok(b.licence, cle + " : licence");
  }
  // Raison du repli toujours dite ; aucune requête Wikidata depuis le navigateur.
  for (const raison of ["absent", "ambigu", "illisible", "image"]) assert.match(appJs, new RegExp("\\b" + raison + ": \\(b\\) =>"), raison);
  assert.ok(!/wikidata\.org/.test(appJs + libJs.replace(/\/\/.*$/gm, "")), "pas de Wikidata en direct");
  assert.ok(!/query\.wikidata\.org/.test(html), "CSP sans Wikidata");
});

test("Photos : WebP libres de Wikimedia Commons, une par région, créditées sous l'image et dans « À propos »", () => {
  // regle:direction-visuelle-la-planche-photos-17-12-2026-photos-libres-de-wikim
  const credits = json("data/credits-images.json");
  const regions = credits.territoires.regions;
  for (const code of Object.keys(regions)) assert.ok(credits.photos["region-" + code], "photo de la région " + regions[code]);
  const apropos = page["a-propos.html"];
  for (const [cle, p] of Object.entries(credits.photos)) {
    const octets = readFileSync(join(root, p.image));
    assert.equal(octets.subarray(8, 12).toString("ascii"), "WEBP", cle);
    assert.ok(octets.length < 160 * 1024, cle + " : moins de 160 Ko");
    assert.match(p.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, cle);
    assert.ok(p.licence && (p.licence === "Public domain" || /^CC/.test(p.licence)), cle + " : licence libre");
    assert.ok(apropos.includes(p.page.replace(/&/g, "&amp;")), cle + " : créditée dans « À propos »");
  }
  const accueil = page["index.html"];
  assert.ok(accueil.includes(credits.photos.accueil.image), "photo d'accueil intégrée");
  assert.ok(accueil.includes(credits.photos.accueil.page), "photo d'accueil créditée sous l'image");
  for (const f of readdirSync(join(root, "assets/img")).filter((f) => f.startsWith("photo-"))) assert.ok(accueil.includes("assets/img/" + f), f + " utilisée");
  assert.ok(readdirSync(join(root, "assets/img")).some((f) => f.endsWith(".svg")), "illustrations SVG d'origine conservées");
});

test("Image d'aperçu des réseaux sociaux : un PNG 1200 × 630 propre à chaque page, généré par scripts/apercus.mjs", () => {
  // regle:direction-visuelle-la-planche-l-image-d-apercu-des-reseaux-sociaux-est
  // Règle changée par Lucas le 09/12/2026 (une seule image auparavant) : une image par page, toutes différentes.
  const script = lire("scripts/apercus.mjs");
  const vues = new Map();
  for (const f of PAGES) {
    const og = page[f].match(/property="og:image" content="https:\/\/tuzilucas\.github\.io\/Citoyen\/([^"]+)"/);
    assert.ok(og, f);
    assert.match(og[1], /^assets\/img\/apercu-[a-z-]+\.png$/, f);
    assert.ok(!vues.has(og[1]), `${f} : même image que ${vues.get(og[1])}`);
    vues.set(og[1], f);
    assert.ok(script.includes(`page: "${f}", image: "${og[1].slice("assets/img/".length)}"`), f + " : image produite par le script");
    const png = readFileSync(join(root, og[1]));
    assert.equal(png.subarray(1, 4).toString("ascii"), "PNG", f);
    assert.equal(png.readUInt32BE(16), 1200, f);
    assert.equal(png.readUInt32BE(20), 630, f);
    assert.ok(png.length < 120 * 1024, f + " : moins de 120 Ko");
  }
});

test("Socle STRUCTURE-PROJET : modèle déclaré dans .claude/socle.json", () => {
  // regle:socle-commun-structure-projet-ce-projet-suit-le-socle-de-tuzilucas-str
  const socle = json(".claude/socle.json");
  assert.equal(socle.moule, "plateforme-info");
  assert.equal(socle.source, "Tuzilucas/STRUCTURE-PROJET/socle");
  assert.match(socle.socle, /^\d+\.\d+\.\d+$/);
});

test("Sentinelle des sources : script, codes 0/10/20, workflow mensuel, skills de mise à jour et de publication", () => {
  // regle:socle-commun-structure-projet-sentinelle-des-sources-scripts-sentinell
  const script = lire("scripts/sentinelle.mjs");
  assert.match(script, /CODE = Object\.freeze\(\{ RIEN: 0, CHANGEMENT: 10, ERREUR: 20 \}\)/);
  const wf = lire(".github/workflows/sentinelle.yml");
  assert.match(wf, /cron: "\d+ \d+ \d+ \* \*"/, "mensuel");
  assert.match(wf, /node scripts\/sentinelle\.mjs/);
  for (const skill of ["mise-a-jour-donnees", "pret-a-publier"]) assert.ok(existsSync(join(root, ".claude/skills", skill, "SKILL.md")), skill);
});
