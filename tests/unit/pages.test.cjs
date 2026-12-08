// Une page par porte (décision du propriétaire du 7 décembre 2026) : six pages au même en-tête, au même pied de page,
// chacune avec son titre, sa description, son adresse canonique et ses métadonnées de partage ; anciennes ancres de
// la page unique redirigées vers la page qui porte désormais la section.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const lire = (f) => fs.readFileSync(path.join(root, f), "utf8");
const SITE = "https://tuzilucas.github.io/Citoyen/";
const PAGES = {
  "index.html": { menu: null, scripts: ["anciennes-ancres.js", "citoyen-lib.js", "app.js"] },
  "commune.html": { menu: "Ma commune", scripts: ["citoyen-lib.js", "app.js"] },
  "taxe-fonciere.html": { menu: "Ma taxe foncière", scripts: ["citoyen-lib.js", "app.js", "taxe-fonciere.js"] },
  "dette.html": { menu: "Dette publique", scripts: ["citoyen-lib.js", "app.js"] },
  "verifier.html": { menu: null, scripts: ["citoyen-lib.js", "app.js"] },
  "en-savoir-plus.html": { menu: "En savoir plus", scripts: ["citoyen-lib.js", "app.js"] }
};
const html = Object.fromEntries(Object.keys(PAGES).map((f) => [f, lire(f)]));
const meta = (h, attr, name) => (h.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
const ids = (h) => [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
// En-tête et pied de page, hors marque de la page courante.
const sansCourant = (t) => t.replace(/ aria-current="page"/g, "");
const bloc = (h, debut, fin) => h.slice(h.indexOf(debut), h.indexOf(fin, h.indexOf(debut)) + fin.length);

test("Six pages : un seul h1, titre, description, canonique absolu et métadonnées de partage propres", () => {
  const titres = new Set();
  const descriptions = new Set();
  for (const [f, h] of Object.entries(html)) {
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, f + " : un seul h1");
    const titre = (h.match(/<title>([^<]+)<\/title>/) || [])[1];
    const description = meta(h, "name", "description");
    assert.ok(titre && description && description.length > 60, f);
    titres.add(titre);
    descriptions.add(description);
    const url = SITE + (f === "index.html" ? "" : f);
    assert.ok(h.includes(`<link rel="canonical" href="${url}">`), f + " : canonique");
    assert.equal(meta(h, "property", "og:url"), url, f);
    assert.equal(meta(h, "property", "og:title"), titre, f);
    assert.equal(meta(h, "property", "og:description"), description, f);
    assert.equal(meta(h, "name", "twitter:title"), titre, f);
    assert.equal(meta(h, "name", "twitter:card"), "summary_large_image", f);
    assert.equal(meta(h, "property", "og:image"), SITE + "assets/img/apercu-information-citoyenne.png", f);
    assert.equal(meta(h, "name", "twitter:image"), meta(h, "property", "og:image"), f);
    assert.equal(meta(h, "property", "og:image:width"), "1200", f);
    assert.equal(meta(h, "property", "og:image:height"), "630", f);
    assert.ok((meta(h, "property", "og:image:alt") || "").length > 20, f + " : texte de l'image");
    assert.match(h, /<html lang="fr">/, f);
    assert.match(h, /<a class="skip-link" href="#contenu">Aller au contenu<\/a>/, f + " : lien d'évitement");
    assert.match(h, /<main id="contenu">/, f);
    assert.match(h, /<link rel="preload" href="assets\/fonts\/archivo-variable-latin\.woff2" as="font" type="font\/woff2" crossorigin>/, f);
    assert.match(h, /<meta name="color-scheme" content="light dark">/, f + " : thème clair et sombre");
  }
  assert.equal(titres.size, 6, "titres différents");
  assert.equal(descriptions.size, 6, "descriptions différentes");
});

test("Même en-tête et même pied de page partout ; page courante marquée aria-current=\"page\"", () => {
  const entete = (h) => sansCourant(bloc(h, '<header class="site-header">', "</header>"));
  const pied = (h) => sansCourant(bloc(h, '<footer class="site-footer">', "</footer>"));
  const ref = html["index.html"];
  for (const [f, h] of Object.entries(html)) {
    assert.equal(entete(h), entete(ref), f + " : en-tête");
    assert.equal(pied(h), pied(ref), f + " : pied de page");
    const menu = bloc(h, '<nav id="navigation-principale"', "</nav>");
    const courants = [...menu.matchAll(/<a href="([^"]+)" aria-current="page">([^<]+)<\/a>/g)];
    if (PAGES[f].menu) {
      assert.equal(courants.length, 1, f);
      assert.deepEqual([courants[0][1], courants[0][2]], [f, PAGES[f].menu], f);
    } else assert.equal(courants.length, 0, f);
  }
  // Menu : quatre portes, dans cet ordre, plus le site associé.
  const liens = [...bloc(ref, '<nav id="navigation-principale"', "</nav>").matchAll(/<a (?:class="[^"]*" )?href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(liens, ["commune.html", "taxe-fonciere.html", "dette.html", "en-savoir-plus.html", "https://tuzilucas.github.io/FRANCE_2027/"]);
  // Pied de page : toutes les pages, dont Vérifier, Méthode, Limites et Glossaire.
  for (const href of ["./", "commune.html", "taxe-fonciere.html", "dette.html", "verifier.html", "en-savoir-plus.html#methode", "en-savoir-plus.html#limites", "en-savoir-plus.html#glossaire"])
    assert.ok(pied(ref).includes(`href="${href}"`), "pied de page : " + href);
});

test("Chaque page ne charge que les scripts utiles", () => {
  for (const [f, h] of Object.entries(html)) {
    const scripts = [...h.matchAll(/<script src="assets\/js\/([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(scripts, PAGES[f].scripts, f);
  }
});

test("Chaque section est sur une seule page et chaque lien interne vise une page et une ancre existantes", () => {
  const vus = new Map();
  for (const [f, h] of Object.entries(html)) {
    for (const id of ids(h)) {
      // Identifiants communs à plusieurs pages : structure (contenu, menu, en-tête de page) et recherche de commune.
      if (/^(contenu|navigation-principale|page-title|communes|commune-(form|query|hint|result))$/.test(id)) continue;
      assert.ok(!vus.has(id), `${id} présent sur ${vus.get(id)} et ${f}`);
      vus.set(id, f);
    }
  }
  for (const [f, h] of Object.entries(html)) {
    for (const [, href] of h.matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|data\/|assets\/)/.test(href)) continue;
      const [cible, ancre] = href.split("#");
      const page = cible === "" ? f : cible === "./" ? "index.html" : cible;
      assert.ok(html[page], `${f} : lien vers ${href}`);
      if (ancre) assert.ok(ids(html[page]).includes(ancre), `${f} : ancre ${href} introuvable`);
    }
  }
});

test("Anciennes ancres de index.html : chaque ancre déplacée redirige vers la page qui la porte", () => {
  const { PAGES: CARTE, pageFor } = require(path.join(root, "assets/js/anciennes-ancres.js"));
  const index = ids(html["index.html"]);
  for (const [page, liste] of Object.entries(CARTE)) {
    for (const id of liste) {
      assert.ok(ids(html[page]).includes(id), `${id} absent de ${page}`);
      assert.ok(!index.includes(id), `${id} est encore sur l'accueil : boucle de redirection`);
    }
  }
  // Toutes les sections et définitions déplacées sont couvertes.
  for (const page of ["commune.html", "taxe-fonciere.html", "dette.html", "verifier.html", "en-savoir-plus.html"]) {
    const deplacees = [...html[page].matchAll(/<(?:section|details class="glossary-entry") id="([^"]+)"/g)].map((m) => m[1]).filter((id) => id !== "communes");
    for (const id of deplacees) assert.equal(pageFor(id), page, `${page}#${id}`);
  }
  assert.equal(pageFor("communes"), null, "la recherche reste sur l'accueil");
  assert.equal(pageFor("territoires"), null, "les trois portes restent sur l'accueil");
});

test("Contenu déplacé : chaque page porte ses sections, l'accueil reste court", () => {
  const sections = {
    "index.html": ["communes", "territoires"],
    "commune.html": ["analyse-communale", "comparaison-strate"],
    "taxe-fonciere.html": ["taxe-personnelle", "taux-fonciers"],
    "dette.html": ["indicateur-dette", "composition-dette"],
    "verifier.html": ["verifier"],
    "en-savoir-plus.html": ["explorer", "glossaire", "methode", "limites"]
  };
  for (const [f, liste] of Object.entries(sections)) for (const id of liste) assert.ok(ids(html[f]).includes(id), `${f}#${id}`);
  assert.ok(html["commune.html"].includes("Lire une moyenne de strate"), "note de lecture de la strate et ses sources");
  assert.ok(html["commune.html"].includes("DGFiP — taux de fiscalité locale des particuliers"), "source des taux conservée sur « Ma commune »");
  assert.ok(html["taxe-fonciere.html"].includes("DGFiP — taux de fiscalité locale des particuliers"), "source des taux sur « Ma taxe foncière »");
  assert.equal((html["en-savoir-plus.html"].match(/class="glossary-entry"/g) || []).length, 48, "48 définitions");
  // Accueil : trois grandes portes et un lien secondaire « Vérifier un chiffre entendu ».
  const portes = bloc(html["index.html"], '<div class="territory-grid">', "</section>");
  assert.deepEqual([...portes.matchAll(/class="button [^"]+" href="([^"]+)"/g)].map((m) => m[1]), ["commune.html", "taxe-fonciere.html", "dette.html"]);
  assert.match(html["index.html"], /<a href="verifier\.html">Vérifier un chiffre entendu<\/a>/);
  assert.match(html["index.html"], /class="headline-ribbon"/, "bandeau de chiffres clés");
});

test("Les liens « Définition complète dans le glossaire » de la fiche communale visent une définition existante", () => {
  const app = lire("assets/js/app.js");
  const glossaire = ids(html["en-savoir-plus.html"]);
  const cibles = [...app.matchAll(/glossary: "([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(cibles.length >= 9);
  for (const id of cibles) assert.ok(glossaire.includes(id), id);
  assert.match(app, /pageHref\("en-savoir-plus\.html", definition\.glossary\)/);
});
