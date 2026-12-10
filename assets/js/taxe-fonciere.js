// Outil « Comprendre ma taxe foncière ». Les montants saisis restent dans le navigateur : ce fichier
// n'envoie rien et n'enregistre rien. Les fonctions de calcul (parseAmount, calculate, describe) sont pures
// et testées par tests/unit/taxe-fonciere.test.cjs ; l'affichage (init, renderResult) ne sert que dans le
// navigateur.
//
// Structure de l'avis (guide DGFiP « Avis de taxes foncières – Le détail du calcul de votre taxe » et avis
// fictif DGFiP) : un tableau à colonnes Commune, Syndicat de communes, Intercommunalité, Taxes spéciales,
// Taxe ordures ménagères, Taxe GEMAPI, Total des cotisations ; lignes « Taux N », « Base », « Cotisation » ;
// puis la ligne « Frais de gestion de la fiscalité directe locale » et la case « Montant de votre impôt ».
// Cotisation = Base × Taux N (à l'arrondi près). Frais de gestion (art. 1641 du CGI, BOFiP BOI-IF-AUT-40) :
// 3 % commune, intercommunalité, GEMAPI ; 8 % syndicats, ordures ménagères, TASA ; 9 % taxes spéciales.
(() => {
  "use strict";

  const money = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
  const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const share = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const oneDecimal = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rond = (n) => euros.format(Math.round(n));

  // Tolérance du contrôle base × taux : l'avis arrondit la base et la cotisation à l'euro.
  const TOLERANCE = 1;

  // Colonnes de l'avis : clé, libellé de l'avis, groupe de la barre, taux de frais de gestion, champ saisi.
  const COLUMNS = [
    { key: "commune", label: "Commune", group: "commune", fee: 0.03, input: "communeAmount" },
    { key: "interco", label: "Intercommunalité", group: "interco", fee: 0.03, input: "epciAmount" },
    { key: "teom", label: "Taxe ordures ménagères", group: "teom", fee: 0.08, input: "teom" },
    { key: "syndicat", label: "Syndicat de communes", group: "autres", fee: 0.08, input: "syndicatAmount" },
    { key: "tse", label: "Taxes spéciales", group: "autres", fee: 0.09, input: "tseAmount" },
    { key: "gemapi", label: "Taxe GEMAPI", group: "autres", fee: 0.03, input: "gemapiAmount" },
    // TASA (Île-de-France) : taux publié à part, frais de 8 % ; pas de champ de saisie distinct.
    { key: "tasa", label: "Taxe additionnelle spéciale annuelle (Île-de-France)", group: "autres", fee: 0.08, input: null }
  ];

  // Groupes de la barre « Où va votre argent ? », dans l'ordre d'affichage (frais et reste ajoutés ensuite).
  const GROUPS = [
    { key: "commune", label: "Commune" },
    { key: "interco", label: "Intercommunalité" },
    { key: "teom", label: "Ordures ménagères" },
    { key: "autres", label: "Autres (syndicats, taxes spéciales, GEMAPI)" }
  ];

  const FIELD_LABELS = {
    base: "Base (colonne Commune)",
    communeAmount: "Cotisation Commune",
    epciAmount: "Cotisation Intercommunalité",
    teom: "Cotisation Taxe ordures ménagères",
    syndicatAmount: "Cotisation Syndicat de communes",
    tseAmount: "Cotisation Taxes spéciales",
    gemapiAmount: "Cotisation Taxe GEMAPI",
    frais: "Frais de gestion",
    previous: "Montant de l’an dernier"
  };

  const round2 = (v) => Math.round(v * 100) / 100;
  const isRate = (v) => typeof v === "number" && Number.isFinite(v);

  // Montant saisi : accepte « 1 250,50 », « 1250.5 » et « 1 250 € » ; null si vide, négatif ou illisible.
  function parseAmount(raw) {
    if (raw === null || raw === undefined || String(raw).trim() === "") return null;
    const cleaned = String(raw).trim().replace(/[\s  €]/g, "").replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
    const value = Number(cleaned);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  // Champ facultatif : valeur, ou null ; une saisie illisible est signalée, jamais remplacée par zéro.
  function readOptional(input, name, invalid) {
    const raw = input[name];
    const value = parseAmount(raw);
    if (value === null && raw !== null && raw !== undefined && String(raw).trim() !== "") invalid.push(FIELD_LABELS[name]);
    return value;
  }

  // Taux publiés (en %) par colonne de l'avis, à partir de readTaux (citoyen-lib.js).
  // nombre = taux publié (0 compris) ; null = non publié ; undefined = sans objet.
  function columnRates(rates) {
    if (!rates || typeof rates !== "object") return null;
    const rows = Array.isArray(rates.rows) ? rates.rows : [];
    const find = (start) => {
      const row = rows.find((r) => typeof r.label === "string" && r.label.startsWith(start));
      return row ? row.tfb : undefined;
    };
    const tse = [find("Taxe spéciale d’équipement"), find("Autres taxes spéciales d’équipement")];
    const known = tse.filter(isRate);
    return {
      commune: find("Commune (taux voté)"),
      interco: find("Intercommunalité à fiscalité propre"),
      teom: rates.teom,
      syndicat: find("Syndicats de communes"),
      tse: known.length ? known.reduce((a, b) => a + b, 0) : tse.includes(null) ? null : undefined,
      gemapi: find("Taxe GEMAPI"),
      tasa: find("Taxe additionnelle spéciale annuelle")
    };
  }

  // Frais de gestion de l'État : somme, colonne par colonne, de la cotisation × taux de frais.
  const feesOf = (byColumn) => COLUMNS.reduce((sum, c) => sum + (byColumn[c.key] || 0) * c.fee, 0);

  // Regroupe des montants par colonne en segments de barre (euros, non arrondis).
  // isEstimated(clé de colonne) dit si la valeur vient d'une estimation plutôt que de l'avis.
  function groupSegments(byColumn, frais, fraisEstimated, isEstimated) {
    const totals = {};
    const estimated = {};
    COLUMNS.forEach((c) => {
      if (byColumn[c.key] === undefined) return;
      totals[c.group] = (totals[c.group] || 0) + byColumn[c.key];
      estimated[c.group] = estimated[c.group] || isEstimated(c.key);
    });
    const segments = GROUPS.filter((g) => totals[g.key] !== undefined)
      .map((g) => ({ key: g.key, label: g.label, amount: totals[g.key], estimated: estimated[g.key] }));
    segments.push({ key: "frais", label: "Frais de gestion de l’État", amount: frais, estimated: fraisEstimated });
    return segments;
  }

  function calculate(input, rates) {
    input = input || {};
    const total = parseAmount(input.total);
    if (total === null || total <= 0) return { error: "Saisissez le montant de votre impôt (nombre supérieur à 0), en euros." };
    const invalid = [];
    let base = readOptional(input, "base", invalid);
    if (base === 0) { invalid.push(FIELD_LABELS.base + " (doit être supérieure à 0)"); base = null; }
    const previous = readOptional(input, "previous", invalid);
    const fraisSaisis = readOptional(input, "frais", invalid);
    const cotisations = {};
    COLUMNS.forEach((c) => {
      if (!c.input) return;
      const v = readOptional(input, c.input, invalid);
      if (v !== null) cotisations[c.key] = v;
    });

    const year = input.year ? String(input.year) : null;
    const rateYear = rates && rates.year ? String(rates.year) : null;
    const yearMatches = rateYear !== null && year === rateYear;
    const byRate = columnRates(rates);
    const result = { total, base, previous, year, rateYear, yearMatches, invalid, cotisations, segments: [], missingRates: [] };

    // Taux utilisables pour une estimation ; un taux non publié est signalé, jamais remplacé par zéro.
    const usable = [];
    if (byRate) COLUMNS.forEach((c) => {
      if (isRate(byRate[c.key])) usable.push(c);
      else if (byRate[c.key] === null) result.missingRates.push(c.label);
    });
    // Règle, colonne par colonne et dans cet ordre : 1. cotisation recopiée de l'avis ; 2. sinon Base saisie ×
    // taux publié ; 3. sinon part du montant non recopié, répartie selon les taux publiés et les frais
    // (base estimée = reste ÷ Σ taux × (1 + frais), ou (reste − frais recopiés) ÷ Σ taux).
    const byColumn = Object.assign({}, cotisations);
    const sources = new Set(Object.keys(cotisations).length ? ["avis"] : []);
    const pending = usable.filter((c) => byColumn[c.key] === undefined);
    const pendingSum = pending.reduce((s, c) => s + byRate[c.key], 0);
    if (pending.length && pendingSum > 0 && base !== null) {
      pending.forEach((c) => { byColumn[c.key] = base * byRate[c.key] / 100; });
      sources.add("base");
    } else if (pending.length && pendingSum > 0) {
      const known = Object.values(byColumn).reduce((s, v) => s + v, 0);
      const knownFees = fraisSaisis !== null ? fraisSaisis : feesOf(byColumn);
      const net = Math.max(total - known - knownFees, 0);
      const divisor = pending.reduce((s, c) => s + byRate[c.key] / 100 * (1 + (fraisSaisis !== null ? 0 : c.fee)), 0);
      result.estimatedBase = net / divisor;
      pending.forEach((c) => { byColumn[c.key] = result.estimatedBase * byRate[c.key] / 100; });
      sources.add("taux");
    }
    result.method = sources.size ? [...sources].join("-") : "aucune";
    if (sources.size) {
      result.fraisEstimated = fraisSaisis === null;
      const frais = fraisSaisis !== null ? fraisSaisis : feesOf(byColumn);
      result.segments = groupSegments(byColumn, frais, fraisSaisis === null, (key) => !(key in cotisations));
    }

    result.explained = round2(result.segments.reduce((s, seg) => s + seg.amount, 0));
    result.gap = round2(total - result.explained);
    result.coverage = result.explained / total * 100;
    if (result.method !== "aucune" && result.gap > TOLERANCE) {
      result.segments.push({ key: "reste", label: result.method === "avis" ? "Non détaillé (colonnes non saisies)" : "Non expliqué par l’estimation", amount: result.gap, estimated: false });
    }
    // Les parts se lisent sur le montant de l'impôt (ou sur la somme, si elle le dépasse).
    const barTotal = Math.max(total, result.explained);
    result.segments.forEach((seg) => { seg.share = seg.amount / barTotal * 100; });

    // 4. Contrôle de la colonne Commune : Base × taux voté publié, à ± 1 €, pour la même année seulement.
    if (base !== null && cotisations.commune !== undefined) {
      const rate = byRate ? byRate.commune : undefined;
      if (!byRate || (!isRate(rate) && yearMatches)) result.control = { status: "indisponible" };
      else if (!yearMatches) result.control = { status: "annee" };
      else {
        const expected = round2(base * rate / 100);
        const diff = round2(cotisations.commune - expected);
        result.control = { status: Math.abs(diff) <= TOLERANCE ? "conforme" : "ecart", rate, expected, diff };
      }
    }

    // 5. Évolution sur un an.
    if (previous !== null) {
      const delta = round2(total - previous);
      result.evolution = { delta, pct: previous > 0 ? delta / previous * 100 : null };
    }
    return result;
  }

  // Phrases courtes du résultat (une idée par ligne), calculées sans DOM pour être testées.
  function describe(r) {
    if (!r || r.error) return { lines: [] };
    const lines = [];
    const add = (kind, text) => lines.push({ kind, text });
    const taux = ("taux publiés " + (r.rateYear || "")).trim();
    const frais = r.fraisEstimated ? " ; frais de gestion estimés." : ".";
    const estime = r.method !== "avis" && r.method !== "aucune";
    if (r.method === "avis") add("method", "Méthode : d’après votre avis (cotisations recopiées)" + frais);
    else if (r.method === "avis-base") add("method", "Méthode : vos cotisations recopiées ; les autres colonnes estimées avec votre base (" + rond(r.base) + ") × " + taux + frais);
    else if (r.method === "avis-taux") add("method", "Méthode : vos cotisations recopiées ; le reste réparti selon les " + taux + " (estimation)" + frais);
    else if (r.method === "base") add("method", "Méthode : estimation, votre base (" + rond(r.base) + ") × " + taux + ", plus les frais de gestion.");
    else if (r.method === "taux") add("method", "Méthode : estimation à partir des " + taux + " (base estimée : " + rond(r.estimatedBase) + "). Ajoutez la « Base » pour l’affiner.");
    else add("method", "Répartition impossible sans les taux de votre commune : choisissez-la en haut de page, ou recopiez les cotisations de votre avis.");

    if (r.method === "aucune") { /* aucune répartition : pas d'écart à commenter */ }
    else if (r.gap < -TOLERANCE) add("gap", (estime ? "Notre estimation dépasse" : "Vos montants dépassent") + " votre impôt de " + rond(-r.gap) + " : un dégrèvement, une exonération ou un chiffre d’un autre avis peut l’expliquer.");
    else if (r.method === "taux" || r.method === "avis-taux") add("gap", "Cette répartition retrouve votre montant par construction : elle suppose la même base dans les colonnes estimées.");
    else if (r.gap <= TOLERANCE) add("gap", (estime ? "Notre estimation retrouve" : "Vos montants retrouvent") + " votre impôt, à 1 € près.");
    else if (estime) add("gap", "Notre estimation explique " + share.format(r.coverage) + " % de votre montant ; le reste peut venir d’une base différente selon la colonne (ordures ménagères surtout), de plusieurs adresses ou locaux sur l’avis, ou d’un taux de zone.");
    else add("gap", "Vos montants expliquent " + share.format(r.coverage) + " % de votre impôt ; le reste (" + rond(r.gap) + ") vient de colonnes non saisies ou d’autres lignes de l’avis (propriétés non bâties, par exemple).");

    if (estime && !r.yearMatches) {
      add("year", "Taux " + (r.rateYear || "d’une autre année") + " appliqués à un avis " + (r.year || "") + " : l’estimation peut s’écarter.");
    }
    if (estime && r.missingRates.length) add("missing", "Non compté (taux non publié) : " + r.missingRates.join(", ") + ".");
    if (r.control) {
      const c = r.control;
      if (c.status === "conforme") add("control-ok", "Contrôle : conforme au taux voté par la commune (" + percent.format(c.rate) + " %) : " + rond(r.base) + " × " + percent.format(c.rate) + " % = " + money.format(c.expected) + ", à 1 € près.");
      else if (c.status === "ecart") add("control-gap", "Contrôle : écart de " + money.format(Math.abs(c.diff)) + " avec le taux voté par la commune (" + percent.format(c.rate) + " %), à vérifier. Causes possibles : harmonisation des taux, locaux professionnels, année différente.");
      else if (c.status === "annee") add("control-year", "Contrôle non fait : votre avis est de " + (r.year || "?") + ", les taux disponibles sont ceux de " + (r.rateYear || "?") + ".");
      else add("control-year", "Contrôle non fait : taux voté par la commune non disponible.");
    }
    if (r.evolution) {
      const e = r.evolution;
      const signe = e.delta > 0 ? "+" : "−";
      add("evolution", e.delta === 0
        ? "Par rapport à l’an dernier : montant identique."
        : "Par rapport à l’an dernier (" + money.format(r.previous) + ") : " + signe + money.format(Math.abs(e.delta)) + (e.pct === null ? "." : " (" + signe + oneDecimal.format(Math.abs(e.pct)) + " %)."));
    }
    if (r.invalid.length) add("invalid", "Valeur ignorée (nombre positif attendu) : " + r.invalid.join(", ") + ".");
    return { lines };
  }

  // Année de l'avis proposée par défaut (décision du 09/12/2026) : l'avis de taxe foncière de l'année N est
  // envoyé à partir de la fin du mois d'août de l'année N (en septembre pour la plupart des contribuables). À
  // partir du 1er septembre, l'avis en main est donc celui de l'année du calendrier ; de janvier à août, c'est
  // encore celui de l'année précédente. L'année des derniers taux publiés par la DGFiP n'entre pas en compte.
  function defaultAvisYear(date) {
    const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    return String(d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1);
  }

  // ---------- Repères : pourquoi l'impôt change, comparaison du taux, usage des € de la commune ----------

  // Colonnes dont l'effet d'un changement de taux est chiffré : même base que la colonne «\u00a0Commune\u00a0» sur l'avis.
  // L'ordure ménagère n'est comptée qu'avec deux taux publiés (le taux de zone de l'avis peut différer).
  const RATE_COLUMNS = [
    { key: "commune", name: "commune", label: "de la commune", fee: 0.03, fromAvis: true },
    { key: "interco", name: "intercommunalité", label: "de l’intercommunalité", fee: 0.03, fromAvis: true },
    { key: "teom", name: "ordures ménagères", label: "des ordures ménagères (taux plein)", fee: 0.08, fromAvis: false }
  ];

  // Décompose l'écart avec l'an dernier : 1. revalorisation forfaitaire nationale des valeurs locatives
  // (impôt de l'an dernier × pourcentage de l'année, consigné avec sa source) ; 2. changements de taux
  // (Base × écart de taux, frais de gestion compris), pour les colonnes dont les deux taux sont connus ;
  // 3. le reste, non attribué. Sans pourcentage consigné pour l'année, aucune décomposition n'est faite.
  function explainChange(r, history, revalorisation) {
    if (!r || r.error || r.previous === null || r.previous === undefined) return null;
    const out = { year: r.year, total: r.total, previous: r.previous, delta: round2(r.total - r.previous) };
    out.deltaPct = r.previous > 0 ? out.delta / r.previous * 100 : null;
    const table = revalorisation || {};
    const pct = r.year && Object.prototype.hasOwnProperty.call(table, r.year) ? table[r.year] : undefined;
    if (!isRate(pct)) { out.status = "coefficient-inconnu"; out.knownYears = Object.keys(table).sort(); return out; }
    out.status = "decompose";
    out.revalPct = pct;
    out.reval = r.previous * pct / 100;
    const years = Array.isArray(history) ? history : [];
    const prevYear = String(Number(r.year) - 1);
    const hPrev = years.find((h) => h.year === prevYear);
    const hCur = years.find((h) => h.year === r.year);
    out.prevYear = prevYear;
    out.rates = [];
    RATE_COLUMNS.forEach((c) => {
      const before = hPrev && isRate(hPrev[c.key]) ? hPrev[c.key] : null;
      let after = null;
      let from = null;
      if (hCur && isRate(hCur[c.key])) { after = hCur[c.key]; from = "dgfip"; }
      else if (c.fromAvis && r.base && r.cotisations && r.cotisations[c.key] !== undefined) { after = r.cotisations[c.key] / r.base * 100; from = "avis"; }
      if (before === null || after === null) { out.rates.push({ key: c.key, name: c.name, label: c.label, before, after, from, effect: null }); return; }
      // Taux tiré de l'avis : la cotisation est arrondie à l'euro, d'où une incertitude de ± 0,5 € ÷ Base.
      const precision = from === "avis" ? 0.5 / r.base * 100 + 0.005 : 0.0005;
      const changed = Math.abs(after - before) > precision;
      const effect = changed && r.base ? r.base * (after - before) / 100 * (1 + c.fee) : changed ? null : 0;
      out.rates.push({ key: c.key, name: c.name, label: c.label, before, after, from, changed, effect });
    });
    out.needsBase = !r.base && out.rates.some((x) => x.changed);
    const effects = out.rates.reduce((s, x) => s + (x.effect || 0), 0);
    out.rest = out.delta - out.reval - effects;
    return out;
  }

  // Évolution d'un taux sur plusieurs années, en paliers : « 26,35 % en 2021-2022, puis 27,85 % de 2023 à 2025 ».
  function rateSteps(history, key) {
    const steps = [];
    (Array.isArray(history) ? history : []).forEach((h) => {
      const v = isRate(h[key]) ? Math.round(h[key] * 1000) / 1000 : null;
      const last = steps[steps.length - 1];
      if (last && last.value === v) last.to = h.year;
      else steps.push({ value: v, from: h.year, to: h.year });
    });
    return steps;
  }
  function rateStepsText(steps) {
    const known = steps.filter((s) => s.value !== null);
    if (!known.length) return null;
    const span = (s) => (s.from === s.to ? "en " + s.from : Number(s.to) === Number(s.from) + 1 ? "en " + s.from + " et " + s.to : "de " + s.from + " à " + s.to);
    const period = (s) => (s !== known[0] && s === known[known.length - 1] && s.from !== s.to ? "depuis " + s.from : span(s));
    if (known.length === 1) return percent.format(known[0].value) + "\u00a0% " + span(known[0]) + (known[0].from === known[0].to ? "" : ", sans changement");
    return known.map((s) => percent.format(s.value) + "\u00a0% " + period(s)).join(", puis ");
  }

  // Position d'un taux parmi des communes : part des communes au taux plus bas et plus haut, en dixièmes.
  function situer(rep) {
    if (!rep || !rep.n || rep.n < 2) return null;
    const below = rep.below / rep.n;
    const above = rep.above / rep.n;
    const tenth = (x) => Math.round(x * 10);
    if (below >= above && tenth(below) > 5) {
      return { side: "haut", tenths: tenth(below), text: tenth(below) >= 10 ? "plus élevé que celui de presque toutes les communes" : "plus élevé que celui d’environ " + tenth(below) + " communes sur 10" };
    }
    if (above > below && tenth(above) > 5) {
      return { side: "bas", tenths: tenth(above), text: tenth(above) >= 10 ? "plus bas que celui de presque toutes les communes" : "plus bas que celui d’environ " + tenth(above) + " communes sur 10" };
    }
    return { side: "milieu", tenths: 5, text: "proche du milieu : autant de communes ont un taux plus bas qu’un taux plus haut" };
  }

  // Phrase complète pour un ensemble de communes (département ou strate).
  function compareText(c) {
    if (!c || !c.rep || !isRate(c.value)) return null;
    const pos = situer(c.rep);
    if (!pos) return null;
    const r = c.rep;
    const counts = pos.side === "bas" ? r.above : r.below;
    return c.subject + " (" + percent.format(c.value) + "\u00a0%) est " + pos.text + " " + c.scope
      + (pos.side === "milieu" ? "" : " : " + share.format(counts) + " sur " + share.format(r.n) + " ont un taux plus " + (pos.side === "bas" ? "haut" : "bas"))
      + ". Médiane : " + percent.format(r.median) + "\u00a0% ; de " + percent.format(r.min) + "\u00a0% à " + percent.format(r.max) + "\u00a0%.";
  }

  // Répartit la cotisation «\u00a0Commune\u00a0» selon la part de chaque poste dans les dépenses de la commune
  // (proportion seulement : l'impôt n'est affecté à aucune dépense). null si les comptes sont incomplets.
  function shareCommune(amount, depenses) {
    if (!depenses || !depenses.complete) return null;
    const postes = depenses.postes.map((p) => ({ key: p.key, label: p.label, share: p.share, euros: isRate(amount) ? amount * p.share / 100 : null }))
      .sort((a, b) => b.share - a.share);
    return { year: depenses.year, amount: isRate(amount) ? amount : null, postes };
  }

  // Phrases du bloc « Pourquoi votre impôt change » (sans DOM, testées).
  function changeLines(ch) {
    if (!ch) return [];
    const out = [];
    const signe = (v) => (v >= 0 ? "+" : "−");
    const eur = (v) => rond(Math.abs(v));
    if (ch.delta === 0) out.push({ kind: "delta", text: "Votre impôt est le même que l’an dernier (" + rond(ch.total) + ")." });
    else out.push({ kind: "delta", text: "Votre impôt passe de " + rond(ch.previous) + " à " + rond(ch.total) + " : " + signe(ch.delta) + eur(ch.delta)
      + (ch.deltaPct === null ? "" : " (" + signe(ch.delta) + oneDecimal.format(Math.abs(ch.deltaPct)) + "\u00a0%)") + "." });
    if (ch.status === "coefficient-inconnu") {
      out.push({ kind: "reval-inconnu", text: "Décomposition impossible pour un avis " + (ch.year || "de cette année") + " : le site n’a pas consigné de source officielle pour la revalorisation nationale de cette année (années disponibles : "
        + (ch.knownYears.length ? ch.knownYears.join(", ") : "aucune") + "). Aucune valeur n’est supposée." });
      return out;
    }
    out.push({ kind: "reval", text: "≈ " + signe(ch.reval) + eur(ch.reval) + " : revalorisation forfaitaire des valeurs locatives (+" + oneDecimal.format(ch.revalPct) + "\u00a0% en " + ch.year
      + "). Fixée par la loi selon l’inflation, elle est la même dans toute la France." });
    ch.rates.forEach((x) => {
      const from = x.from === "avis" ? " (" + ch.year + ", d’après votre avis : cotisation ÷ base)" : " (" + ch.year + ", DGFiP)";
      if (x.before === null || x.after === null) return;
      if (!x.changed) return;
      const move = (x.after > x.before ? "hausse" : "baisse") + " du taux " + x.label + " : " + percent.format(x.before) + "\u00a0% en " + ch.prevYear + " (DGFiP), " + percent.format(x.after) + "\u00a0%" + from;
      out.push({ kind: "taux", text: x.effect === null ? move.charAt(0).toUpperCase() + move.slice(1) + "." : "≈ " + signe(x.effect) + eur(x.effect) + " : " + move + ", frais de gestion compris." });
    });
    const unchanged = ch.rates.filter((x) => x.changed === false).map((x) => x.name + " (" + percent.format(x.before) + "\u00a0%)");
    if (unchanged.length) out.push({ kind: "inchange", text: "Taux sans changement notable entre " + ch.prevYear + " et " + ch.year + " : " + unchanged.join(", ") + "." });
    if (ch.needsBase) out.push({ kind: "base", text: "Ajoutez la «\u00a0Base\u00a0» de votre avis pour chiffrer l’effet des changements de taux." });
    const unknown = ch.rates.filter((x) => x.after === null).map((x) => x.name);
    const rest = Math.abs(ch.rest) < 1 ? null : ch.rest;
    if (rest !== null) {
      out.push({ kind: "reste", text: "≈ " + signe(rest) + eur(rest) + " : non attribué ici. Causes possibles : "
        + (unknown.length ? "taux " + unknown.join(", ") + " (" + ch.year + " non publié par la DGFiP), " : "")
        + "autres colonnes (taxes spéciales, GEMAPI), travaux ou changement de votre bien, fin d’une exonération, arrondis de l’avis." });
    }
    return out;
  }

  // ---------- Affichage (navigateur seulement) ----------

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function externalA(label, href) {
    const link = el("a", null, label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.appendChild(el("span", "visually-hidden", " (nouvel onglet)"));
    return link;
  }

  function more(summary, nodes) {
    const box = el("details", "tax-answer-more");
    box.appendChild(el("summary", null, summary));
    nodes.filter(Boolean).forEach((n) => box.appendChild(n));
    return box;
  }

  function answer(title) {
    const section = el("section", "tax-answer");
    section.appendChild(el("h4", null, title));
    return section;
  }

  const today = () => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

  // Sources de la revalorisation, reprises de data/indicators/revalorisation-valeurs-locatives.json.
  const REVAL_SOURCES = [
    ["impots.gouv.fr, « Pourquoi a-t-elle augmenté en 2026 ? » (2026)", "https://www.impots.gouv.fr/particulier/questions/comment-est-calculee-ma-taxe-fonciere-pourquoi-t-elle-augmente-en-2026"],
    ["DGCL, note d’analyse des taux votés en 2025 (2023 à 2025)", "https://www.collectivites-locales.gouv.fr/files/files/Etudes-et-statistiques/Taux%20de%20fiscalit%C3%A9%20directe%20locale%20vot%C3%A9s%20par%20les%20collectivit%C3%A9s/2025/Note%20analyse%20REI_2025.pdf"]
  ];

  // Bloc 1 : qui reçoit votre argent (barre, légende, contrôle) ; le détail du calcul est replié.
  function renderSplit(container, result, commune, rates) {
    const section = answer("Où va votre argent ?");
    const lead = el("p", "tax-result-lead");
    // Espace fine insécable remplacée : la police des grands chiffres ne la contient pas toujours.
    lead.append(el("span", null, "Montant de votre impôt" + (commune ? " · " + commune.nom : "")), el("strong", null, money.format(result.total).replace(/ /g, " ")));
    section.appendChild(lead);
    if (result.segments.length) {
      // Barre empilée : visuelle seulement ; la liste qui suit donne les mêmes chiffres en texte.
      const bar = el("div", "tax-bar");
      bar.setAttribute("aria-hidden", "true");
      result.segments.forEach((seg) => {
        const part = el("span", "tax-bar-part tax-part-" + seg.key);
        part.style.flexBasis = seg.share + "%";
        bar.appendChild(part);
      });
      section.appendChild(bar);
      const list = el("ul", "tax-legend");
      list.setAttribute("aria-label", "Répartition de votre impôt, en euros et en pourcentage");
      result.segments.forEach((seg) => {
        const li = el("li", "tax-legend-item");
        const swatch = el("span", "tax-swatch tax-part-" + seg.key);
        swatch.setAttribute("aria-hidden", "true");
        li.append(swatch, el("span", "tax-legend-label", seg.label),
          el("strong", "tax-legend-amount", (seg.estimated ? "≈ " : "") + rond(seg.amount)),
          el("span", "tax-legend-share", share.format(seg.share) + "\u00a0%"));
        list.appendChild(li);
      });
      section.appendChild(list);
    }
    const lines = describe(result).lines.filter((l) => l.kind !== "evolution");
    const visible = ["control-ok", "control-gap", "control-year", "invalid"];
    lines.filter((l) => visible.includes(l.kind) || result.method === "aucune").forEach((line) => {
      const cls = line.kind === "control-ok" ? "tax-result-good" : line.kind === "control-gap" || line.kind === "invalid" ? "tax-result-alert" : "";
      section.appendChild(el("p", ("tax-result-line " + cls).trim(), line.text));
    });
    const hidden = lines.filter((l) => !visible.includes(l.kind) && result.method !== "aucune")
      .map((line) => el("p", ("tax-result-line " + (line.kind === "method" ? "tax-result-method" : "")).trim(), line.text));
    // Mention de la source des taux (Licence Ouverte : source et date).
    if (rates && ((result.method !== "avis" && result.method !== "aucune") || result.control)) {
      const source = el("p", "tax-result-source");
      source.append("Source des taux : ", externalA("DGFiP, « Fiscalité locale des particuliers »", "https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/"),
        ", exercice " + (rates.year || "non précisé") + ", consultés le " + today() + ".");
      hidden.push(source);
    }
    if (hidden.length) section.appendChild(more("Comment ce partage est calculé", hidden));
    container.appendChild(section);
  }

  // Bloc 2 : pourquoi votre impôt change (revalorisation nationale, taux votés, reste) et taux sur plusieurs années.
  function renderChange(container, result, commune, context) {
    const section = answer("Pourquoi votre impôt change");
    const history = context.history || [];
    const ch = explainChange(result, history, context.revalorisation);
    if (ch) changeLines(ch).forEach((l, i) => section.appendChild(el("p", "tax-result-line" + (i === 0 ? " tax-answer-lead" : ""), l.text)));
    else section.appendChild(el("p", "tax-result-line", "Pour séparer la hausse votée localement de la hausse nationale, ajoutez « Montant de votre impôt l’an dernier » dans le détail de votre avis."));
    const steps = rateStepsText(rateSteps(history, "commune"));
    if (steps) section.appendChild(el("p", "tax-result-line", "Taux de foncier bâti voté par " + (commune ? commune.nom : "la commune") + " : " + steps + " (DGFiP)."));
    const table = context.revalorisation || {};
    const years = Object.keys(table).sort().reverse();
    const list = el("ul");
    years.forEach((y) => list.appendChild(el("li", null, y + " : +" + oneDecimal.format(table[y]) + "\u00a0%")));
    const src = el("p", "tax-result-source");
    src.append("Sources (consultées le 9 décembre 2026) : ");
    REVAL_SOURCES.forEach(([label, href], i) => { if (i) src.append(" ; "); src.appendChild(externalA(label, href)); });
    src.append(". Années antérieures à " + (years[years.length - 1] || "—") + " : non consignées par le site.");
    section.appendChild(more("La revalorisation nationale, année par année", [
      el("p", null, "Chaque année, la valeur locative cadastrale de chaque logement (le loyer théorique annuel fixé par l’administration) est relevée du même pourcentage partout, selon l’inflation (Code général des impôts, article 1518 bis). Votre impôt monte d’autant, même si aucun taux ne change."),
      list, src,
      el("p", "tax-result-note", "La décomposition suppose que votre bien n’a pas changé. Le taux « d’après votre avis » est la cotisation divisée par la base : l’arrondi de l’avis à l’euro le rend approximatif.")
    ]));
    container.appendChild(section);
  }

  // Bloc 3 : le taux de la commune comparé (département et communes de même taille) ; situer, pas juger.
  function renderComparison(container, commune, context) {
    const comps = (context.comparaisons || []).map((c) => ({ c, text: compareText(c) })).filter((x) => x.text);
    const section = answer("Le taux de " + (commune ? commune.nom : "votre commune") + ", comparé");
    if (!comps.length) {
      section.appendChild(el("p", "tax-result-line", context.comparaisonsStatus === "chargement" ? "Comparaison en cours de chargement…" : "Comparaison indisponible pour le moment (données DGFiP non reçues). Aucune valeur n’est supposée."));
      container.appendChild(section);
      return;
    }
    comps.forEach((x, i) => section.appendChild(el("p", "tax-result-line", x.text)));
    const src = el("p", "tax-result-source");
    src.append("Sources : ", externalA("DGFiP, « Fiscalité locale des particuliers »", "https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/"), " (département) et ",
      externalA("DGFiP, comptes individuels des communes 2025", "https://data.economie.gouv.fr/explore/dataset/comptes-individuels-des-communes-fichier-global-2025/"),
      " (communes de même taille), calculs du site le " + today() + ".");
    section.appendChild(more("À lire avec prudence", [
      el("p", null, "Un taux plus élevé ne veut pas dire un impôt plus élevé : l’impôt dépend aussi de la valeur locative des logements, qui varie beaucoup d’une commune à l’autre."),
      el("p", null, "Depuis 2021, le taux de la commune comprend l’ancien taux du département (loi de finances pour 2020, article 16), différent selon le département : la comparaison avec les communes du même département est la plus parlante."),
      el("p", null, "Le taux global additionne les taux de la commune, de l’intercommunalité, des syndicats et des taxes spéciales (DGFiP). Les communes « de même taille » sont celles de la même strate de la DGFiP : même tranche de population et même type d’intercommunalité, dans toute la France."),
      el("p", null, "Le taux des ordures ménagères n’est pas compté. Ces repères situent la commune ; ils ne disent rien de la qualité de sa gestion."),
      src
    ]));
    container.appendChild(section);
  }

  // Bloc 4 : vos € de la part «\u00a0Commune\u00a0», répartis en proportion des dépenses de la commune (OFGL).
  function renderUse(container, result, commune, context) {
    const seg = result.segments.find((x) => x.key === "commune");
    const typed = result.cotisations && result.cotisations.commune !== undefined;
    const amount = typed ? result.cotisations.commune : seg ? seg.amount : null;
    const section = answer("À quoi servent vos € de la part «\u00a0Commune\u00a0»");
    const split = shareCommune(amount, context.depenses);
    if (!split) {
      section.appendChild(el("p", "tax-result-line", context.depensesStatus === "chargement" ? "Comptes de la commune en cours de chargement…"
        : "Répartition indisponible : les comptes de la commune (OFGL) ne sont pas reçus ou sont incomplets. Aucune valeur n’est supposée."));
      container.appendChild(section);
      return;
    }
    const nom = commune ? commune.nom : "la commune";
    section.appendChild(el("p", "tax-result-line tax-answer-lead", split.amount === null
      ? "Part de chaque poste dans les dépenses " + split.year + " de " + nom + " :"
      : "Vos " + (typed ? "" : "≈ ") + rond(split.amount) + " versés à " + nom + ", répartis comme ses dépenses " + split.year + " (approximation) :"));
    const list = el("ul", "tax-use");
    split.postes.forEach((p) => {
      const li = el("li", "tax-use-item");
      li.append(el("span", "tax-use-label", p.label), el("strong", "tax-use-amount", p.euros === null ? share.format(p.share) + "\u00a0%" : "≈ " + rond(p.euros)),
        el("span", "tax-use-share", p.euros === null ? "" : share.format(p.share) + "\u00a0%"));
      list.appendChild(li);
    });
    section.appendChild(list);
    section.appendChild(el("p", "tax-result-note", "Approximation proportionnelle : l’impôt n’est affecté à aucune dépense précise ; il se mêle aux dotations de l’État, aux emprunts et aux autres recettes."));
    const src = el("p", "tax-result-source");
    src.append("Source : calcul OFGL - source DGFiP (Licence Ouverte v2.0), ", externalA("comptes des communes", "https://data.ofgl.fr/explore/dataset/ofgl-base-communes/"), ", consultés le " + today() + ".");
    section.appendChild(more("Périmètre et méthode", [
      el("p", null, "Budget principal de " + nom + ", exercice " + split.year + " (budgets annexes non inclus). Dépenses réelles de fonctionnement et d’investissement, remboursement du capital de la dette compris ; écritures internes exclues."),
      el("p", null, "Calcul : votre cotisation × part du poste dans le total des sept postes. « Subventions, aides et participations » regroupe les « dépenses d’intervention » de l’OFGL (associations, centre communal d’action sociale, contributions obligatoires)."),
      el("p", null, "Les dépenses de " + split.year + " ne sont pas celles de l’année de votre avis : c’est un ordre de grandeur."),
      src
    ]));
    container.appendChild(section);
  }

  // Bloc 5 : vos € de la part « Intercommunalité », répartis en proportion des dépenses de l'intercommunalité
  // (budget principal, comptes OFGL des groupements à fiscalité propre). Même règle que la part « Commune ».
  function renderUseEpci(container, result, commune, context) {
    const seg = result.segments.find((x) => x.key === "interco");
    const typed = result.cotisations && result.cotisations.interco !== undefined;
    const amount = typed ? result.cotisations.interco : seg ? seg.amount : null;
    const section = answer("À quoi servent vos € versés à l’intercommunalité");
    const epci = context.epci;
    const split = epci ? shareCommune(amount, epci.depenses) : null;
    if (!split) {
      section.appendChild(el("p", "tax-result-line", context.epciStatus === "chargement" ? "Comptes de l’intercommunalité en cours de chargement…"
        : "Répartition indisponible : les comptes de l’intercommunalité (OFGL) ne sont pas reçus ou sont incomplets. Aucune valeur n’est supposée."));
      container.appendChild(section);
      return;
    }
    // Apostrophe typographique, comme dans le reste de la page (noms officiels saisis avec « ' »).
    const nom = String(epci.label || epci.name || "l’intercommunalité").replace(/'/g, "’");
    section.appendChild(el("p", "tax-result-line tax-answer-lead", split.amount === null
      ? "Part de chaque poste dans les dépenses " + split.year + " de " + nom + " :"
      : "Vos " + (typed ? "" : "≈ ") + rond(split.amount) + " versés à " + nom + ", répartis comme ses dépenses " + split.year + " (approximation) :"));
    const list = el("ul", "tax-use");
    split.postes.forEach((p) => {
      const li = el("li", "tax-use-item");
      li.append(el("span", "tax-use-label", p.label), el("strong", "tax-use-amount", p.euros === null ? share.format(p.share) + "\u00a0%" : "≈ " + rond(p.euros)),
        el("span", "tax-use-share", p.euros === null ? "" : share.format(p.share) + "\u00a0%"));
      list.appendChild(li);
    });
    section.appendChild(list);
    section.appendChild(el("p", "tax-result-note", "Approximation proportionnelle : l’impôt n’est affecté à aucune dépense précise ; il se mêle aux dotations de l’État, aux emprunts et aux autres recettes de l’intercommunalité."));
    const src = el("p", "tax-result-source");
    src.append("Source : calcul OFGL - source DGFiP (Licence Ouverte v2.0), ", externalA("comptes des groupements à fiscalité propre", "https://data.ofgl.fr/explore/dataset/ofgl-base-gfp/"), ", consultés le " + today() + ".");
    const nodes = [
      el("p", null, "Budget principal de " + nom + ", exercice " + split.year + " (budgets annexes non inclus, comme l’eau ou l’assainissement s’ils ont leur propre budget). Mêmes sept postes que pour la commune, remboursement du capital de la dette compris ; écritures internes exclues."),
      el("p", null, "Les sommes que l’intercommunalité reverse aux communes (attributions de compensation) ne sont pas comptées comme des dépenses : l’OFGL les déduit de ses recettes (« fiscalité reversée »)."),
      el("p", null, "Les dépenses de " + split.year + " ne sont pas celles de l’année de votre avis : c’est un ordre de grandeur.")
    ];
    if (context.epci2026) {
      nodes.push(el("p", null, "Au 1er janvier 2026, " + (commune ? commune.nom : "la commune") + " fait partie de « " + String(context.epci2026).replace(/'/g, "’") + " » (DGCL). Les derniers comptes publiés (" + split.year + ") sont ceux de l’intercommunalité de l’époque."));
    }
    nodes.push(src);
    section.appendChild(more("Périmètre et méthode", nodes));
    container.appendChild(section);
  }

  function renderResult(container, result, commune, rates, context) {
    context = context || {};
    container.replaceChildren();
    if (result.error) {
      container.appendChild(el("h4", null, "Où va votre argent ?"));
      container.appendChild(el("p", "tax-result-line tax-result-alert", result.error));
      container.hidden = false;
      return;
    }
    renderSplit(container, result, commune, rates);
    renderChange(container, result, commune, context);
    if (commune) renderComparison(container, commune, context);
    if (commune) renderUse(container, result, commune, context);
    if (commune) renderUseEpci(container, result, commune, context);
    container.hidden = false;
  }

  function init() {
    const form = document.getElementById("personal-tax-form");
    const result = document.getElementById("personal-tax-result");
    if (!form || !result) return;
    let commune = null;
    let rates = null;
    const communeName = document.getElementById("personal-tax-commune");
    const communeStatus = document.getElementById("personal-tax-commune-status");
    const rateYear = document.getElementById("personal-tax-rate-year");
    const publicRates = document.getElementById("personal-tax-public-rates");
    const yearSelect = document.getElementById("personal-tax-year");
    const value = (id) => { const f = document.getElementById(id); return f ? f.value : ""; };

    const readInput = () => ({
      year: yearSelect ? yearSelect.value : "",
      total: value("personal-tax-total"),
      base: value("personal-tax-base"),
      communeAmount: value("personal-tax-commune-amount"),
      epciAmount: value("personal-tax-epci-amount"),
      teom: value("personal-tax-teom"),
      syndicatAmount: value("personal-tax-syndicat"),
      tseAmount: value("personal-tax-tse"),
      gemapiAmount: value("personal-tax-gemapi"),
      frais: value("personal-tax-frais"),
      previous: value("personal-tax-previous")
    });
    // Repères de la commune (historique des taux, comparaisons, dépenses) : remplis par app.js, au fil des réponses.
    const lib = typeof window !== "undefined" && window.CitoyenLib ? window.CitoyenLib : null;
    const freshContext = () => ({ revalorisation: lib ? lib.REVALORISATION : {}, history: [], comparaisons: [], comparaisonsStatus: "chargement", depenses: null, depensesStatus: "chargement", epci: null, epciStatus: "chargement", epci2026: null });
    let context = freshContext();
    const refresh = () => renderResult(result, calculate(readInput(), rates), commune, rates, context);

    // Année de l'avis par défaut : celle de l'avis en cours (defaultAvisYear), ajoutée à la liste si besoin.
    if (yearSelect) {
      const year = defaultAvisYear(new Date());
      if (!Array.from(yearSelect.options).some((option) => option.value === year)) {
        const option = el("option", null, year);
        option.value = year;
        yearSelect.insertBefore(option, yearSelect.firstChild);
      }
      yearSelect.value = year;
    }

    window.addEventListener("citoyen:commune-selected", (event) => {
      commune = event.detail && event.detail.commune ? event.detail.commune : null;
      rates = null;
      context = freshContext();
      // Code postal affiché (le code INSEE n'est plus montré : décision de Lucas du 10/12/2026).
      if (communeName) communeName.textContent = commune ? commune.nom + (commune.codesPostaux && commune.codesPostaux.length ? " (" + commune.codesPostaux[0] + ")" : "") : "Aucune commune sélectionnée";
      if (communeStatus) communeStatus.textContent = commune ? "Commune sélectionnée" : "Choisissez d’abord une commune";
      if (rateYear) rateYear.textContent = "Chargement des taux DGFiP…";
      showPublicRates();
      if (!result.hidden) result.appendChild(el("p", "tax-result-line", "La commune a changé : le résultat se met à jour dès que ses taux sont chargés."));
    });

    // Taux publiés de la commune (repliés sous le résultat) : valeurs DGFiP, aucune valeur inventée.
    function showPublicRates() {
      if (!publicRates) return;
      publicRates.replaceChildren();
      if (!commune || !rates) {
        publicRates.appendChild(el("p", "personal-tax-empty", !commune
          ? "Choisissez une commune pour charger ses taux officiels."
          : "Les taux ne sont pas disponibles pour le moment. Aucune valeur n’est inventée."));
        return;
      }
      const byRate = columnRates(rates);
      const fmt = (v) => (isRate(v) ? percent.format(v) + " %" : "Non publié");
      const cards = [
        ["Taux voté par la commune", fmt(byRate.commune), "Colonne « Commune »"],
        ["Taux intercommunal", fmt(byRate.interco), rates.epci || "Colonne « Intercommunalité »"],
        ["Taux plein TEOM", fmt(rates.teom), "Ordures ménagères, hors taux de zone"],
        ["Taux global bâti", rates.global ? fmt(rates.global.tfb) : "Non publié", "Total publié par la DGFiP, hors ordures ménagères"]
      ];
      cards.forEach(([label, amount, note]) => {
        const article = el("article", "personal-tax-rate-card");
        article.append(el("span", null, label), el("strong", null, amount), el("small", null, note));
        publicRates.appendChild(article);
      });
      publicRates.appendChild(el("p", "personal-tax-rate-source", "Année des taux : " + (rates.year || "non précisée") + " (DGFiP)."));
      // Évolution sur les exercices servis par la DGFiP (foncier bâti) ; « Non publié » si absent, jamais 0.
      const history = Array.isArray(rates.history) ? rates.history : [];
      if (history.length > 1) {
        const wrap = el("div", "tax-history-wrap");
        const table = el("table", "tax-history");
        table.appendChild(el("caption", null, "Taux de foncier bâti par année (DGFiP)"));
        const head = el("tr");
        ["Année", "Commune", "Intercommunalité", "Ordures ménagères (taux plein)", "Taux global"].forEach((h) => { const th = el("th", null, h); th.scope = "col"; head.appendChild(th); });
        const thead = el("thead");
        thead.appendChild(head);
        const tbody = el("tbody");
        history.slice().reverse().forEach((h) => {
          const tr = el("tr");
          const th = el("th", null, h.year);
          th.scope = "row";
          tr.appendChild(th);
          ["commune", "interco", "teom", "global"].forEach((k) => tr.appendChild(el("td", null, fmt(h[k]))));
          tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        wrap.appendChild(table);
        publicRates.appendChild(wrap);
      }
    }

    window.addEventListener("citoyen:tax-rates-loaded", (event) => {
      const detail = event.detail || {};
      if (!commune || !detail.commune || detail.commune.code !== commune.code) return;
      rates = detail.rates || null;
      context.history = rates && Array.isArray(rates.history) ? rates.history : [];
      if (rateYear) rateYear.textContent = rates && rates.year
        ? "Taux officiels DGFiP pour " + rates.year + (rates.epci ? " · " + rates.epci : "")
        : "Aucun taux officiel disponible.";
      if (communeStatus) communeStatus.textContent = rates ? "Taux publics chargés" : "Taux indisponibles";
      showPublicRates();
      if (!result.hidden) refresh();
    });

    // Comparaisons (DGFiP) et dépenses (OFGL) de la commune, envoyées par app.js : { commune, part, value }.
    window.addEventListener("citoyen:tax-context-loaded", (event) => {
      const detail = event.detail || {};
      if (!commune || !detail.commune || detail.commune.code !== commune.code) return;
      if (detail.part === "comparaisons") { context.comparaisons = Array.isArray(detail.value) ? detail.value : []; context.comparaisonsStatus = "recu"; }
      if (detail.part === "depenses") { context.depenses = detail.value || null; context.depensesStatus = "recu"; }
      if (detail.part === "epci") { context.epci = detail.value || null; context.epciStatus = "recu"; context.epci2026 = detail.epci2026 || null; }
      if (!result.hidden) refresh();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      refresh();
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "nearest" });
    });

    form.addEventListener("input", () => {
      if (result.hidden || !value("personal-tax-total")) return;
      refresh();
    });
  }

  if (typeof module === "object" && module.exports) module.exports = { defaultAvisYear, renderUseEpci, parseAmount, calculate, describe, columnRates, COLUMNS, TOLERANCE, explainChange, changeLines, rateSteps, rateStepsText, situer, compareText, shareCommune };
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", init);
})();
