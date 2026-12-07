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

  // ---------- Affichage (navigateur seulement) ----------

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderResult(container, result, commune, rates) {
    container.replaceChildren();
    container.appendChild(el("h4", null, "Où va votre argent ?"));
    if (result.error) {
      container.appendChild(el("p", "tax-result-line tax-result-alert", result.error));
      container.hidden = false;
      return;
    }

    const lead = el("p", "tax-result-lead");
    lead.append(el("span", null, "Montant de votre impôt" + (commune ? " · " + commune.nom : "")), el("strong", null, money.format(result.total).replace(/\u202f/g, "\u00a0")));
    // Espace fine insécable remplacée : la police des grands chiffres ne la contient pas toujours.
    container.appendChild(lead);

    if (result.segments.length) {
      // Barre empilée : visuelle seulement ; la liste qui suit donne les mêmes chiffres en texte.
      const bar = el("div", "tax-bar");
      bar.setAttribute("aria-hidden", "true");
      result.segments.forEach((seg) => {
        const part = el("span", "tax-bar-part tax-part-" + seg.key);
        part.style.flexBasis = seg.share + "%";
        bar.appendChild(part);
      });
      container.appendChild(bar);
      const list = el("ul", "tax-legend");
      list.setAttribute("aria-label", "Répartition de votre impôt, en euros et en pourcentage");
      result.segments.forEach((seg) => {
        const li = el("li", "tax-legend-item");
        const swatch = el("span", "tax-swatch tax-part-" + seg.key);
        swatch.setAttribute("aria-hidden", "true");
        li.append(swatch, el("span", "tax-legend-label", seg.label),
          el("strong", "tax-legend-amount", (seg.estimated ? "≈ " : "") + rond(seg.amount)),
          el("span", "tax-legend-share", share.format(seg.share) + " %"));
        list.appendChild(li);
      });
      container.appendChild(list);
    }

    describe(result).lines.forEach((line) => {
      const cls = line.kind === "control-ok" ? "tax-result-good"
        : line.kind === "control-gap" || line.kind === "invalid" ? "tax-result-alert"
          : line.kind === "method" ? "tax-result-method" : "";
      container.appendChild(el("p", ("tax-result-line " + cls).trim(), line.text));
    });

    // Mention de la source des taux (Licence Ouverte : source et date).
    if (rates && ((result.method !== "avis" && result.method !== "aucune") || result.control)) {
      const source = el("p", "tax-result-source");
      const link = el("a", null, "DGFiP, « Fiscalité locale des particuliers »");
      link.href = "https://data.economie.gouv.fr/explore/dataset/fiscalite-locale-des-particuliers/";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.appendChild(el("span", "visually-hidden", " (nouvel onglet)"));
      const today = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
      source.append("Source des taux : ", link, ", exercice " + (rates.year || "non précisé") + ", consultés le " + today + ".");
      container.appendChild(source);
    }
    container.hidden = false;
  }

  function init() {
    const form = document.getElementById("personal-tax-form");
    const result = document.getElementById("personal-tax-result");
    if (!form || !result) return;
    let commune = null;
    let rates = null;
    let yearTouched = false;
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
    const refresh = () => renderResult(result, calculate(readInput(), rates), commune, rates);

    if (yearSelect) yearSelect.addEventListener("change", () => { yearTouched = true; });

    window.addEventListener("citoyen:commune-selected", (event) => {
      commune = event.detail && event.detail.commune ? event.detail.commune : null;
      rates = null;
      if (communeName) communeName.textContent = commune ? commune.nom + " (" + commune.code + ")" : "Aucune commune sélectionnée";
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
    }

    window.addEventListener("citoyen:tax-rates-loaded", (event) => {
      const detail = event.detail || {};
      if (!commune || !detail.commune || detail.commune.code !== commune.code) return;
      rates = detail.rates || null;
      if (rateYear) rateYear.textContent = rates && rates.year
        ? "Taux officiels DGFiP pour " + rates.year + (rates.epci ? " · " + rates.epci : "")
        : "Aucun taux officiel disponible.";
      if (communeStatus) communeStatus.textContent = rates ? "Taux publics chargés" : "Taux indisponibles";
      // L'année de l'avis suit celle des taux tant que l'utilisateur ne l'a pas choisie lui-même.
      if (!yearTouched && rates && rates.year && yearSelect && Array.from(yearSelect.options).some((option) => option.value === String(rates.year))) {
        yearSelect.value = String(rates.year);
      }
      showPublicRates();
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

  if (typeof module === "object" && module.exports) module.exports = { parseAmount, calculate, describe, columnRates, COLUMNS, TOLERANCE };
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", init);
})();
