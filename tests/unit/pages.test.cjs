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
  "index.html": { menu: null, scripts: ["anciennes-ancres.js", "citoyen-lib.js", "app.js", "compteur.js"] },
  "commune.html": { menu: "Ma commune", scripts: ["citoyen-lib.js", "app.js", "compteur.js"] },
  "taxe-fonciere.html": { menu: "Ma taxe foncière", scripts: ["citoyen-lib.js", "app.js", "compteur.js", "taxe-fonciere.js"] },
  "dette.html": { menu: "Dette publique", scripts: ["citoyen-lib.js", "app.js", "compteur.js"] },
  "depenses-publiques.html": { menu: "Dépenses publiques", scripts: ["citoyen-lib.js", "app.js", "compteur.js", "depenses-publiques.js"] },
  "tva.html": { menu: "TVA", scripts: ["citoyen-lib.js", "app.js", "compteur.js", "tva.js"] },
  "verifier.html": { menu: null, scripts: ["citoyen-lib.js", "app.js", "compteur.js"] },
  "en-savoir-plus.html": { menu: "En savoir plus", scripts: ["citoyen-lib.js", "app.js", "compteur.js"] },
  "a-propos.html": { menu: "À propos", scripts: ["citoyen-lib.js", "app.js", "compteur.js"] }
};
const html = Object.fromEntries(Object.keys(PAGES).map((f) => [f, lire(f)]));
const meta = (h, attr, name) => (h.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
const ids = (h) => [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
// En-tête et pied de page, hors marque de la page courante.
const sansCourant = (t) => t.replace(/ aria-current="page"/g, "");
const bloc = (h, debut, fin) => h.slice(h.indexOf(debut), h.indexOf(fin, h.indexOf(debut)) + fin.length);

test("Chaque page : un seul h1, titre, description, canonique absolu et métadonnées de partage propres", () => {
  const titres = new Set();
  const descriptions = new Set();
  const apercus = new Set();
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
    // Une image d'aperçu propre à chaque page (décision de Lucas du 09/12/2026), générée par scripts/apercus.mjs.
    const apercu = SITE + "assets/img/apercu-" + (f === "index.html" ? "accueil" : f.replace(/\.html$/, "")) + ".png";
    assert.equal(meta(h, "property", "og:image"), apercu, f);
    apercus.add(apercu);
    assert.equal(meta(h, "name", "twitter:image"), meta(h, "property", "og:image"), f);
    assert.equal(meta(h, "property", "og:image:width"), "1200", f);
    assert.equal(meta(h, "property", "og:image:height"), "630", f);
    assert.ok((meta(h, "property", "og:image:alt") || "").length > 20, f + " : texte de l'image");
    assert.match(h, /<html lang="fr">/, f);
    assert.match(h, /<a class="skip-link" href="#contenu">Aller au contenu<\/a>/, f + " : lien d'évitement");
    assert.match(h, /<main id="contenu">/, f);
    assert.match(h, /<link rel="preload" href="assets\/fonts\/source-serif-4-variable-latin\.woff2" as="font" type="font\/woff2" crossorigin>/, f);
    assert.match(h, /<meta name="color-scheme" content="light dark">/, f + " : thème clair et sombre");
  }
  assert.equal(titres.size, Object.keys(PAGES).length, "titres différents");
  assert.equal(descriptions.size, Object.keys(PAGES).length, "descriptions différentes");
  assert.equal(apercus.size, Object.keys(PAGES).length, "images d'aperçu différentes");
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
  // Menu : six portes (« Dépenses publiques » ajoutée le 09/12/2026, « TVA » le 10/12/2026), dans cet ordre, puis « À propos » et le site associé.
  const liens = [...bloc(ref, '<nav id="navigation-principale"', "</nav>").matchAll(/<a (?:class="[^"]*" )?href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(liens, ["commune.html", "taxe-fonciere.html", "depenses-publiques.html", "tva.html", "dette.html", "en-savoir-plus.html", "a-propos.html", "https://tuzilucas.github.io/FRANCE_2027/"]);
  // Pied de page : toutes les pages, dont Vérifier, Méthode, Limites et Glossaire.
  for (const href of ["./", "commune.html", "taxe-fonciere.html", "depenses-publiques.html", "tva.html", "dette.html", "verifier.html", "en-savoir-plus.html#methode", "en-savoir-plus.html#limites", "en-savoir-plus.html#glossaire", "a-propos.html"])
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
      // Liens externes, fichiers et courriels (contrôlés à part) : hors du contrôle des pages et ancres.
      if (/^(https?:|mailto:|data\/|assets\/)/.test(href)) continue;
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
    "depenses-publiques.html": ["mille-euros", "liens-depenses"],
    "tva.html": ["tva-en-bref", "calculateur", "ou-va-la-tva", "taux", "comment-ca-marche", "evolution", "liens-tva"],
    "verifier.html": ["verifier"],
    "en-savoir-plus.html": ["explorer", "glossaire", "methode", "limites"]
  };
  for (const [f, liste] of Object.entries(sections)) for (const id of liste) assert.ok(ids(html[f]).includes(id), `${f}#${id}`);
  assert.ok(html["commune.html"].includes("Lire une moyenne de strate"), "note de lecture de la strate et ses sources");
  assert.ok(html["commune.html"].includes("DGFiP — taux de fiscalité locale des particuliers"), "source des taux conservée sur « Ma commune »");
  assert.ok(html["taxe-fonciere.html"].includes("DGFiP — taux de fiscalité locale des particuliers"), "source des taux sur « Ma taxe foncière »");
  assert.equal((html["en-savoir-plus.html"].match(/class="glossary-entry"/g) || []).length, 57, "57 définitions (dont dépense publique, COFOG et attribution de compensation, 09/12/2026 ; TVA, TVA nette, taux et crédit de TVA, 10/12/2026)");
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

// Phases E et F du plan de finalisation (décisions du propriétaire du 9 décembre 2026).
const CONTACT = "france.2027.contact@gmail.com";
const csp = (h) => (h.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/) || [])[1];

test("Plan du site : toutes les pages publiques, adresses canoniques absolues, rien d'autre", () => {
  const xml = lire("sitemap.xml");
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const attendues = Object.keys(PAGES).map((f) => SITE + (f === "index.html" ? "" : f));
  assert.deepEqual(locs.slice().sort(), attendues.slice().sort());
  for (const f of Object.keys(PAGES)) assert.ok(html[f].includes(`<link rel="canonical" href="${SITE + (f === "index.html" ? "" : f)}">`), f);
  assert.ok(!xml.includes("404"), "la page d'erreur n'est pas indexée");
});

test("Page 404 : liens et ressources absolus sous /Citoyen/, vers des fichiers existants, non indexée", () => {
  const h = lire("404.html");
  assert.equal((h.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(h, /<meta name="robots" content="noindex">/);
  assert.match(h, /<main id="contenu">/);
  const refs = [...h.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 8);
  for (const ref of refs) {
    if (ref === "#contenu" || ref.startsWith("https://")) continue;
    assert.match(ref, /^\/Citoyen\//, "lien relatif interdit dans 404.html : " + ref);
    const fichier = ref.replace(/^\/Citoyen\//, "").split("#")[0] || "index.html";
    assert.ok(fs.existsSync(path.join(root, fichier)), ref);
  }
});

test("Politique de sécurité (CSP) identique sur toutes les pages et ouverte aux seuls services réellement appelés", () => {
  const lib = require(path.join(root, "assets/js/citoyen-lib.js"));
  const app = lire("assets/js/app.js");
  const ref = csp(html["index.html"]);
  assert.ok(ref, "CSP présente");
  for (const [f, h] of Object.entries(html)) assert.equal(csp(h), ref, f);
  assert.equal(csp(lire("404.html")), ref, "404.html");
  const directives = Object.fromEntries(ref.split(";").map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  assert.deepEqual(directives["default-src"], ["'self'"]);
  assert.deepEqual(directives["object-src"], ["'none'"]);
  assert.ok(!/unsafe-inline|unsafe-eval|\*/.test(ref), "aucune exception large");
  assert.ok(!/frame-ancestors|report-uri|sandbox/.test(ref), "directives ignorées dans une balise meta");
  // Services interrogés par le navigateur : ceux des fonctions pures et la recherche de commune de app.js.
  // Blason de la commune : Wikimedia Commons (auteur et licence ; l'index des blasons est servi par le site).
  const appeles = [lib.OFGL.endpoint, lib.DGFIP.endpoint, lib.TAUX.endpoint, lib.COMMONS, ...app.match(/fetchJson\("https:\/\/[^/"]+/g).map((m) => m.slice(11))]
    .map((u) => new URL(u).origin);
  assert.ok(appeles.includes("https://geo.api.gouv.fr"));
  for (const origine of new Set(appeles)) assert.ok(directives["connect-src"].includes(origine), "connect-src : " + origine);
  assert.deepEqual(directives["connect-src"].slice().sort(), ["'self'", ...new Set(appeles), "https://citoyen-info.goatcounter.com"].sort(), "rien de plus");
  assert.deepEqual(directives["script-src"], ["'self'", "https://gc.zgo.at"]);
  // Images tierces : les seuls blasons de Wikimedia Commons (Special:FilePath redirige vers thumb.wikimedia.org,
  // constaté le 17/12/2026, ou upload.wikimedia.org) ; une redirection vers un hôte non listé bloquerait l'image.
  assert.deepEqual(directives["img-src"].slice().sort(), ["'self'", "https://citoyen-info.goatcounter.com", "https://commons.wikimedia.org", "https://thumb.wikimedia.org", "https://upload.wikimedia.org"].sort());
  assert.match(app, /fetchJson\(lib\.buildCommonsCreditUrl\(blason\.file\), "commons"/);
  // Le placement compte : la CSP précède toute ressource chargée.
  for (const [f, h] of Object.entries(html)) assert.ok(h.indexOf("Content-Security-Policy") < h.indexOf("<link"), f);
});

test("Mesure d'audience GoatCounter sans cookie, même compteur que Pièces à l'appui, chargée sans bloquer", () => {
  const balise = '<script data-goatcounter="https://citoyen-info.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>';
  for (const [f, h] of [...Object.entries(html), ["404.html", lire("404.html")]]) {
    assert.equal(h.split(balise).length, 2, f + " : une seule balise GoatCounter");
    assert.ok(!/document\.cookie|google-analytics|googletagmanager/.test(h), f);
  }
});

test("À propos : contact, presse, signalement (courriel et GitHub), éditeur, hébergeur, licences, données personnelles", () => {
  const h = html["a-propos.html"];
  for (const id of ["projet", "methode-en-bref", "contact", "signaler", "mentions-legales", "donnees-personnelles"]) assert.ok(ids(h).includes(id), id);
  const mailtos = [...bloc(h, '<main id="contenu">', "</main>").matchAll(/href="(mailto:[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  assert.ok(mailtos.length >= 4 && mailtos.every((m) => m.startsWith("mailto:" + CONTACT)), mailtos.join(" "));
  assert.ok(mailtos.some((m) => /subject=Signalement/.test(m) && /body=/.test(m)), "modèle de signalement");
  assert.ok(mailtos.some((m) => /subject=Presse/.test(m)), "presse");
  assert.match(h, /href="https:\/\/github\.com\/Tuzilucas\/Citoyen\/issues" target="_blank" rel="noopener noreferrer"/);
  assert.match(h, /Éditeur du site : Lucas Tuzi\./);
  assert.match(h, /Direction de la publication : Lucas Tuzi\./);
  assert.match(h, /GitHub, Inc\., 88 Colin P\. Kelly Jr\. Street, San Francisco, CA 94107, États-Unis/);
  assert.match(h, /tous droits réservés/);
  assert.match(h, /Licence Ouverte 2\.0/);
  assert.match(h, /ne dépose aucun cookie/);
  assert.match(h, /GoatCounter/);
  // Données structurées : même éditeur que les mentions légales, sur l'accueil et sur « À propos ».
  for (const f of ["index.html", "a-propos.html"]) {
    const ld = JSON.parse((html[f].match(/<script type="application\/ld\+json">([^<]+)<\/script>/) || [])[1]);
    const site = ld["@graph"].find((n) => n["@type"] === "WebSite");
    const editeur = ld["@graph"].find((n) => n["@id"] === site.publisher["@id"]);
    assert.equal(site.url, SITE, f);
    assert.equal(editeur["@type"], "Person", f);
    assert.equal(editeur.name, "Lucas Tuzi", f);
    assert.equal(editeur.email, CONTACT, f);
  }
});

test("Partage discret en pied de page : copie, partage du système et courriel, sans service tiers", () => {
  for (const [f, h] of Object.entries(html)) {
    const pied = bloc(h, '<footer class="site-footer">', "</footer>");
    assert.match(pied, /<div class="footer-share">/, f);
    assert.match(pied, /<li hidden><button class="share-button share-copy" type="button">Copier le lien<\/button><\/li>/, f);
    assert.match(pied, /<a class="share-email" href="mailto:\?subject=/, f);
    assert.ok(!/facebook|twitter\.com\/intent|x\.com\/intent|linkedin|addthis|sharethis/i.test(pied), f + " : aucun bouton de réseau social pisteur");
  }
  const app = lire("assets/js/app.js");
  assert.match(app, /url\.searchParams\.set\("commune", currentCommune\)/, "le lien partagé garde ?commune=<code INSEE>");
});

test("Accueil : le bandeau de la dette dit que c'est un stock et cite sa source", () => {
  const ruban = bloc(html["index.html"], '<section class="headline-ribbon"', "</section>");
  assert.match(ruban, /<em class="headline-source">Un stock : la somme due en fin de trimestre, pas une dépense de l’année · Source : INSEE<\/em>/);
});
