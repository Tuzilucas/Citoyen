// Images d'aperçu des réseaux sociaux : un PNG 1200 × 630 par page (assets/img/apercu-<page>.png).
// Usage : node scripts/apercus.mjs [nom de page…]   (sans argument : toutes les pages)
// Rendu par Playwright (Chromium) avec les polices du site (Source Serif 4, Source Sans 3, auto-hébergées, licence OFL),
// ses couleurs (indigo, lilas, jaune) et son logo. Texte et formes simples seulement : aucune photo, aucun symbole
// national, politique ou religieux. Chaque image doit peser moins de 120 Ko (contrôlé ici et par les tests).
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const LARGEUR = 1200;
export const HAUTEUR = 630;
export const POIDS_MAX = 120 * 1024;

// Une entrée par page publiée (404.html exceptée : page d'erreur, non partagée). Les textes reprennent le titre et
// la description de chaque page, sans chiffre qui pourrait vieillir hormis le nombre de communes du socle 2026.
export const APERCUS = [
  {
    page: "index.html", image: "apercu-accueil.png", rubrique: "Accueil", picto: "logo",
    titre: ["Les finances de votre commune et de la France,", { accent: "sources à l’appui" }],
    sousTitre: "34\u00a0875 communes · comptes officiels OFGL et DGFiP · dette publique de l’INSEE",
    alt: "Information citoyenne : les finances de votre commune et de la France, sources à l’appui"
  },
  {
    page: "commune.html", image: "apercu-commune.png", rubrique: "Ma commune", picto: "commune",
    titre: ["Les comptes de votre commune,", { accent: "expliqués simplement" }],
    sousTitre: "Chiffres clés, évolution annuelle, communes de même taille · OFGL et DGFiP",
    alt: "Ma commune, Information citoyenne : les comptes de votre commune expliqués simplement (OFGL, DGFiP)"
  },
  {
    page: "taxe-fonciere.html", image: "apercu-taxe-fonciere.png", rubrique: "Ma taxe foncière", picto: "taxe",
    titre: ["Comprendre", { accent: "ma taxe foncière" }],
    sousTitre: "Qui perçoit quoi, pourquoi elle augmente, le taux de votre commune comparé",
    alt: "Ma taxe foncière, Information citoyenne : qui perçoit quoi et pourquoi l’impôt change"
  },
  {
    page: "dette.html", image: "apercu-dette.png", rubrique: "Dette publique", picto: "dette",
    titre: ["La dette publique", { accent: "de la France" }],
    sousTitre: "Au sens de Maastricht, trimestre par trimestre · fichiers officiels de l’INSEE",
    alt: "La dette publique de la France, Information citoyenne : montant et part du PIB par trimestre (INSEE)"
  },
  {
    page: "verifier.html", image: "apercu-verifier.png", rubrique: "Vérifier", picto: "verifier",
    titre: ["Vérifier", { accent: "un chiffre entendu" }],
    sousTitre: "Comparé à la donnée officielle de même sujet, période et périmètre, sans verdict",
    alt: "Vérifier un chiffre entendu, Information citoyenne : comparaison avec la donnée officielle, sans verdict"
  },
  {
    page: "en-savoir-plus.html", image: "apercu-en-savoir-plus.png", rubrique: "En savoir plus", picto: "savoir",
    titre: ["Données brutes, glossaire,", { accent: "méthode et limites" }],
    sousTitre: "Les fichiers officiels et les mots des finances publiques en langage simple",
    alt: "En savoir plus, Information citoyenne : données brutes officielles, glossaire, méthode et limites"
  },
  {
    page: "a-propos.html", image: "apercu-a-propos.png", rubrique: "À propos", picto: "apropos",
    titre: ["Qui publie ce site,", { accent: "comment nous écrire" }],
    sousTitre: "Méthode en bref, signaler une erreur, demande de presse, mentions légales",
    alt: "À propos, Information citoyenne : qui publie le site, contact, signalement d’erreur et mentions légales"
  },
  {
    page: "depenses-publiques.html", image: "apercu-depenses-publiques.png", rubrique: "Dépenses publiques", picto: "depenses",
    titre: ["Où vont 1\u00a0000\u00a0€", { accent: "d’argent public" }],
    sousTitre: "La dépense publique répartie par grandes fonctions, sources officielles à l’appui",
    alt: "Où vont 1\u00a0000\u00a0€ d’argent public, Information citoyenne : la dépense publique par grandes fonctions"
  },
  {
    page: "tva.html", image: "apercu-tva.png", rubrique: "TVA", picto: "tva",
    titre: ["La TVA :", { accent: "ce que vous payez, où elle va" }],
    sousTitre: "Combien elle rapporte, qui la reçoit, combien vous en payez, sources officielles à l’appui",
    alt: "La TVA, Information citoyenne : ce que vous payez sur vos achats et où va l’argent"
  }
];

