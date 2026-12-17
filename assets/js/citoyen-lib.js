// Fonctions pures partagées par app.js (navigateur) et par les tests unitaires (Node).
// Aucune dépendance, aucun accès au DOM ni au réseau.
(function (root, factory) {
  "use strict";
  const lib = factory();
  if (typeof module === "object" && module.exports) module.exports = lib;
  else root.CitoyenLib = lib;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Schéma du jeu OFGL « Comptes des communes » : com_code, exer, type_de_budget,
  // agregat, montant et euros_par_habitant. Vérifié sur l'API réelle le 22/10/2026
  // (limit ≤ 100, offset + limit ≤ 10 000, CORS ouvert) ; voir AUDIT-TECHNIQUE.md, section V.
  const OFGL = {
    endpoint: "https://data.ofgl.fr/api/explore/v2.1/catalog/datasets/ofgl-base-communes/records",
    datasetPage: "https://data.ofgl.fr/explore/dataset/ofgl-base-communes/",
    fields: {
      insee: "com_code",
      year: "exer",
      budgetType: "type_de_budget",
      aggregate: "agregat",
      amount: ["montant"],
      perCapita: ["euros_par_habitant"]
    },
    mainBudgetCode: "Budget principal",
    // L'API Explore v2.1 d'Opendatasoft limite « limit » à 100 lignes par appel.
    pageSize: 100,
    maxPages: 20
  };

  const INSEE_CODE = /^(?:\d{5}|2[AB]\d{3})$/;

  function normalizeText(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[’‘`]/g, "'")
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("fr-FR")
      .trim();
  }

  function isInseeCode(value) {
    return INSEE_CODE.test(String(value ?? "").toUpperCase());
  }

  // Classe la saisie de recherche de commune : un nom ou un code postal (décision de Lucas du 10/12/2026 : le
  // code INSEE n'est plus cherché depuis la saisie, il faisait apparaître une autre commune dont le code INSEE
  // est égal au code postal tapé). Le type "insee" ne sert plus qu'à rouvrir une commune depuis l'adresse
  // (?commune=<code INSEE>).
  function classifyCommuneQuery(raw) {
    const value = String(raw ?? "").trim();
    if (!value) return { type: "empty", value: "" };
    if (/^\d{5}$/.test(value)) return { type: "postal", value };
    if (/^\d{1,4}$/.test(value) || /^2[AB]\d{0,2}$/i.test(value)) return { type: "partial-code", value };
    if (/^2[AB]\d{3}$/i.test(value)) return { type: "invalid-code", value };
    if (/^\d+$/.test(value)) return { type: "invalid-code", value };
    return { type: "name", value };
  }

  // Valide et nettoie la réponse de geo.api.gouv.fr ; fusionne plusieurs réponses
  // (code postal + code INSEE) sans doublon, l'identifiant étant le code INSEE.
  function mergeCommunes(lists) {
    const byCode = new Map();
    lists.forEach(({ communes, matchedBy }) => {
      if (!Array.isArray(communes)) return;
      communes.forEach((item) => {
        if (!item || typeof item.nom !== "string" || !isInseeCode(item.code)) return;
        const existing = byCode.get(item.code);
        if (existing) {
          if (!existing.matchedBy.includes(matchedBy)) existing.matchedBy.push(matchedBy);
          return;
        }
        byCode.set(item.code, {
          nom: item.nom,
          code: item.code,
          codeDepartement: typeof item.codeDepartement === "string" ? item.codeDepartement : null,
          codesPostaux: Array.isArray(item.codesPostaux) ? item.codesPostaux.filter((c) => typeof c === "string") : [],
          matchedBy: [matchedBy]
        });
      });
    });
    return [...byCode.values()];
  }

  // Recherche dans l'index compact du socle commun ([code INSEE, nom, département, codes postaux], lignes
  // triées par code INSEE) : même résultat que geo.api.gouv.fr, utilisé si ce service ne répond pas.
  // L'index est découpé (data/entities/recherche/) : socleSearchParts dit quels fichiers lire, assembleSocleIndex
  // les réunit ; le résultat est celui qu'aurait donné l'index complet.
  function searchSocleIndex(index, kind, limit) {
    const list = index && Array.isArray(index.communes) ? index.communes : [];
    const max = limit || 10;
    const toItem = ([code, nom, dep, cps]) => ({ code, nom, codeDepartement: dep, codesPostaux: cps });
    if (kind.type === "insee") {
      const value = String(kind.value).toUpperCase();
      return mergeCommunes([{ communes: list.filter((c) => c[0] === value).map(toItem), matchedBy: "code" }]).slice(0, max);
    }
    if (kind.type === "postal") {
      const value = String(kind.value);
      return mergeCommunes([{ communes: list.filter((c) => Array.isArray(c[3]) && c[3].includes(value)).map(toItem), matchedBy: "codePostal" }]).slice(0, max);
    }
    if (kind.type !== "name") return [];
    return mergeCommunes([{ communes: rankByName(list, kind.value, max).map(toItem), matchedBy: "nom" }]);
  }

  // Classement par nom : nom identique, puis début du nom, puis nom contenant la saisie ; ordre alphabétique dans
  // chaque groupe, ordre des codes INSEE entre noms identiques (tri stable). rows : [clé, nom, …].
  function rankByName(rows, value, max) {
    const q = normalizeText(value).replace(/-/g, " ");
    const norm = (n) => normalizeText(n).replace(/-/g, " ");
    const exact = [], starts = [], contains = [];
    rows.forEach((c) => {
      const n = norm(c[1]);
      if (n === q) exact.push(c); else if (n.startsWith(q)) starts.push(c); else if (n.includes(q)) contains.push(c);
    });
    const byName = (a, b) => a[1].localeCompare(b[1], "fr");
    return [...exact.sort(byName), ...starts.sort(byName), ...contains.sort(byName)].slice(0, max);
  }

  // Département d'un code INSEE (3 caractères outre-mer, 2 sinon, Corse 2A et 2B).
  function socleDepartment(code) {
    const value = String(code ?? "").toUpperCase();
    return value.startsWith("97") ? value.slice(0, 3) : value.slice(0, 2);
  }

  // Fichiers de département à lire pour une recherche (index découpé). manifest : data/entities/recherche/index.json ;
  // names : data/entities/recherche/noms.json, nécessaire seulement pour une recherche par nom (sinon null est
  // renvoyé pour une recherche par nom : charger noms.json puis rappeler). Départements rangés comme le manifeste.
  function socleSearchParts(manifest, kind, names, limit) {
    const deps = manifest && Array.isArray(manifest.departements) ? manifest.departements : [];
    const wanted = new Set();
    if (kind.type === "insee") {
      wanted.add(socleDepartment(String(kind.value).toUpperCase()));
    } else if (kind.type === "postal") {
      ((manifest && manifest.codes_postaux) || {})[String(kind.value).slice(0, 2)]?.forEach((d) => wanted.add(d));
    } else if (kind.type === "name") {
      if (!names || !Array.isArray(names.noms) || !Array.isArray(names.departements)) return null;
      const rows = [];
      names.departements.forEach((dep, i) => (names.noms[i] || []).forEach((nom) => rows.push([dep, nom])));
      rankByName(rows, kind.value, limit || 10).forEach((row) => wanted.add(row[0]));
    }
    return deps.filter((d) => wanted.has(d));
  }

  // Réunit des fichiers de département ({ communes: [...] }) en un index, dans l'ordre des départements donnés.
  function assembleSocleIndex(parts) {
    return { communes: (parts || []).flatMap((p) => (p && Array.isArray(p.communes) ? p.communes : [])) };
  }

  // Ensemble des noms de communes normalisés (pour detectTopic) : index complet ({ communes }) ou noms seuls
  // (data/entities/recherche/noms.json : { noms: [[noms d'un département], …] }).
  function communeNameSet(index) {
    const set = new Set();
    const add = (nom) => set.add(normalizeText(nom).replace(/-/g, " "));
    if (index && Array.isArray(index.noms)) index.noms.forEach((list) => (Array.isArray(list) ? list : []).forEach(add));
    (index && Array.isArray(index.communes) ? index.communes : []).forEach((c) => add(c[1]));
    return (name) => set.has(normalizeText(name).replace(/-/g, " "));
  }

  function buildOfglParams(inseeCode, offset) {
    if (!isInseeCode(inseeCode)) throw new Error("Code INSEE invalide");
    const f = OFGL.fields;
    return new URLSearchParams({
      where: f.insee + '="' + String(inseeCode).toUpperCase() + '" AND ' + f.budgetType + '="' + OFGL.mainBudgetCode + '"',
      limit: String(OFGL.pageSize),
      offset: String(offset || 0),
      order_by: f.year + " DESC, " + f.aggregate
    });
  }

  function ofglDatasetLink(inseeCode) {
    return OFGL.datasetPage + "?q=" + encodeURIComponent(String(inseeCode));
  }

  function firstDefined(row, keys) {
    for (const key of keys) {
      if (row && Object.prototype.hasOwnProperty.call(row, key) && row[key] !== null && row[key] !== undefined && row[key] !== "") {
        const number = Number(row[key]);
        return Number.isFinite(number) ? number : null;
      }
    }
    return null;
  }

  // Montant d'une ligne : null si absent (jamais 0 par défaut) ; 0 reste 0.
  function pickAmount(row) { return firstDefined(row, OFGL.fields.amount); }
  function pickPerCapita(row) { return firstDefined(row, OFGL.fields.perCapita); }

  // Contrôle l'exhaustivité et le périmètre des lignes reçues avant de choisir un exercice.
  function summarizeOfglRecords(records, totalCount, inseeCode) {
    const f = OFGL.fields;
    const rows = Array.isArray(records) ? records : [];
    const foreign = rows.filter((row) => row && row[f.insee] !== undefined && String(row[f.insee]).toUpperCase() !== String(inseeCode).toUpperCase());
    const own = rows.filter((row) => row && !foreign.includes(row));
    const complete = typeof totalCount !== "number" || rows.length >= totalCount;
    const years = [...new Set(own.map((row) => Number(row[f.year])).filter(Number.isFinite))].sort((a, b) => b - a);
    const latestYear = complete && years.length ? years[0] : null;
    const latestRecords = latestYear === null ? [] : own.filter((row) => Number(row[f.year]) === latestYear);
    return { received: rows.length, totalCount: typeof totalCount === "number" ? totalCount : null, complete, years, latestYear, latestRecords, foreignCount: foreign.length };
  }

  const PRIORITY_AGGREGATES = [
    "Recettes de fonctionnement", "Dépenses de fonctionnement", "Epargne brute", "Epargne nette",
    "Encours de dette", "Annuité de la dette", "Dépenses d'équipement", "Dépenses d'investissement",
    "Recettes d'investissement", "Frais de personnel"
  ];

  function selectPriorityAggregates(rows) {
    const f = OFGL.fields;
    const selected = [];
    PRIORITY_AGGREGATES.forEach((label) => {
      const found = rows.find((row) => normalizeText(row[f.aggregate]) === normalizeText(label));
      if (found) selected.push(found);
    });
    return selected;
  }

  // Comptes individuels des communes publiés par la DGFiP (exercice 2025) : chaque montant est donné
  // en milliers d'euros, en euros par habitant et avec la moyenne officielle de la strate (communes de
  // même taille et de même type de groupement). Libellés et codes : maquette officielle jointe au jeu.
  const DGFIP = {
    endpoint: "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/comptes-individuels-des-communes-fichier-global-2025/records",
    datasetPage: "https://data.economie.gouv.fr/explore/dataset/comptes-individuels-des-communes-fichier-global-2025/",
    // Codes « département » de la DGFiP pour l'outre-mer (vérifiés le 23/10/2026 : Pointe-à-Pitre,
    // Fort-de-France, Cayenne, Saint-Denis de La Réunion, Mamoudzou).
    overseas: { "971": "101", "972": "103", "973": "102", "974": "104", "976": "106" }
  };

  // Code INSEE → identifiants DGFiP { dep, icom } ; null si le code n'est pas couvert.
  function dgfipKey(inseeCode) {
    const code = String(inseeCode ?? "").toUpperCase();
    if (!isInseeCode(code)) return null;
    if (/^97/.test(code)) {
      const dep = DGFIP.overseas[code.slice(0, 3)];
      return dep ? { dep, icom: code.slice(2) } : null;
    }
    return { dep: "0" + code.slice(0, 2), icom: code.slice(2) };
  }

  function buildDgfipParams(inseeCode) {
    const key = dgfipKey(inseeCode);
    if (!key) throw new Error("Commune non couverte par les comptes individuels de la DGFiP");
    return new URLSearchParams({ where: 'dep="' + key.dep + '" and icom="' + key.icom + '"', limit: "2" });
  }

  // [libellé, champ en milliers d'euros] ; « f » + champ = euros par habitant, « m » + champ = moyenne de la strate.
  const DGFIP_PER_CAPITA = [
    ["Total des produits de fonctionnement", "prod"],
    ["dont impôts locaux", "impo1"],
    ["dont dotation globale de fonctionnement", "dgf"],
    ["Total des charges de fonctionnement", "charge"],
    ["dont charges de personnel", "perso"],
    ["dont achats et charges externes", "achat"],
    ["dont subventions versées", "subv"],
    ["Capacité d'autofinancement (CAF)", "caf"],
    ["Dépenses d'équipement", "equip"],
    ["Encours total de la dette au 31 décembre", "dette"],
    ["Annuité de la dette", "annu"]
  ];
  // Ratios de structure publiés (« r » + champ, strate : « rm » + champ), en % des produits ou des charges.
  const DGFIP_STRUCTURE = {
    charges: [["Charges de personnel", "perso"], ["Achats et charges externes", "achat"], ["Charges financières", "fin"], ["Contingents", "cont"], ["Subventions versées", "subv"]],
    produits: [["Impôts locaux", "impo1"], ["Autres impôts et taxes", "impo2"], ["Dotation globale de fonctionnement", "dgf"], ["Autres dotations et participations", "autdot"], ["Produits des services et du domaine", "pserdom"]]
  };
  // [libellé, produit (k€), €/hab., moyenne strate €/hab., taux voté, taux moyen de la strate]
  const DGFIP_TAXES = [
    ["Taxe foncière sur les propriétés bâties (avant application du coefficient correcteur)", "pfb", "fpfb", "mpfb", "tfb", "tmfb"],
    ["Taxe foncière sur les propriétés bâties (après application du coefficient correcteur)", "pfbcoco", "fpfbcoco", "mpfbcoco", null, null],
    ["Taxe foncière sur les propriétés non bâties", "pfnb", "fpfnb", "mpfnb", "tfnb", "tmfnb"],
    ["Taxe additionnelle à la taxe foncière sur les propriétés non bâties", "ptafnb", "fptafnb", "mptafnb", "tafnb", "mtmtafnb"],
    ["Taxe d'habitation (résidences secondaires et logements vacants)", "pth", "fpth", "mpth", "tth", "tmth"],
    ["Cotisation foncière des entreprises", "pcfe", "fpcfe", "mpcfe", "ttp", "tmtp"],
    ["Imposition forfaitaire sur les entreprises de réseau", "iferc", "fiferc", "miferc", null, null],
    ["Taxe sur les surfaces commerciales", "tascomc", "ftascomc", "mtascomc", null, null],
    ["Fraction de TVA (montant net)", "tvac", "ftvac", "mtvac", null, null]
  ];

  function num(row, key) {
    if (!key || !row || !Object.prototype.hasOwnProperty.call(row, key)) return null;
    const v = row[key];
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // Lecture d'une fiche DGFiP : valeurs publiées seulement (null si absentes, 0 conservé), aucun calcul.
  function readDgfip(record) {
    if (!record || typeof record !== "object") return null;
    return {
      year: record.an ? String(record.an) : null,
      population: num(record, "pop1"),
      strate: [record.nomsst1, record.nomsst2].filter((x) => typeof x === "string" && x).join(", ") || null,
      perCapita: DGFIP_PER_CAPITA.map(([label, k]) => ({ label, thousands: num(record, k), commune: num(record, "f" + k), strate: num(record, "m" + k) })),
      structure: Object.fromEntries(Object.entries(DGFIP_STRUCTURE).map(([group, list]) => [group, list.map(([label, k]) => ({ label, commune: num(record, "r" + k), strate: num(record, "rm" + k) }))])),
      // Taux : undefined quand la maquette DGFiP ne prévoit pas de taux pour cet impôt (« sans objet »).
      taxes: DGFIP_TAXES.map(([label, p, f, m, rate, mrate]) => ({ label, thousands: num(record, p), commune: num(record, f), strate: num(record, m), rate: rate ? num(record, rate) : undefined, strateRate: mrate ? num(record, mrate) : undefined }))
    };
  }

  // Taux de fiscalité directe locale par bénéficiaire (DGFiP, « Fiscalité locale des particuliers »,
  // issus du fichier REI). Définition de chaque code : notice du REI 2025 (TRACE_REI_2025.xlsx).
  const TAUX = {
    endpoint: "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/fiscalite-locale-des-particuliers/records",
    datasetPage: "https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/"
  };
  // [libellé, taxe foncière bâtie, taxe foncière non bâtie, taxe d'habitation] ; null = sans objet.
  const TAUX_ROWS = [
    ["Commune (taux voté)", "e12vote", "b12vote", "h12vote"],
    ["Intercommunalité à fiscalité propre (taux voté)", "e32vote", "b32vote", "h32vote"],
    ["Syndicats de communes", "e22", "b22", "h22"],
    ["Taxe spéciale d’équipement (établissement public foncier)", "e52", "b52", "h52"],
    ["Autres taxes spéciales d’équipement (Grand Paris, Guadeloupe, Martinique, Sud-Ouest)", "e52a", "b52a", "h52a"],
    ["Taxe GEMAPI (milieux aquatiques et inondations, intercommunalité)", "e52ggemapi", "b52ggemapi", "h52ggemapi"],
    ["Taxe additionnelle spéciale annuelle (Île-de-France)", "e52tasa", null, null],
    ["Taxe additionnelle au foncier non bâti (commune)", null, "b12tafnb", null],
    ["Taxe additionnelle au foncier non bâti (intercommunalité)", null, "b32tafnb", null],
    ["Taxe additionnelle au foncier non bâti (Métropole du Grand Paris)", null, "b32mgptafnb", null]
  ];

  function buildTauxParams(inseeCode) {
    if (!isInseeCode(inseeCode)) throw new Error("Code INSEE invalide");
    // Toutes les années servies (2021 à 2025 le 09/12/2026) : la plus récente sert à l'avis, les autres à l'historique.
    return new URLSearchParams({ where: 'insee_com="' + String(inseeCode).toUpperCase() + '"', order_by: "exercice desc", limit: "10" });
  }

  // Taux publiés seulement : null si absent, undefined si la taxe n'a pas cette composante (« sans objet »).
  function readTaux(record) {
    if (!record || typeof record !== "object") return null;
    const pick = (k) => (k ? num(record, k) : undefined);
    return {
      year: record.exercice ? String(record.exercice) : null,
      epci: typeof record.q03 === "string" && record.q03 ? record.q03 : null,
      rows: TAUX_ROWS.map(([label, tfb, tfnb, th]) => ({ label, tfb: pick(tfb), tfnb: pick(tfnb), th: pick(th) })),
      global: { tfb: num(record, "taux_global_tfb"), tfnb: num(record, "taux_global_tfnb"), th: num(record, "taux_global_th") },
      teom: num(record, "taux_plein_teom"),
      thMajoration: record.ind_majothrs === "OUI" ? num(record, "thsurtaxrstau") : undefined
    };
  }

  // Historique des taux de foncier bâti d'une commune (une ligne par exercice, du plus ancien au plus récent) ;
  // null quand un taux n'est pas publié, jamais 0 par défaut. Les lignes d'une autre commune sont écartées.
  function readTauxHistory(records, inseeCode) {
    const byYear = new Map();
    (Array.isArray(records) ? records : []).forEach((r) => {
      if (!r || typeof r !== "object" || !r.exercice) return;
      if (inseeCode && r.insee_com !== undefined && String(r.insee_com).toUpperCase() !== String(inseeCode).toUpperCase()) return;
      const year = String(r.exercice);
      if (byYear.has(year)) return;
      byYear.set(year, { year, commune: num(r, "e12vote"), interco: num(r, "e32vote"), teom: num(r, "taux_plein_teom"), global: num(r, "taux_global_tfb") });
    });
    return [...byYear.values()].sort((a, b) => a.year.localeCompare(b.year));
  }

  // Revalorisation forfaitaire annuelle des valeurs locatives cadastrales des locaux d'habitation (CGI, art.
  // 1518 bis), en %. Copie de data/indicators/revalorisation-valeurs-locatives.json (identité vérifiée par
  // tests/unit/taxe-reperes.test.cjs) : seules les années consignées avec une source officielle y figurent.
  const REVALORISATION = {
    "2023": 7.1,
    "2024": 3.9,
    "2025": 1.7,
    "2026": 0.8
  };

  // Position d'une valeur parmi des communes (agrégats Opendatasoft : deux requêtes légères, aucune liste
  // de communes téléchargée). « stats » : effectif, minimum, maximum, médiane ; « tranches » : nombre de
  // communes sous la valeur, à la valeur et au-dessus.
  function buildRepartitionParams(field, where, value) {
    if (!/^[a-z0-9_]+$/.test(field) || typeof value !== "number" || !Number.isFinite(value)) throw new Error("Paramètres de répartition invalides");
    const filtre = where + " and " + field + " is not null";
    return {
      stats: new URLSearchParams({ select: "count(*) as n, min(" + field + ") as mini, max(" + field + ") as maxi, median(" + field + ") as mediane", where: filtre, limit: "1" }),
      tranches: new URLSearchParams({ select: "count(*) as n", group_by: "range(" + field + ", *, " + value + ", " + (value + 0.000001).toFixed(7) + ", *) as tranche", where: filtre, limit: "10" })
    };
  }

  // Lecture des deux réponses : null si l'une manque ou si les tranches ne retombent pas sur l'effectif.
  function readRepartition(statsPayload, tranchesPayload) {
    const s = statsPayload && Array.isArray(statsPayload.results) ? statsPayload.results[0] : null;
    const t = tranchesPayload && Array.isArray(tranchesPayload.results) ? tranchesPayload.results : null;
    if (!s || !t) return null;
    const n = num(s, "n");
    const out = { n, min: num(s, "mini"), max: num(s, "maxi"), median: num(s, "mediane"), below: 0, equal: 0, above: 0 };
    if (!n || out.min === null || out.max === null) return null;
    for (const row of t) {
      const label = typeof (row && row.tranche) === "string" ? row.tranche : "";
      const count = num(row, "n");
      if (count === null) return null;
      if (/^\[\s*\*/.test(label)) out.below += count;
      else if (/\*\s*\[$/.test(label)) out.above += count;
      else if (/^\[/.test(label)) out.equal += count;
      else return null;
    }
    return out.below + out.equal + out.above === n ? out : null;
  }

  // Dépenses réelles du budget principal d'une commune, par grande nature (agrégats OFGL). Les sept postes
  // retombent sur « Dépenses totales » de l'OFGL (vérifié sur Fameck, exercices 2024 et 2025, le 09/12/2026).
  const DEPENSES_POSTES = [
    ["personnel", "Frais de personnel", "Personnel (salaires et charges)"],
    ["achats", "Achats et charges externes", "Achats, énergie, entretien, prestations"],
    ["intervention", "Dépenses d'intervention", "Subventions, aides et participations versées"],
    ["interets", "Charges financières", "Intérêts de la dette"],
    ["autresFonct", "Autres dépenses de fonctionnement", "Autres dépenses courantes"],
    ["investissement", "Dépenses d'investissement hors remb", "Investissement (travaux, équipements)"],
    ["capital", "Remboursements d'emprunts hors GAD", "Remboursement du capital de la dette"]
  ];
  const DEPENSES_TOTAL = "Dépenses totales";

  function buildDepensesParams(inseeCode) {
    if (!isInseeCode(inseeCode)) throw new Error("Code INSEE invalide");
    const f = OFGL.fields;
    const noms = DEPENSES_POSTES.map((p) => p[1]).concat(DEPENSES_TOTAL).map((n) => '"' + n.replace(/"/g, "") + '"').join(", ");
    return new URLSearchParams({
      select: f.year + ", " + f.aggregate + ", " + f.amount[0] + ", epci_code, epci_name",
      where: f.insee + '="' + String(inseeCode).toUpperCase() + '" AND ' + f.budgetType + '="' + OFGL.mainBudgetCode + '" AND ' + f.aggregate + " in (" + noms + ")",
      order_by: f.year + " DESC, " + f.aggregate,
      limit: "16"
    });
  }

  // Dernier exercice reçu : chaque poste et sa part dans la somme des postes. Incomplet (complete: false,
  // aucune part) si un poste manque ou si la somme s'écarte de plus de 1 % du total publié.
  function readDepenses(rows) {
    const f = OFGL.fields;
    const list = Array.isArray(rows) ? rows : [];
    const years = [...new Set(list.map((r) => Number(r && r[f.year])).filter(Number.isFinite))].sort((a, b) => b - a);
    if (!years.length) return null;
    const year = years[0];
    const ofYear = list.filter((r) => Number(r[f.year]) === year);
    const amountOf = (name) => { const row = ofYear.find((r) => normalizeText(r[f.aggregate]) === normalizeText(name)); return row ? pickAmount(row) : null; };
    const postes = DEPENSES_POSTES.map(([key, agregat, label]) => ({ key, agregat, label, amount: amountOf(agregat) }));
    const total = amountOf(DEPENSES_TOTAL);
    const missing = postes.filter((p) => p.amount === null).map((p) => p.agregat);
    const sum = postes.reduce((s, p) => s + (p.amount || 0), 0);
    const coherent = !missing.length && sum > 0 && postes.every((p) => p.amount >= 0) && (total === null || Math.abs(sum - total) <= Math.abs(total) * 0.01);
    if (coherent) postes.forEach((p) => { p.share = p.amount / sum * 100; });
    return { year: String(year), total, sum, postes, missing, complete: coherent };
  }

  // Fiche financière standard d'une commune, sur le modèle de la fiche pilote de Fameck (schéma 1.1.0 :
  // indicateurs du dernier exercice, ratios calculés, série annuelle, provenance). Même structure et même
  // règle pour toutes les communes ; seules les valeurs publiées par l'OFGL (budget principal) sont reprises.
  // [identifiant, agrégat OFGL, libellé, clé de la série annuelle, définition]
  const COMMUNE_INDICATORS = [
    ["operating_revenue", "Recettes de fonctionnement", "Recettes de fonctionnement", "revenue", "Ressources courantes de l'exercice : impôts et taxes, dotations, participations, produits des services."],
    ["operating_expenses", "Dépenses de fonctionnement", "Dépenses de fonctionnement", "expense", "Coût courant des services : personnel, achats, charges financières, subventions versées."],
    ["gross_savings", "Epargne brute", "Épargne brute", "gross_savings", "Ressource dégagée par le fonctionnement, avant remboursement du capital de la dette."],
    ["net_savings", "Epargne nette", "Épargne nette", "net_savings", "Épargne brute après remboursement du capital de la dette."],
    ["investment_expenses", "Dépenses d'investissement", "Dépenses d'investissement", "investment_expense", "Dépenses d'investissement de l'exercice (équipement, subventions d'équipement, autres)."],
    ["equipment_expenses", "Dépenses d'équipement", "Dépenses d'équipement", "equipment_expense", "Acquisitions et travaux sur le patrimoine de la commune ; une partie de l'investissement."],
    ["investment_revenue", "Recettes d'investissement", "Recettes d'investissement", "investment_revenue", "Ressources d'investissement de l'exercice, emprunts compris."],
    ["debt_outstanding", "Encours de dette", "Encours de dette", "debt", "Capital restant dû à la fin de l'exercice."],
    ["debt_repayment", "Remboursements d'emprunts hors GAD", "Remboursement du capital de la dette", "debt_repayment", "Capital des emprunts remboursé dans l'année (hors gestion active de la dette)."],
    ["debt_service", "Annuité de la dette", "Annuité de la dette", "debt_service", "Montant payé dans l'année au titre de la dette : en général capital remboursé et intérêts."],
    ["working_capital", "Fonds de roulement", "Fonds de roulement", "working_capital", "Indicateur du financement à moyen terme, distinct de la trésorerie mobilisable."],
    ["local_taxes", "Impôts locaux", "Impôts locaux", "local_taxes", "Produit des impôts locaux perçus par la commune."],
    ["dgf", "Dotation globale de fonctionnement", "Dotation globale de fonctionnement", "dgf", "Principale dotation de l'État aux collectivités."],
    ["staff_costs", "Frais de personnel", "Frais de personnel", "staff_costs", "Rémunérations et charges du personnel."]
  ];
  // 2.1.0 : ajout du statut, des limites et des dates de chaque indicateur (aucun montant modifié).
  const COMMUNE_DATASET_VERSION = "2.1.0";

  // Statut, limites et dates de chaque indicateur de la fiche communale. Toutes les communes sont servies de
  // la même façon (lecture de l'API de l'OFGL au moment de l'affichage) : ces métadonnées ne dépendent que de
  // l'identifiant de l'indicateur et de la date de récupération, elles valent donc pour les 34 875 communes.
  // Seul ce que les sources permettent d'affirmer est écrit : aucune vérification à la main n'est consignée
  // (data/sources.json : lecture automatique, décision du propriétaire du 09/12/2026), la date de vérification reste donc null.
  const INDICATOR_STATUS = {
    source: {
      code: "repris_source_officielle_non_verifie",
      label: "Repris de la source officielle (OFGL) par lecture automatique, non vérifié à la main"
    },
    calcul: {
      code: "calcule_par_le_site_non_verifie",
      label: "Calculé par le site à partir des totaux publiés par l'OFGL, non vérifié à la main"
    }
  };
  const VERIFICATION_DATE_ABSENTE = "Non consignée : aucune vérification à la main n'est enregistrée pour ce chiffre.";
  const LIMIT_BUDGET = "Budget principal seulement : les budgets annexes ne sont pas inclus.";
  const LIMIT_EUROS = "Euros courants, non corrigés de l'inflation.";
  const LIMIT_AGREGAT = "Agrégat calculé par l'OFGL à partir des comptes de gestion de la DGFiP, et non écriture comptable détaillée.";
  const LIMIT_CALCUL = "Calcul du site à partir de totaux publiés : ce n'est pas un chiffre publié par l'OFGL.";
  // [type, limites propres à l'indicateur] ; les limites communes (périmètre, unité, nature) sont ajoutées ensuite.
  const INDICATOR_QUALITY = {
    operating_revenue: ["source", ["Total de l'année : il ne dit pas si une hausse vient des impôts, des dotations, des tarifs ou d'autres causes."]],
    operating_expenses: ["source", ["Total sans le détail des postes : il ne mesure ni le niveau ni la qualité des services."]],
    gross_savings: ["source", ["Ce n'est pas une somme libre : elle sert d'abord à rembourser le capital des emprunts.", "Elle peut différer de la simple différence recettes − dépenses : la définition de l'OFGL prévaut."]],
    net_savings: ["source", ["Ce n'est pas l'argent disponible sur le compte bancaire de la commune."]],
    investment_expenses: ["source", ["Total d'une seule année : il ne dit ni l'utilité des projets ni l'état du patrimoine."]],
    equipment_expenses: ["source", ["Une partie de l'investissement seulement, pas son total."]],
    investment_revenue: ["source", ["Peut comprendre des emprunts : un emprunt finance l'investissement mais augmente la dette."]],
    debt_outstanding: ["source", ["Stock à la fin de l'exercice (capital restant dû), et non dépense de l'année : ne pas le comparer directement aux dépenses annuelles.", "Il ne dit ni le taux ni la durée des emprunts."]],
    debt_repayment: ["source", ["Capital seulement : les intérêts ne sont pas compris.", "Hors gestion active de la dette (renégociations, refinancements)."]],
    debt_service: ["source", ["Somme payée dans l'année, et non dette restante.", "En général capital remboursé et intérêts, comme dans le glossaire ; le périmètre précis de cet agrégat est décrit dans la documentation de l'OFGL."]],
    working_capital: ["source", ["Il ne donne pas la trésorerie mobilisable à une date donnée."]],
    local_taxes: ["source", ["Produit perçu par la commune seulement : les impôts perçus par l'intercommunalité ou d'autres organismes n'y sont pas.", "Il ne donne pas les taux votés (voir la fiche DGFiP)."]],
    dgf: ["source", ["Dotation globale de fonctionnement seulement : les autres dotations et participations n'y sont pas."]],
    staff_costs: ["source", ["Dépend des compétences exercées et des services gérés en direct : il ne mesure ni l'efficacité ni la qualité des services."]],
    gross_savings_rate: ["calcul", ["Il ne dit pas si les services sont suffisants ni si les investissements sont utiles."]],
    debt_to_gross_savings: ["calcul", ["Durée théorique : elle suppose que toute l'épargne brute rembourse la dette, ce qui n'arrive jamais en pratique.", "Non calculable si l'épargne brute est nulle ou négative."]],
    staff_to_operating_expenses: ["calcul", ["Il ne mesure, à lui seul, ni la productivité ni la qualité du service."]],
    debt_per_capita: ["calcul", ["Stock rapporté à la population de l'exercice retenue par l'OFGL : ce n'est pas une dette personnelle des habitants.", LIMIT_EUROS]],
    operating_gap: ["calcul", ["Simple soustraction des deux totaux : elle peut différer de l'épargne brute officielle, dont la définition comptable est plus précise.", LIMIT_EUROS]]
  };

  // Métadonnées d'un indicateur : statut, limites, date de récupération de la source et date de vérification
  // à la main (null tant qu'aucune n'est consignée). Renvoie null pour un identifiant inconnu.
  function indicatorQuality(id, retrievedAt) {
    const entry = INDICATOR_QUALITY[id];
    if (!entry) return null;
    const [kind, own] = entry;
    const status = INDICATOR_STATUS[kind];
    const common = kind === "source" ? [LIMIT_BUDGET, LIMIT_EUROS, LIMIT_AGREGAT] : [LIMIT_CALCUL, LIMIT_BUDGET];
    return {
      status: status.code,
      status_label: status.label,
      limits: own.concat(common.filter((l) => !own.includes(l))),
      retrieved_at: typeof retrievedAt === "string" && retrievedAt ? retrievedAt : null,
      verification_date: null,
      verification_date_label: VERIFICATION_DATE_ABSENTE
    };
  }

  // Date lisible (« 7 décembre 2026 », heure de Paris) ; « non consignée » si absente ou illisible.
  function formatQualityDate(iso) {
    const date = typeof iso === "string" && iso ? new Date(iso) : null;
    if (!date || Number.isNaN(date.getTime())) return "non consignée";
    // « 1er » : usage typographique français pour le premier jour du mois.
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(date).replace(/^1 /, "1er ");
  }

  // Ratio calculé seulement si le numérateur et un dénominateur strictement positif sont publiés.
  const cents = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
  function ratioOf(a, b, factor) {
    return Number.isFinite(a) && Number.isFinite(b) && b > 0 ? a / b * factor : null;
  }

  // commune : { code, nom, ... } (géographie) ; rows : lignes OFGL (budget principal) ; totalCount :
  // nombre de lignes annoncé. Renvoie null si la série n'est pas exploitable (réponse incomplète).
  function buildCommuneDataset(commune, rows, totalCount, retrievedAt) {
    const code = String(commune && commune.code || "").toUpperCase();
    const summary = summarizeOfglRecords(rows, totalCount, code);
    if (!summary.complete || summary.latestYear === null) return null;
    const f = OFGL.fields;
    const own = (Array.isArray(rows) ? rows : []).filter((r) => r && String(r[f.insee] ?? code).toUpperCase() === code && (!r[f.budgetType] || r[f.budgetType] === OFGL.mainBudgetCode));
    const byKey = new Map();
    own.forEach((r) => byKey.set(Number(r[f.year]) + "|" + normalizeText(r[f.aggregate]), r));
    const row = (year, aggregate) => byKey.get(year + "|" + normalizeText(aggregate)) || null;
    const years = summary.years.slice().sort((a, b) => a - b);
    const population = (year) => {
      const r = own.find((x) => Number(x[f.year]) === year && Number.isFinite(Number(x.ptot)));
      return r ? Number(r.ptot) : null;
    };
    const latest = summary.latestYear;
    const series = years.map((year) => {
      const entry = { year, population: population(year) };
      COMMUNE_INDICATORS.forEach(([, aggregate, , key]) => { const r = row(year, aggregate); entry[key] = r ? cents(pickAmount(r)) : null; });
      entry.savings_rate = ratioOf(entry.gross_savings, entry.revenue, 100);
      entry.debt_years = ratioOf(entry.debt, entry.gross_savings, 1);
      entry.debt_per_capita = ratioOf(entry.debt, entry.population, 1);
      return entry;
    });
    const last = series[series.length - 1];
    return {
      schema_version: COMMUNE_DATASET_VERSION,
      dataset_id: "commune-" + code + "-finances",
      title: "Repères budgétaires de " + (commune.nom || code) + " — série " + years[0] + "-" + latest,
      entity: {
        name: commune.nom || null,
        insee_code: code,
        postal_codes: Array.isArray(commune.codesPostaux) ? commune.codesPostaux.slice() : [],
        department_code: commune.codeDepartement || null
      },
      display_year: latest,
      budget_scope: "budget principal",
      currency: "EUR",
      indicators: COMMUNE_INDICATORS.map(([id, aggregate, label, key, definition]) => {
        const r = row(latest, aggregate);
        return { id, label, source_aggregate: aggregate, value_eur: r ? cents(pickAmount(r)) : null, value_per_capita_eur: r ? cents(pickPerCapita(r)) : null, definition, ...indicatorQuality(id, retrievedAt) };
      }),
      calculated_indicators: [
        { id: "gross_savings_rate", label: "Taux d'épargne brute", value_percent: last.savings_rate, formula: "Épargne brute / recettes de fonctionnement × 100" },
        { id: "debt_to_gross_savings", label: "Capacité de désendettement", value_years: last.debt_years, formula: "Encours de dette / épargne brute" },
        { id: "staff_to_operating_expenses", label: "Frais de personnel / dépenses de fonctionnement", value_percent: ratioOf(last.staff_costs, last.expense, 100), formula: "Frais de personnel / dépenses de fonctionnement × 100" },
        { id: "debt_per_capita", label: "Dette par habitant", value_eur: last.debt_per_capita, formula: "Encours de dette / population de l'exercice (OFGL)" }
      ].map((c) => ({ ...c, ...indicatorQuality(c.id, retrievedAt) })),
      annual_series: series,
      provenance: {
        source_publisher: "OFGL — Observatoire des finances et de la gestion publique locales",
        official_dataset_url: OFGL.datasetPage,
        dataset_link_for_entity: ofglDatasetLink(code),
        primary_data_origin: "DGFiP, comptes de gestion (agrégats calculés par l'OFGL)",
        retrieved_at: retrievedAt || null,
        rows_received: summary.received,
        rows_announced: summary.totalCount
      },
      notes: [
        "Montants en euros courants, budget principal seulement (budgets annexes exclus).",
        "Une valeur absente vaut null (« non disponible »), jamais 0.",
        "Population de la série annuelle : population totale retenue par l'OFGL pour chaque exercice (champ ptot). Elle peut différer de la population légale 2026 du socle commun (DGCL) et de celle de la fiche DGFiP (champ pop1).",
        "Les ratios sont calculés uniquement à partir des valeurs publiées ; ils ne constituent pas un jugement sur la gestion."
      ]
    };
  }

  // ---------- Ma commune sur plusieurs années (09/12/2026) ----------
  // Quatre séries de la fiche standard (annual_series), sur les cinq dernières années d'écart quand elles sont
  // publiées (exercices 2018 à 2025 servis par l'OFGL le 09/12/2026, donc 2020 à 2025). Euros courants.
  // [clé de la série, libellé, sujet de la phrase, accord : « f » féminin singulier, « p » pluriel]
  const TREND_SERIES = [
    ["debt", "Dette (encours en fin d'année)", "La dette", "f"],
    ["investment_expense", "Dépenses d'investissement", "Les dépenses d'investissement", "p"],
    ["gross_savings", "Épargne brute", "L'épargne brute", "f"],
    ["revenue", "Recettes de fonctionnement", "Les recettes de fonctionnement", "p"]
  ];
  const TREND_SPAN = 5;
  const PCT1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  // « de Fameck », « d'Hayange », « du Havre », « des Mureaux » : complément du nom d'une commune.
  function deCommune(nom) {
    const n = String(nom || "").trim();
    if (!n) return "de la commune";
    if (/^Le /.test(n)) return "du " + n.slice(3);
    if (/^Les /.test(n)) return "des " + n.slice(4);
    return /^[AEIOUYÀÂÉÈÊÎÔÛaeiouyh]/.test(n) && !/^H[a-z]/.test(n) ? "d'" + n : "de " + n;
  }

  // Phrase d'évolution d'une série entre sa première et sa dernière valeur publiées (null si non calculable).
  function trendSentence(subject, agreement, nom, first, last) {
    const who = subject + " " + deCommune(nom);
    const plural = agreement === "p";
    if (!first || !last || first.year === last.year) return who + " : évolution non calculable (une seule année publiée).";
    const pct = percentChange(last.value, first.value);
    if (pct === null) return who + " : évolution non calculable entre " + first.year + " et " + last.year + " (valeur de départ nulle ou négative).";
    if (Math.abs(pct) < 0.05) return who + (plural ? " sont restées stables" : " est restée stable") + " entre " + first.year + " et " + last.year + " (euros courants).";
    return who + (plural ? " ont " : " a ") + (pct > 0 ? "augmenté" : "baissé") + " de " + PCT1.format(Math.abs(pct)) + " % entre " + first.year + " et " + last.year + " (euros courants).";
  }

  // dataset : fiche de buildCommuneDataset. Renvoie les années retenues, les quatre séries et leurs phrases ;
  // une valeur absente reste null (jamais 0) et n'entre pas dans l'évolution.
  function communeTrend(dataset, span) {
    if (!dataset || !Array.isArray(dataset.annual_series) || !dataset.annual_series.length) return null;
    const width = Number.isInteger(span) && span > 0 ? span : TREND_SPAN;
    const series = dataset.annual_series.slice().sort((a, b) => a.year - b.year);
    const to = series[series.length - 1].year;
    const kept = series.filter((y) => y.year >= to - width);
    const nom = dataset.entity && dataset.entity.name ? dataset.entity.name : null;
    const indicators = TREND_SERIES.map(([key, label, subject, agreement]) => {
      const points = kept.map((y) => ({ year: y.year, value: Number.isFinite(y[key]) ? y[key] : null }));
      const known = points.filter((p) => p.value !== null);
      const first = known[0] || null;
      const last = known[known.length - 1] || null;
      const pct = first && last && first.year !== last.year ? percentChange(last.value, first.value) : null;
      return { key, label, points, first, last, pct, sentence: trendSentence(subject, agreement, nom, first, last) };
    });
    return { from: kept[0].year, to, years: kept.map((y) => y.year), available: series.map((y) => y.year), indicators, headline: indicators[0].sentence };
  }

  // ---------- Intercommunalité de la commune (OFGL, groupements à fiscalité propre) ----------
  // Jeu « Comptes des groupements à fiscalité propre 2018-2025 » (champs relevés le 09/12/2026 : siren, exer,
  // type_de_budget, agregat, montant, euros_par_habitant, ptot, epci_name). L'intercommunalité de la commune est lue
  // dans les lignes OFGL de la commune (epci_code : code SIREN de l'EPCI au 1er janvier 2025, comme les comptes).
  const OFGL_GFP = {
    endpoint: "https://data.ofgl.fr/api/explore/v2.1/catalog/datasets/ofgl-base-gfp/records",
    datasetPage: "https://data.ofgl.fr/explore/dataset/ofgl-base-gfp/"
  };
  const SIREN = /^\d{9}$/;

  // { siren, name } de l'intercommunalité indiquée par l'OFGL pour la commune (exercice le plus récent), ou null.
  function epciOfCommune(rows) {
    const list = (Array.isArray(rows) ? rows : []).filter((r) => r && SIREN.test(String(r.epci_code || "")));
    if (!list.length) return null;
    const latest = list.slice().sort((a, b) => Number(b[OFGL.fields.year]) - Number(a[OFGL.fields.year]))[0];
    return { siren: String(latest.epci_code), name: typeof latest.epci_name === "string" && latest.epci_name ? latest.epci_name : null };
  }

  // Un seul appel : sept postes de dépenses, leur total et l'encours de dette du budget principal (deux exercices au plus).
  function buildEpciParams(siren) {
    if (!SIREN.test(String(siren || ""))) throw new Error("Code SIREN invalide");
    const noms = DEPENSES_POSTES.map((p) => p[1]).concat(DEPENSES_TOTAL, "Encours de dette").map((n) => '"' + n.replace(/"/g, "") + '"').join(", ");
    return new URLSearchParams({
      select: "exer, agregat, montant, euros_par_habitant, ptot, epci_name",
      where: 'siren="' + siren + '" AND type_de_budget="' + OFGL.mainBudgetCode + '" AND agregat in (' + noms + ")",
      order_by: "exer DESC, agregat",
      limit: "18"
    });
  }

  // Nom précédé de son article dans une phrase : « la Communauté d'agglomération du Val de Fensch », « la Métropole
  // de Lyon » ; les sigles (« CA du Val de Fensch ») restent tels quels.
  function epciLabel(name) {
    const n = String(name || "").trim();
    if (!n) return null;
    return /^(Communaut[ée]|M[ée]tropole|Eurom[ée]tropole)(?=\s|$)/i.test(n) ? "la " + n : n;
  }

  // Dépenses (mêmes règles que readDepenses) et dette du dernier exercice reçu ; null si rien d'exploitable.
  function readEpci(rows, siren) {
    const list = Array.isArray(rows) ? rows : [];
    const depenses = readDepenses(list);
    if (!depenses) return null;
    const f = OFGL.fields;
    const ofYear = list.filter((r) => String(Number(r[f.year])) === depenses.year);
    const debtRow = ofYear.find((r) => normalizeText(r[f.aggregate]) === normalizeText("Encours de dette")) || null;
    const named = ofYear.find((r) => typeof r.epci_name === "string" && r.epci_name);
    const pop = ofYear.find((r) => Number.isFinite(Number(r.ptot)) && r.ptot !== null && r.ptot !== "");
    return {
      siren: siren || null,
      name: named ? named.epci_name : null,
      label: named ? epciLabel(named.epci_name) : null,
      year: depenses.year,
      population: pop ? Number(pop.ptot) : null,
      depenses,
      debt: debtRow ? pickAmount(debtRow) : null,
      debtPerCapita: debtRow ? pickPerCapita(debtRow) : null
    };
  }

  // ---------- Fiche à partager : « <Commune> en 5 chiffres » ----------
  const SITE_URL = "https://tuzilucas.github.io/Citoyen/";
  function communePageUrl(code) {
    return SITE_URL + "commune.html?commune=" + encodeURIComponent(String(code || "").toUpperCase());
  }
  const EUR0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const PCT2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Cinq chiffres, chacun avec son année et sa source ; un chiffre absent garde value null et n'entre pas dans le
  // texte à partager. dataset : buildCommuneDataset ; dgfip : readDgfip ; socle : entité du socle commun (DGCL).
  function ficheCommune(input) {
    const { commune, dataset, dgfip, socle, rows } = input || {};
    const code = String((commune && commune.code) || (dataset && dataset.entity && dataset.entity.insee_code) || "").toUpperCase();
    const nom = (commune && commune.nom) || (dataset && dataset.entity && dataset.entity.name) || code;
    const ind = (id) => (dataset && Array.isArray(dataset.indicators) ? dataset.indicators.find((i) => i.id === id) : null) || null;
    const ofglYear = dataset ? String(dataset.display_year) : null;
    const OFGL_SRC = "OFGL (calcul OFGL - source DGFiP)";
    const debt = ind("debt_outstanding");
    const savings = ind("gross_savings");
    const invest = ind("investment_expenses");
    // Montant par habitant non arrondi (lignes OFGL brutes, si fournies) : même arrondi que les cartes de la page.
    const perCapita = (indicator) => {
      if (!indicator) return null;
      const f = OFGL.fields;
      const raw = (Array.isArray(rows) ? rows : []).find((r) => r && String(Number(r[f.year])) === ofglYear && normalizeText(r[f.aggregate]) === normalizeText(indicator.source_aggregate));
      const v = raw ? pickPerCapita(raw) : null;
      return v !== null ? v : indicator.value_per_capita_eur;
    };
    const tfb = dgfip && Array.isArray(dgfip.taxes) && dgfip.taxes[0] ? dgfip.taxes[0].rate : null;
    const pop = socle && socle.population && Number.isFinite(socle.population.municipale) ? socle.population.municipale : null;
    const popYear = socle && socle.population && /^\d{4}/.test(String(socle.population.en_vigueur_au || "")) ? String(socle.population.en_vigueur_au).slice(0, 4) : null;
    const euro = (v) => (Number.isFinite(v) ? EUR0.format(v) + " €" : null);
    const items = [
      { id: "dette-par-habitant", label: "Dette par habitant", value: perCapita(debt), unit: "€", year: ofglYear, source: OFGL_SRC, note: "encours au 31 décembre ÷ population de l'exercice (OFGL)" },
      { id: "epargne-brute", label: "Épargne brute", value: savings ? savings.value_eur : null, unit: "€", year: ofglYear, source: OFGL_SRC, note: "ce qui reste des recettes courantes après les dépenses courantes" },
      { id: "investissement-par-habitant", label: "Investissement par habitant", value: perCapita(invest), unit: "€", year: ofglYear, source: OFGL_SRC, note: "dépenses d'investissement ÷ population de l'exercice (OFGL)" },
      { id: "taux-foncier-bati", label: "Taux de taxe foncière (bâti) de la commune", value: Number.isFinite(tfb) ? tfb : null, unit: "%", year: dgfip && dgfip.year ? String(dgfip.year) : null, source: "DGFiP (comptes individuels des communes)", note: "taux voté par la commune, hors intercommunalité et autres colonnes de l'avis" },
      { id: "population", label: "Population", value: pop, unit: "habitants", year: popYear, source: "DGCL (population municipale au 1er janvier " + (popYear || "") + ")", note: "population légale" }
    ].map((it) => {
      const ok = Number.isFinite(it.value) && it.year && it.source;
      const display = !ok ? "Non disponible" : it.unit === "%" ? PCT2.format(it.value) + " %" : it.unit === "habitants" ? EUR0.format(it.value) + " habitants" : euro(it.value);
      return { ...it, value: ok ? it.value : null, display };
    });
    return { code, nom, title: nom + " en 5 chiffres", url: communePageUrl(code), items, scope: "Budget principal, euros courants, dernier exercice publié." };
  }

  // Texte prêt à coller (réseau social, groupe local) : chaque chiffre avec son année et sa source, puis le lien.
  function ficheTexte(fiche) {
    if (!fiche) return "";
    const lines = [fiche.title + " (sources officielles)"];
    fiche.items.filter((it) => it.value !== null).forEach((it) => lines.push("• " + it.label + " : " + it.display + " (" + it.year + ", " + it.source.replace(/ \(.*\)$/, "") + ")"));
    const absents = fiche.items.filter((it) => it.value === null).map((it) => it.label.toLowerCase());
    if (absents.length) lines.push("Non disponible : " + absents.join(", ") + ".");
    lines.push(fiche.scope + " Sources : OFGL (calcul OFGL - source DGFiP), DGFiP, DGCL.");
    lines.push("Détail, définitions et sources : " + fiche.url);
    return lines.join("\n");
  }

  // Contrôle du format des réponses d'API. Si une source renomme un champ ou un agrégat, la lecture ne trouve plus
  // rien et toutes les lignes passeraient à « Non disponible » sans explication : ces fonctions disent ce qui manque,
  // pour qu'une alerte « format inattendu » soit affichée. Elles ne corrigent ni ne devinent aucune valeur.
  const has = (rows, key) => rows.some((r) => Object.prototype.hasOwnProperty.call(r, key));

  // OFGL : champs indispensables (code, exercice, agrégat, montant), champs utiles (montant par habitant,
  // population de l'exercice) et au moins un agrégat connu du site.
  function checkOfglFormat(records) {
    const rows = (Array.isArray(records) ? records : []).filter((r) => r && typeof r === "object");
    if (!rows.length) return { ok: true, missingFields: [], missingOptional: [], knownAggregates: 0 };
    const f = OFGL.fields;
    const missingFields = [f.insee, f.year, f.aggregate].filter((k) => !has(rows, k));
    if (!f.amount.some((k) => has(rows, k))) missingFields.push(f.amount.join(" ou "));
    const missingOptional = [];
    if (!f.perCapita.some((k) => has(rows, k))) missingOptional.push(f.perCapita.join(" ou "));
    if (!has(rows, "ptot")) missingOptional.push("ptot");
    const known = new Set(COMMUNE_INDICATORS.map((i) => normalizeText(i[1])).concat(PRIORITY_AGGREGATES.map(normalizeText)));
    const knownAggregates = new Set(rows.map((r) => normalizeText(r[f.aggregate])).filter((a) => known.has(a))).size;
    return { ok: !missingFields.length && !missingOptional.length && knownAggregates > 0, missingFields, missingOptional, knownAggregates };
  }

  // Familles de champs d'une fiche DGFiP : une famille entièrement absente signale un changement de format
  // (un champ isolé peut manquer dans une fiche réelle, par exemple « rimpo2 »).
  function dgfipFamilies() {
    const pc = DGFIP_PER_CAPITA.map(([, k]) => k);
    const st = Object.values(DGFIP_STRUCTURE).flat().map(([, k]) => k);
    return [
      ["montants en milliers d'euros", pc],
      ["montants par habitant", pc.map((k) => "f" + k)],
      ["moyennes de la strate", pc.map((k) => "m" + k)],
      ["ratios de structure", st.map((k) => "r" + k)],
      ["ratios de structure de la strate", st.map((k) => "rm" + k)],
      ["produits des impôts", DGFIP_TAXES.map((t) => t[1])],
      ["taux votés", DGFIP_TAXES.map((t) => t[4]).filter(Boolean)]
    ];
  }
  function checkDgfipFormat(record) {
    if (!record || typeof record !== "object") return { ok: false, missingFields: ["fiche"], missingOptional: [] };
    const rows = [record];
    const missingFields = ["an", "pop1"].filter((k) => !has(rows, k))
      .concat(dgfipFamilies().filter(([, keys]) => !keys.some((k) => has(rows, k))).map(([label]) => label));
    return { ok: !missingFields.length, missingFields, missingOptional: [] };
  }
  function checkTauxFormat(record) {
    if (!record || typeof record !== "object") return { ok: false, missingFields: ["fiche"], missingOptional: [] };
    const rows = [record];
    const rateKeys = TAUX_ROWS.flatMap((r) => r.slice(1)).filter(Boolean);
    const missingFields = ["exercice"].filter((k) => !has(rows, k));
    if (!rateKeys.some((k) => has(rows, k))) missingFields.push("taux par bénéficiaire");
    if (!["taux_global_tfb", "taux_global_tfnb", "taux_global_th"].some((k) => has(rows, k))) missingFields.push("taux globaux");
    return { ok: !missingFields.length, missingFields, missingOptional: [] };
  }

  // Texte de l'alerte (null si le format est reconnu).
  function formatAlertText(serviceLabel, check) {
    if (!check || check.ok) return null;
    const parts = [];
    if (check.missingFields && check.missingFields.length) parts.push("champs attendus absents : " + check.missingFields.join(", "));
    if (check.missingOptional && check.missingOptional.length) parts.push("champs utiles absents : " + check.missingOptional.join(", "));
    if (check.knownAggregates === 0) parts.push("aucun poste comptable connu du site");
    return serviceLabel + " a répondu dans un format inattendu (" + parts.join(" ; ") + "). Les valeurs concernées s’affichent « Non disponible » : ce n’est pas un zéro, la source a sans doute changé de format. Consultez la source officielle.";
  }

  // Typographie française des textes d’interface : apostrophe typographique, espace fine insécable
  // avant ; ! ? %, insécable avant : et à l’intérieur des guillemets, chiffres groupés insécables.
  // N’altère ni les lettres ni les chiffres : seul le type d’espace ou d’apostrophe change.
  function frenchTypo(text) {
    if (text === null || text === undefined) return "";
    return String(text)
      .replace(/([A-Za-zÀ-ÿ])'(?=[A-Za-zÀ-ÿ])/g, "$1\u2019")
      .replace(/ ([;!?%])/g, "\u202f$1")
      .replace(/ :/g, "\u00a0:")
      .replace(/« /g, "«\u00a0")
      .replace(/ »/g, "\u00a0»")
      .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u202f")
      .replace(/(\d) (?=(?:Md€|M€|€|ans\b|habitants\b))/g, "$1\u00a0");
  }

  // Montant en euros tel que publié par l’OFGL : même format que le reste de l’analyse communale
  // (euros entiers, séparateur de milliers insécable), sans conversion en millions.
  const EUROS = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  function formatEuros(value) {
    return Number.isFinite(value) ? EUROS.format(value) + "\u00a0€" : "Non disponible";
  }

  // Textes du bandeau communal (libellés courts, montants en euros, donnée absente = « Non disponible »).
  function communeRibbon(name, year, savings, debt, savingsRate) {
    const pct = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const where = name + " · exercice " + year;
    return {
      savings: formatEuros(savings),
      debt: formatEuros(debt),
      rate: Number.isFinite(savingsRate) ? pct.format(savingsRate) + "\u202f%" : "Non disponible",
      savingsContext: where,
      debtContext: name + " · fin de l’exercice " + year,
      rateContext: name + " · calcul du site"
    };
  }

  function formatQuarter(period) {
    const match = /^(\d{4})-T([1-4])$/.exec(String(period ?? ""));
    if (!match) return String(period ?? "");
    return (match[2] === "1" ? "1er" : match[2] + "e") + " trimestre " + match[1];
  }

  // Évolution en %, ou null si la base est nulle, négative ou non numérique.
  function percentChange(current, base) {
    if (!Number.isFinite(current) || !Number.isFinite(base) || base <= 0) return null;
    return (current / base - 1) * 100;
  }

  function directionWord(pct, up, down, flat) {
    if (pct === null) return null;
    if (Math.abs(pct) < 0.05) return flat;
    return pct > 0 ? up : down;
  }

  // isCommuneName (facultatif) : reconnaît un nom de commune du socle commun (data/entities/recherche/noms.json),
  // pour toutes les communes de France et non une liste figée.
  function detectTopic(text, selectedScope, isCommuneName) {
    if (selectedScope && selectedScope !== "auto") return selectedScope;
    const value = normalizeText(text);
    // Une mention communale prime sur « dette » : « la dette de Fameck » n'est pas la dette publique nationale.
    if (/\b(commune|communal|communale|municipal|municipale|mairie|ville de)\b/.test(value)) return "commune";
    if (typeof isCommuneName === "function") {
      const m = /\b(?:(?:de|a|au)\s+|d')([a-z][a-z' -]{1,60}?)(?=\s+(?:est|a|sont|atteint|depasse|vaut|s'eleve)\b|[,.;:!?]|$)/.exec(value);
      if (m && isCommuneName(m[1].trim())) return "commune";
    }
    if (/education|ecole|ecoles|enseignement/.test(value)) return "education";
    if (/dette|maastricht|endettement/.test(value)) return "dette";
    if (/budget de l'etat|loi de finances|credits de l'etat/.test(value)) return "budget-etat";
    return "unknown";
  }

  // Partage vers les réseaux (demande de Lucas du 10/12/2026) : simples liens de partage public de chaque réseau,
  // ouverts dans un nouvel onglet. Aucun script ni bouton tiers chargé : rien n'est envoyé tant qu'on ne clique pas.
  // Instagram n'a pas de lien de partage web : il passe par le partage du téléphone ou par le lien copié (app.js).
  function shareLinks(url, title) {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(title);
    const ut = encodeURIComponent(title + " " + url);
    return [
      { id: "facebook", label: "Facebook", href: "https://www.facebook.com/sharer/sharer.php?u=" + u },
      { id: "x", label: "X", href: "https://x.com/intent/tweet?text=" + t + "&url=" + u },
      { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/sharing/share-offsite/?url=" + u },
      { id: "whatsapp", label: "WhatsApp", href: "https://wa.me/?text=" + ut },
      { id: "telegram", label: "Telegram", href: "https://t.me/share/url?url=" + u + "&text=" + t },
      { id: "bluesky", label: "Bluesky", href: "https://bsky.app/intent/compose?text=" + ut },
      { id: "reddit", label: "Reddit", href: "https://www.reddit.com/submit?url=" + u + "&title=" + t },
      { id: "email", label: "E-mail", href: "mailto:?subject=" + t + "&body=" + u }
    ];
  }

  // Comparateur « Ce qui se dit, ce que disent les chiffres » (mission 1, GO de Lucas du 10/12/2026).
  // Méthode : docs/comparateur/METHODOLOGIE_COMPARAISON.md. Volume de discours = notices du fonds « Discours
  // publics » de la DILA, classées par les descripteurs de la DILA (aucun classement maison ni IA).

  // Trimestre de la date « AAAA-MM-JJ » : « 2026-T3 » ; null si la date est absente ou invalide.
  function trimestreDe(date) {
    const m = /^(\d{4})-(\d{2})-\d{2}/.exec(String(date || ""));
    if (!m) return null;
    const mois = Number(m[2]);
    if (mois < 1 || mois > 12) return null;
    return m[1] + "-T" + Math.ceil(mois / 3);
  }

  // En dessous de ce nombre de notices, un trimestre est affiché mais jamais commenté (« trop peu pour comparer »).
  const SEUIL_PETITS_NOMBRES = 10;

  // Statuts de comparaison : jamais « vrai » ni « faux » (règle du site, verifier.html).
  const STATUTS_COMPARAISON = {
    concorde: "Concorde",
    ecart: "Écart chiffré",
    sous_reserve: "Comparable sous réserve",
    non_comparable: "Pas comparable",
    pas_encore_mesurable: "Pas encore mesurable",
    prevision: "Prévision"
  };

  // Mots qui portent un jugement : refusés dans les textes rédigés par le site (fiches, explications).
  // Ils restent permis à l'intérieur d'une citation exacte, qui n'est pas contrôlée ici.
  const MOTS_INTERDITS = ["vrai", "faux", "fausse", "mensonge", "mensonger", "menteur", "intox", "exagere", "exageration",
    "trompeur", "trompeuse", "manipulation", "fake", "infox", "bidon"];
  function motsInterdits(texte) {
    const t = " " + normalizeText(texte).replace(/[^a-z0-9]+/g, " ") + " ";
    return MOTS_INTERDITS.filter((mot) => t.includes(" " + mot + " ") || t.includes(" " + mot + "s "));
  }

  // Compteur de notices DILA, alimenté notice par notice (le fichier source fait plus de 240 Mo).
  // themes : [{ id, descripteurs: [...] }]. Une notice compte une fois par thème, même si plusieurs descripteurs
  // du thème lui sont attribués. Doublon probable (même date de prononciation, même titre) : compté et signalé.
  function compteurDiscours(themes) {
    const parTrimestre = {};
    const vus = new Set();
    let lues = 0, sansDate = 0, maj = "";
    const listes = themes.map((t) => ({ id: t.id, descripteurs: new Set(t.descripteurs) }));
    function ajouter(notice) {
      lues += 1;
      if (notice.mise_a_jour && notice.mise_a_jour > maj) maj = notice.mise_a_jour;
      const trimestre = trimestreDe(notice.prononciation);
      if (!trimestre) { sansDate += 1; return; }
      const ligne = parTrimestre[trimestre] || (parTrimestre[trimestre] = { total: 0, doublons_probables: 0, themes: {} });
      ligne.total += 1;
      const cle = notice.prononciation + "|" + normalizeText(notice.titre);
      const doublon = vus.has(cle);
      vus.add(cle);
      if (doublon) ligne.doublons_probables += 1;
      const desc = notice.descripteurs || [];
      for (const theme of listes) {
        if (!desc.some((d) => theme.descripteurs.has(d))) continue;
        const t = ligne.themes[theme.id] || (ligne.themes[theme.id] = { notices: 0, doublons_probables: 0, emetteurs: {} });
        t.notices += 1;
        if (doublon) t.doublons_probables += 1;
        const emetteur = notice.type_emetteur && notice.type_emetteur !== "NULL" ? notice.type_emetteur : "Non précisé";
        t.emetteurs[emetteur] = (t.emetteurs[emetteur] || 0) + 1;
      }
    }
    function resultat() {
      const trimestres = Object.keys(parTrimestre).sort();
      return {
        notices_lues: lues,
        notices_sans_date: sansDate,
        mise_a_jour_la_plus_recente: maj || null,
        trimestres: trimestres.map((t) => Object.assign({ trimestre: t }, parTrimestre[t]))
      };
    }
    return { ajouter, resultat };
  }

  // Série d'un thème, prête à afficher : notices, part dans le total du trimestre (en %, une décimale) et marque
  // « trop peu » sous le seuil. Le trimestre en cours (dernier trimestre ≥ trimestreCourant) est marqué incomplet.
  function serieDiscours(comptage, themeId, trimestreCourant) {
    return comptage.trimestres.map((l) => {
      const n = l.themes[themeId] ? l.themes[themeId].notices : 0;
      return {
        trimestre: l.trimestre,
        notices: n,
        total: l.total,
        part_pourcent: l.total ? Math.round((n / l.total) * 1000) / 10 : null,
        trop_peu: n < SEUIL_PETITS_NOMBRES,
        incomplet: Boolean(trimestreCourant) && l.trimestre >= trimestreCourant
      };
    });
  }


  // ---------- Blason de la commune (index Wikidata publié avec le site, images Wikimedia Commons) ----------
  // Index data/blasons/communes/<département>.json (scripts/blasons-communes.mjs) : propriété P94 de l'élément
  // Wikidata portant le code INSEE (P374), hors commune dissoute (P576). Le site n'interroge pas Wikidata en direct :
  // une requête à froid a pris 15 s le 17/12/2026 et un délai dépassé passait pour une absence. Sans blason : blason du
  // département, puis de la région (fichiers du site, data/credits-images.json), sinon écusson neutre portant le
  // numéro du département ; la raison du repli est toujours dite. Jamais d'image inventée.
  const COMMONS = "https://commons.wikimedia.org";
  // Largeur de vignette standard de Wikimedia (paliers 120, 250, 330…) : une largeur hors palier peut être refusée.
  const BLASON_WIDTH = 250;
  const THUMBS = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";
  // Encodage des noms de fichiers comme dans les adresses de Wikimedia (parenthèses et apostrophes comprises).
  const encodeCommons = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  // image : vignette directe (réseau de cache) si le début du MD5 du nom est connu ; imageSecours : Special:FilePath,
  // qui redirige vers la même vignette (ou vers l'original s'il est plus petit que 250 px).
  function commonsFile(file, md5) {
    if (typeof file !== "string" || !/\.(svg|png|jpe?g|gif)$/i.test(file) || /[<>"\/]/.test(file)) return null;
    const name = file.replace(/ /g, "_");
    const secours = COMMONS + "/wiki/Special:FilePath/" + encodeURIComponent(name) + "?width=" + BLASON_WIDTH;
    const direct = /^[0-9a-f]{2}$/.test(md5 || "")
      ? THUMBS + md5[0] + "/" + md5 + "/" + encodeCommons(name) + "/" + BLASON_WIDTH + "px-" + encodeCommons(name) + (/\.svg$/i.test(name) ? ".png" : "")
      : null;
    return { file, image: direct || secours, imageSecours: direct ? secours : null, page: COMMONS + "/wiki/File:" + encodeURIComponent(name) };
  }
  // Lecture de l'index : { statut: "trouve", file, image, imageSecours, page } | { statut: "ambigu" | "absent" | "illisible" }.
  function blasonFromIndex(table, inseeCode) {
    const code = String(inseeCode || "").toUpperCase();
    if (!table || typeof table !== "object" || !table.blasons || typeof table.blasons !== "object") return { statut: "illisible" };
    if (Array.isArray(table.ambigus) && table.ambigus.includes(code)) return { statut: "ambigu", releve: table.releve_le || null };
    if (!Object.prototype.hasOwnProperty.call(table.blasons, code)) return { statut: "absent", releve: table.releve_le || null };
    const entry = table.blasons[code];
    const found = Array.isArray(entry) ? commonsFile(entry[0], entry[1]) : commonsFile(entry);
    return found ? Object.assign({ statut: "trouve", releve: table.releve_le || null }, found) : { statut: "illisible" };
  }
  function buildCommonsCreditUrl(file) {
    return COMMONS + "/w/api.php?" + new URLSearchParams({
      action: "query", format: "json", origin: "*", prop: "imageinfo", iiprop: "extmetadata",
      iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", titles: "File:" + file
    }).toString();
  }
  const stripTags = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "’").replace(/&quot;/g, "\"").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
  // Auteur et licence lus sur Commons (texte brut, première ligne, 120 caractères au plus) ; null si illisible.
  function readCommonsCredit(payload) {
    const pages = payload && payload.query && payload.query.pages ? Object.values(payload.query.pages) : [];
    const info = pages[0] && Array.isArray(pages[0].imageinfo) ? pages[0].imageinfo[0] : null;
    const m = info && info.extmetadata;
    if (!m) return null;
    const licence = stripTags(m.LicenseShortName && m.LicenseShortName.value);
    if (!licence) return null;
    const auteur = stripTags(m.Artist && m.Artist.value).slice(0, 120);
    const licenceUrl = m.LicenseUrl && /^https:\/\//.test(m.LicenseUrl.value) ? m.LicenseUrl.value : "";
    return { auteur, licence, licenceUrl };
  }
  // Repli : blason du département, sinon de la région ; credits = data/credits-images.json.
  function blasonFallback(depCode, credits) {
    const t = credits && credits.territoires ? credits.territoires : { departements: {}, regions: {} };
    const dep = t.departements[depCode] || null;
    const regionCode = dep ? dep.region : null;
    const tries = [["departement", depCode, dep && dep.nom], ["region", regionCode, regionCode && t.regions[regionCode]]];
    for (const [kind, code, nom] of tries) {
      const credit = code && credits && credits.blasons ? credits.blasons[kind + "-" + code] : null;
      if (credit) return { kind, code, nom: nom || credit.nom, image: "assets/img/blasons/" + kind + "-" + code + ".webp", page: credit.page, auteur: credit.auteur, licence: credit.licence, licenceUrl: credit.licenceUrl };
    }
    return { kind: "aucun", code: depCode || null, nom: dep ? dep.nom : null, image: null };
  }
  // Département, région et photo de la région d'une commune (photo de l'accueil à défaut).
  function territoireCommune(depCode, credits) {
    const t = credits && credits.territoires ? credits.territoires : { departements: {}, regions: {} };
    const dep = t.departements[depCode] || null;
    const regionCode = dep ? dep.region : null;
    const photos = (credits && credits.photos) || {};
    const photo = (regionCode && photos["region-" + regionCode]) || photos.accueil || null;
    return { departement: dep ? dep.nom : null, regionCode, region: regionCode ? t.regions[regionCode] || null : null, photo };
  }

  return { COMMONS, BLASON_WIDTH, commonsFile, blasonFromIndex, buildCommonsCreditUrl, readCommonsCredit, blasonFallback, territoireCommune, trimestreDe, SEUIL_PETITS_NOMBRES, STATUTS_COMPARAISON, MOTS_INTERDITS, motsInterdits, compteurDiscours, serieDiscours, shareLinks, communeTrend, TREND_SERIES, deCommune, OFGL_GFP, epciOfCommune, buildEpciParams, readEpci, epciLabel, ficheCommune, ficheTexte, communePageUrl, SITE_URL, checkOfglFormat, checkDgfipFormat, checkTauxFormat, formatAlertText, OFGL, DGFIP, TAUX, COMMUNE_INDICATORS, COMMUNE_DATASET_VERSION, INDICATOR_STATUS, INDICATOR_QUALITY, indicatorQuality, formatQualityDate, buildCommuneDataset, searchSocleIndex, communeNameSet, dgfipKey, buildDgfipParams, readDgfip, buildTauxParams, readTaux, readTauxHistory, REVALORISATION, buildRepartitionParams, readRepartition, buildDepensesParams, readDepenses, DEPENSES_POSTES, normalizeText, isInseeCode, classifyCommuneQuery, mergeCommunes, buildOfglParams, ofglDatasetLink, pickAmount, pickPerCapita, summarizeOfglRecords, selectPriorityAggregates, PRIORITY_AGGREGATES, formatQuarter, formatEuros, communeRibbon, frenchTypo, percentChange, directionWord, detectTopic, socleSearchParts, assembleSocleIndex, socleDepartment };
});