const C = { indigo: "#16306a", lilas: "#f3eee3", lilasFonce: "#e2d9c6", jaune: "#f2b632", rouge: "#c4000d", encre: "#14213d", gris: "#535d72" };

// Pictogrammes : formes simples dans la palette du site (viewBox 240 × 240).
const PICTOS = {
  logo: `<rect x="24" y="24" width="192" height="192" rx="42" fill="${C.indigo}"/>
    <path d="M142.8 142.8L172.5 172.5" stroke="#fff" stroke-width="18" stroke-linecap="round"/>
    <circle cx="106.5" cy="106.5" r="46.5" fill="none" stroke="#fff" stroke-width="12.6"/>
    <circle cx="106.5" cy="106.5" r="34.5" fill="${C.jaune}"/>
    <g fill="none" stroke="${C.indigo}" stroke-width="9" stroke-linecap="round"><path d="M122.7 92.4A18.6 18.6 0 1 0 122.7 120.6"/><path d="M86.1 101.7h28.2M86.1 112.2h25.8"/></g>`,
  commune: `<path d="M40 104L120 44L200 104Z" fill="${C.indigo}"/>
    <rect x="56" y="104" width="128" height="96" rx="6" fill="#fff" stroke="${C.indigo}" stroke-width="8"/>
    <rect x="104" y="146" width="32" height="54" rx="4" fill="${C.indigo}"/>
    <rect x="70" y="122" width="24" height="24" rx="3" fill="${C.jaune}"/><rect x="146" y="122" width="24" height="24" rx="3" fill="${C.jaune}"/>
    <circle cx="120" cy="84" r="10" fill="${C.jaune}"/>`,
  taxe: `<rect x="52" y="32" width="136" height="176" rx="12" fill="#fff" stroke="${C.indigo}" stroke-width="8"/>
    <rect x="74" y="60" width="92" height="12" rx="6" fill="${C.indigo}"/>
    <rect x="74" y="90" width="72" height="8" rx="4" fill="${C.lilasFonce}"/><rect x="74" y="110" width="84" height="8" rx="4" fill="${C.lilasFonce}"/>
    <rect x="74" y="130" width="60" height="8" rx="4" fill="${C.lilasFonce}"/>
    <circle cx="164" cy="170" r="34" fill="${C.jaune}" stroke="${C.indigo}" stroke-width="7"/>
    <g fill="none" stroke="${C.indigo}" stroke-width="6" stroke-linecap="round"><path d="M175 159A13 13 0 1 0 175 181"/><path d="M151 166h19M151 174h17"/></g>`,
  dette: `<path d="M36 204H208" stroke="${C.encre}" stroke-width="6" stroke-linecap="round"/>
    <rect x="48" y="150" width="30" height="50" rx="5" fill="${C.lilasFonce}"/><rect x="88" y="124" width="30" height="76" rx="5" fill="${C.lilasFonce}"/>
    <rect x="128" y="92" width="30" height="108" rx="5" fill="${C.indigo}"/><rect x="168" y="56" width="30" height="144" rx="5" fill="${C.indigo}"/>
    <circle cx="183" cy="38" r="12" fill="${C.jaune}"/>`,
  verifier: `<circle cx="104" cy="104" r="62" fill="#fff" stroke="${C.indigo}" stroke-width="16"/>
    <path d="M150 150L196 196" stroke="${C.indigo}" stroke-width="22" stroke-linecap="round"/>
    <path d="M78 106L98 126L134 86" fill="none" stroke="${C.jaune}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`,
  savoir: `<rect x="40" y="60" width="128" height="150" rx="12" fill="${C.lilasFonce}"/>
    <rect x="72" y="32" width="128" height="150" rx="12" fill="#fff" stroke="${C.indigo}" stroke-width="8"/>
    <rect x="94" y="58" width="84" height="12" rx="6" fill="${C.indigo}"/>
    <rect x="94" y="86" width="70" height="8" rx="4" fill="${C.lilasFonce}"/><rect x="94" y="106" width="84" height="8" rx="4" fill="${C.lilasFonce}"/>
    <rect x="94" y="126" width="56" height="8" rx="4" fill="${C.lilasFonce}"/><circle cx="170" cy="156" r="10" fill="${C.jaune}"/>`,
  apropos: `<path d="M44 52H196A14 14 0 0 1 210 66V156A14 14 0 0 1 196 170H108L70 204V170H44A14 14 0 0 1 30 156V66A14 14 0 0 1 44 52Z" fill="${C.indigo}"/>
    <circle cx="80" cy="111" r="13" fill="#fff"/><circle cx="120" cy="111" r="13" fill="#fff"/><circle cx="160" cy="111" r="13" fill="${C.jaune}"/>`,
  depenses: `<circle cx="120" cy="120" r="88" fill="${C.lilasFonce}"/>
    <path d="M120 120L120 32A88 88 0 0 1 203.7 147.2Z" fill="${C.indigo}"/>
    <path d="M120 120L203.7 147.2A88 88 0 0 1 120 208Z" fill="${C.jaune}"/>
    <circle cx="120" cy="120" r="44" fill="#fff"/>
    <g fill="none" stroke="${C.indigo}" stroke-width="8" stroke-linecap="round"><path d="M135 106A19 19 0 1 0 135 134"/><path d="M101 114h28M101 126h25"/></g>`,
  tva: `<path d="M40 52A12 12 0 0 1 52 40H128L208 120L120 208L40 128Z" fill="${C.indigo}"/>
    <circle cx="80" cy="80" r="14" fill="#fff"/>
    <g fill="none" stroke="${C.jaune}" stroke-width="12" stroke-linecap="round"><path d="M100 168L164 104"/></g>
    <circle cx="108" cy="116" r="13" fill="${C.jaune}"/><circle cx="156" cy="156" r="13" fill="${C.jaune}"/>`
};

const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const policeEnLigne = (fichier) => "data:font/woff2;base64," + readFileSync(join(root, "assets/fonts", fichier)).toString("base64");

export function pageHtml(a) {
  const titre = a.titre.map((t) => (typeof t === "string" ? echapper(t) : `<span class="accent">${echapper(t.accent)}</span>`)).join(" ");
  const adresse = "tuzilucas.github.io/Citoyen/" + (a.page === "index.html" ? "" : a.page);
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
@font-face { font-family: "Source Serif 4"; src: url("${policeEnLigne("source-serif-4-variable-latin.woff2")}") format("woff2"); font-weight: 200 900; }
@font-face { font-family: "Source Sans 3"; src: url("${policeEnLigne("source-sans-3-variable-latin.woff2")}") format("woff2"); font-weight: 200 900; }
* { box-sizing: border-box; margin: 0; }
html, body { width: ${LARGEUR}px; height: ${HAUTEUR}px; overflow: hidden; background: #fff; color: ${C.encre}; }
body { font-family: "Source Sans 3", sans-serif; position: relative; }
.bande { position: absolute; inset: 0 0 auto 0; height: 24px; background: ${C.indigo}; border-bottom: 6px solid ${C.rouge}; }
.contenu { position: absolute; left: 80px; top: 76px; width: 730px; height: 444px; display: flex; flex-direction: column; }
.marque { display: flex; align-items: center; gap: 22px; }
.marque svg { width: 72px; height: 72px; }
.nom { font-family: "Source Serif 4", serif; font-weight: 700; font-size: 34px; }
.rubrique { margin-left: 6px; padding: 6px 16px; border-radius: 999px; background: ${C.lilas}; color: ${C.indigo}; font-weight: 700; font-size: 24px; }
h1 { margin-top: 40px; max-width: 720px; font-family: "Source Serif 4", serif; font-weight: 700; font-size: 76px; line-height: 1.04; letter-spacing: -0.01em; }
.accent { color: ${C.indigo}; }
.sous-titre { margin-top: auto; max-width: 700px; font-size: 27px; line-height: 1.3; color: ${C.gris}; }
.picto { position: absolute; right: 70px; top: 150px; width: 280px; height: 280px; border-radius: 28px; background: ${C.lilas}; display: grid; place-items: center; }
.picto svg { width: 240px; height: 240px; }
.pied { position: absolute; inset: auto 0 0 0; height: 84px; background: ${C.lilas}; display: flex; align-items: center; padding-left: 80px; gap: 16px; }
.point { width: 14px; height: 14px; border-radius: 50%; background: ${C.jaune}; }
.adresse { font-family: "Source Serif 4", serif; font-weight: 700; font-size: 29px; color: ${C.indigo}; }
</style></head><body>
<div class="bande"></div>
<div class="contenu">
  <div class="marque"><svg viewBox="0 0 240 240" aria-hidden="true">${PICTOS.logo.replace(/x="24" y="24" width="192" height="192" rx="42"/, 'x="0" y="0" width="240" height="240" rx="52"')}</svg>
    <span class="nom">Information citoyenne</span>${a.page === "index.html" ? "" : `<span class="rubrique">${echapper(a.rubrique)}</span>`}</div>
  <h1>${titre}</h1>
  <p class="sous-titre">${echapper(a.sousTitre)}</p>
</div>
<div class="picto"><svg viewBox="0 0 240 240" aria-hidden="true">${PICTOS[a.picto]}</svg></div>
<div class="pied"><span class="point"></span><span class="adresse">${echapper(adresse)}</span></div>
</body></html>`;
}

async function chargerPlaywright() {
  try { return await import("playwright"); } catch {
    return createRequire(import.meta.url)("/opt/node-tools/node_modules/playwright");
  }
}

export async function generer(noms = []) {
  const choix = noms.length ? APERCUS.filter((a) => noms.includes(a.page) || noms.includes(a.image)) : APERCUS;
  if (noms.length && choix.length !== noms.length) throw new Error("Page inconnue : " + noms.join(", "));
  const { chromium } = await chargerPlaywright();
  const browser = await chromium.launch();
  const erreurs = [];
  try {
    const page = await browser.newPage({ viewport: { width: LARGEUR, height: HAUTEUR }, deviceScaleFactor: 1 });
    for (const a of choix) {
      await page.setContent(pageHtml(a), { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // Titre trop long : taille réduite pas à pas jusqu'à laisser la place au sous-titre (jamais sous 52 px).
      await page.evaluate(() => {
        const h1 = document.querySelector("h1"), st = document.querySelector(".sous-titre");
        for (let taille = 76; taille > 52 && h1.getBoundingClientRect().bottom + 24 > st.getBoundingClientRect().top; taille -= 2) {
          h1.style.fontSize = taille - 2 + "px";
        }
      });
      const debordement = await page.evaluate(() => {
        const st = document.querySelector(".sous-titre").getBoundingClientRect(), h1 = document.querySelector("h1").getBoundingClientRect();
        return h1.bottom + 16 > st.top || st.bottom > 530;
      });
      if (debordement) erreurs.push(a.image + " : texte trop long pour l'image");
      const fichier = join(root, "assets/img", a.image);
      await page.screenshot({ path: fichier, type: "png", clip: { x: 0, y: 0, width: LARGEUR, height: HAUTEUR } });
      const poids = statSync(fichier).size;
      if (poids >= POIDS_MAX) erreurs.push(`${a.image} : ${poids} octets (maximum ${POIDS_MAX})`);
      console.log(`${a.image} : ${LARGEUR} × ${HAUTEUR}, ${Math.round(poids / 1024)} Ko`);
    }
  } finally {
    await browser.close();
  }
  if (erreurs.length) throw new Error(erreurs.join("\n"));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  generer(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
