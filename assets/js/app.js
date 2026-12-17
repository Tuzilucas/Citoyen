(() => {
  "use strict";
  const lib = window.CitoyenLib;
  const REQUEST_TIMEOUT_MS = 10000;
  // Au-delà de 4 s sans réponse de geo.api.gouv.fr, la recherche bascule sur le socle local (data/entities/recherche).
  const GEO_TIMEOUT_MS = 4000;
  // Menu replié sous cette largeur (même seuil que la feuille de style).
  const NAV_COLLAPSED_QUERY = "(max-width: 1179px)";
  const typo = lib.frenchTypo;
  const NEW_TAB = " (nouvel onglet)";
  const DATA_URL = "data/indicators/dette-publique-france.json";
  const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  const ratio = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  let debtData = null;
  // Commune choisie, conservée d’une page à l’autre (voir rememberCommune).
  const COMMUNE_KEY = "citoyen:commune";
  const COMMUNE_INFO_KEY = "citoyen:commune-info";
  let currentCommune = null;

  function formatDebt(value) {
    return money.format(value) + " Md€";
  }

  // Signe moins typographique pour les évolutions affichées.
  function signed(value, formatter) {
    const text = formatter.format(Math.abs(value));
    return (value > 0 ? "+" : value < 0 ? "\u2212" : "") + text;
  }

  // Lien externe : nouvel onglet signalé visuellement (↗) et pour les lecteurs d’écran.
  function externalLink(label, href, className) {
    const a = document.createElement("a");
    if (className) a.className = className;
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = typo(label.endsWith("↗") ? label : label + " ↗");
    const hidden = document.createElement("span");
    hidden.className = "visually-hidden";
    hidden.textContent = NEW_TAB;
    a.appendChild(hidden);
    return a;
  }

  function renderDebt(data) {
    const records = data.records || [];
    const latest = records[0];
    const value = document.getElementById("latest-debt");
    const period = document.getElementById("latest-period");
    const share = document.getElementById("latest-ratio");
    const body = document.getElementById("debt-table-body");
    if (!latest || !value || !period || !share || !body) return;

    value.textContent = formatDebt(latest.debt_eur_billion);
    period.textContent = "milliards d’euros · " + lib.formatQuarter(latest.period) + " · France entière";
    share.textContent = typo(ratio.format(latest.debt_gdp_percent) + " %");
    body.replaceChildren();

    records.forEach((record) => {
      const tr = document.createElement("tr");
      [lib.formatQuarter(record.period), money.format(record.debt_eur_billion), typo(ratio.format(record.debt_gdp_percent) + " %")].forEach((text, index) => {
        const td = document.createElement("td");
        td.textContent = text;
        if (index > 0) td.className = "numeric-cell";
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  function showResult(title, status, paragraphs, links = []) {
    const result = document.getElementById("claim-result");
    if (!result) return;
    result.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = typo(title);
    result.appendChild(heading);
    const badge = document.createElement("span");
    badge.className = "result-status";
    badge.textContent = typo(status);
    result.appendChild(badge);
    paragraphs.forEach((text) => result.appendChild(paragraph(text)));
    links.forEach((link) => {
      const p = document.createElement("p");
      p.appendChild(link.href.startsWith("http") ? externalLink(link.label, link.href) : Object.assign(document.createElement("a"), { href: link.href, textContent: link.label }));
      result.appendChild(p);
    });
    result.hidden = false;
    result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function handleClaim(event) {
    event.preventDefault();
    const text = document.getElementById("claim-text")?.value.trim() || "";
    const period = document.getElementById("claim-period")?.value || "";
    const selectedScope = document.getElementById("claim-scope")?.value || "auto";
    const claimInput = document.getElementById("claim-text");
    if (!text) {
      // Champ vide : message du site (zone aria-live #claim-result) plutôt que la bulle native.
      if (claimInput) { claimInput.setAttribute("aria-invalid", "true"); claimInput.focus(); }
      showResult("Saisissez un chiffre ou une affirmation", "Champ vide", ["Recopiez par exemple « la dette publique est de 3 500 milliards », ou indiquez simplement un sujet (dette, budget, commune)."]);
      return;
    }
    if (claimInput) claimInput.removeAttribute("aria-invalid");
    // Toutes les communes de France sont reconnues grâce au socle commun (chargé à la demande).
    let isCommuneName = null;
    try { isCommuneName = lib.communeNameSet(await loadSearchFile("noms")); } catch (error) { isCommuneName = null; }
    const topic = lib.detectTopic(text, selectedScope, isCommuneName);

    if (topic === "dette" && debtData && /^\d{4}(-\d{4})?$/.test(period)) {
      showResult("La dette se mesure par trimestre", "Période à préciser", [
        "La dette publique est un stock mesuré à la fin de chaque trimestre, pas un montant annuel. Pour une année, choisissez le 4e trimestre, qui correspond à la dette au 31 décembre.",
        "Aucune comparaison n'est produite tant que la période n'est pas précisée."
      ], [{ label: "Voir la définition de la dette de Maastricht", href: "https://www.insee.fr/fr/metadonnees/definition/c1091" }]);
      return;
    }
    if (topic === "dette" && debtData) {
      const match = period ? debtData.records.find((record) => record.period === period) : debtData.records[0];
      if (!match) {
        showResult("Période non couverte par cette série", "Données insuffisantes", [
          "La série affichée sur ce site ne contient pas la période choisie. Aucune conclusion n'est produite.",
          "Vous pouvez consulter la série complète dans le fichier officiel de l'INSEE (lien ci-dessous)."
        ], [
          { label: "Ouvrir les données brutes INSEE (XLSX)", href: debtData.source.raw_file_url },
          { label: "Voir la définition de la dette de Maastricht", href: "https://www.insee.fr/fr/metadonnees/definition/c1091" }
        ]);
        return;
      }
      const amountMatch = text.match(/(\d[\d\s]*(?:[,.]\d+)?)\s*milliards?/i);
      let comparison = "Le montant de l'affirmation n'a pas pu être lu de façon fiable. Comparez la valeur de référence avec le texte original et vérifiez le périmètre.";
      if (amountMatch) {
        const claimed = Number(amountMatch[1].replace(/\s/g, "").replace(",", "."));
        if (Number.isFinite(claimed)) {
          const delta = match.debt_eur_billion - claimed;
          const absDelta = Math.abs(delta);
          comparison = "Le texte contient " + formatDebt(claimed) + ". L'écart avec la référence de l'INSEE est de " + formatDebt(absDelta) + " (" + (delta >= 0 ? "la référence est supérieure" : "la référence est inférieure") + "). Cet écart ne suffit pas à qualifier l'affirmation : vérifiez l'arrondi, la période et le périmètre exacts.";
        }
      }
      showResult("Référence officielle trouvée : dette publique", "Comparaison indicative · source INSEE", [
        "Période : " + lib.formatQuarter(match.period) + ".",
        "Valeur publiée par l'INSEE : " + formatDebt(match.debt_eur_billion) + " (milliards d'euros), soit " + ratio.format(match.debt_gdp_percent) + " % du PIB.",
        comparison,
        "Périmètre : dette brute consolidée de toutes les administrations publiques françaises, au sens de Maastricht. C'est un stock en fin de trimestre, pas le budget de l'année.",
        "Valeurs rapprochées du fichier officiel de l'INSEE (XLSX) le 7 décembre 2026. Aucun verdict « vrai » ou « faux » n'est émis."
      ], [
        { label: "Ouvrir le fichier brut officiel (XLSX)", href: debtData.source.raw_file_url },
        { label: "Ouvrir la page de référence de l'INSEE", href: debtData.source.official_page_url },
        { label: "Voir la publication de l'INSEE du 29 septembre 2026", href: debtData.extraction.cross_check.official_release_page_url },
        { label: "Afficher les données utilisées par ce site (JSON)", href: DATA_URL }
      ]);
      return;
    }

    const guidance = {
      education: {
        title: "Sujet identifié : budget de l'Éducation nationale",
        links: [{ label: "Consulter les données détaillées des comptes nationaux — INSEE", href: "https://www.insee.fr/fr/statistiques/8988843" }, { label: "Consulter le portail officiel du budget de l'État", href: "https://www.budget.gouv.fr/" }],
        paragraphs: [
          "Ce site ne propose pas encore de série annuelle comparable pour ce montant.",
          "Deux sources officielles mesurent des choses différentes : la loi de finances de l'État (mission « Enseignement scolaire », crédits votés puis consommés) et le compte de l'éducation publié par le ministère, qui ajoute notamment les dépenses des collectivités et des familles.",
          "Pour comparer, précisez d'abord ce que vise l'affirmation : crédits votés, crédits consommés, budget du ministère ou dépense d'éducation plus large.",
          "Précisez aussi s'il s'agit d'euros courants ou d'euros constants (corrigés de l'inflation).",
          "Sans donnée ici, l'affirmation n'est ni confirmée ni contredite."
        ]
      },
      commune: {
        title: "Sujet identifié : finances communales",
        links: [{ label: "Ouvrir les comptes des communes — OFGL", href: "https://data.ofgl.fr/explore/dataset/ofgl-base-communes/" }, { label: "Ouvrir les comptes individuels DGFiP 2025", href: "https://www.data.gouv.fr/datasets/comptes-individuels-des-communes-fichier-global-2025" }],
        paragraphs: [
          "Recherchez la commune dans la page « Ma commune » : ses comptes publiés par l'OFGL et la DGFiP s'affichent avec leurs définitions.",
          "Pour comparer, distinguez le budget principal, les budgets annexes et les comptes consolidés. Distinguez aussi les prévisions et les comptes exécutés.",
          "Aucun verdict n'est produit sans donnée correspondant exactement à la question."
        ]
      },
      "budget-etat": {
        title: "Sujet identifié : budget de l'État",
        links: [{ label: "Portail officiel du budget de l'État", href: "https://www.budget.gouv.fr/" }, { label: "Données détaillées des comptes nationaux — INSEE", href: "https://www.insee.fr/fr/statistiques/8988843" }],
        paragraphs: [
          "Les crédits votés au budget de l'État et les dépenses réellement exécutées ne sont pas la même chose.",
          "Ce site ne propose pas encore de série annuelle comparable pour ce sujet.",
          "Vous pouvez consulter les documents officiels du budget de l'État (liens ci-dessous)."
        ]
      },
      unknown: {
        title: "Précisez le sujet à vérifier",
        links: [{ label: "Parcourir les données officielles de l'INSEE", href: "https://www.insee.fr/fr/statistiques" }],
        paragraphs: [
          "Ce sujet n'est pas reconnu, ou le site n'a pas de série correspondante.",
          "Essayez « dette publique », « budget de l'Éducation nationale » ou « finances d'une commune ». Aucun résultat n'est inventé quand les données manquent."
        ]
      }
    };
    // Finances communales : la recherche de commune est sur la page « Ma commune » (lien interne en tête).
    if (!document.getElementById("commune-form")) guidance.commune.links.unshift({ label: "Ma commune : rechercher une commune", href: pageHref("commune.html") });
    const result = guidance[topic] || guidance.unknown;
    const periodLabel = /^\d{4}-T[1-4]$/.test(period) ? lib.formatQuarter(period) : period;
    const paragraphs = period ? ["Période demandée : " + periodLabel + ".", ...result.paragraphs] : result.paragraphs;
    showResult(result.title, "Pas de donnée comparable sur ce site", paragraphs, result.links);
  }

  const normalizeSearch = (value) => lib.normalizeText(value);

  function addResultLink(container, label, href) {
    const p = document.createElement("p");
    p.appendChild(externalLink(label, href));
    container.appendChild(p);
  }

  const formatFinancialAmount = lib.formatEuros;

  class ServiceError extends Error {
    constructor(service, reason, timeoutMs) {
      super(service + " : " + reason);
      this.service = service;
      this.reason = reason;
      this.timeoutMs = timeoutMs || REQUEST_TIMEOUT_MS;
    }
  }

  // fetch avec délai maximal et annulation liée à la recherche en cours.
  async function fetchJson(url, service, signal, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    } catch (error) {
      if (signal && signal.aborted) throw error;
      throw new ServiceError(service, controller.signal.aborted ? "timeout" : "network", timeoutMs);
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
    if (!response.ok) throw new ServiceError(service, "http-" + response.status);
    try {
      return await response.json();
    } catch (error) {
      throw new ServiceError(service, "format");
    }
  }

  // Socle commun des territoires (data/entities) : même structure pour toutes les communes.
  // Index de recherche découpé (data/entities/recherche/) : un petit manifeste, un fichier par département et
  // les noms seuls ; chaque fichier n'est lu qu'au besoin, une seule fois (nouvel essai après une erreur).
  const searchFiles = new Map();
  function loadSearchFile(name) {
    if (!searchFiles.has(name)) {
      searchFiles.set(name, fetchJson("data/entities/recherche/" + encodeURIComponent(name) + ".json", "socle").catch((error) => { searchFiles.delete(name); throw error; }));
    }
    return searchFiles.get(name);
  }
  // Recherche de secours : même résultat que l'ancien index complet, en ne lisant que les fichiers utiles.
  async function searchSocle(kind, limit) {
    const manifest = await loadSearchFile("index");
    let deps = lib.socleSearchParts(manifest, kind, null, limit);
    if (deps === null) deps = lib.socleSearchParts(manifest, kind, await loadSearchFile("noms"), limit);
    const parts = await Promise.all(deps.map(loadSearchFile));
    return lib.searchSocleIndex(lib.assembleSocleIndex(parts), kind, limit);
  }
  const socleFiles = new Map();
  async function loadSocleCommune(commune) {
    const code = String(commune.code || "").toUpperCase();
    const dep = commune.codeDepartement || (/^97/.test(code) ? code.slice(0, 3) : code.slice(0, 2));
    if (!socleFiles.has(dep)) socleFiles.set(dep, fetchJson("data/entities/communes/" + encodeURIComponent(dep) + ".json", "socle").catch(() => null));
    const file = await socleFiles.get(dep);
    return file && Array.isArray(file.entities) ? file.entities.find((e) => e.entity_id === code) || null : null;
  }

  // Récupère toutes les pages (100 lignes maximum par appel) pour une commune identifiée par son code INSEE.
  // La première page donne le total : les suivantes partent ensuite en même temps (4 pages pour une commune moyenne :
  // environ 2 s au lieu de 4,5 s mesurées le 17/12/2026), puis sont remises dans l'ordre des décalages.
  async function fetchOfglPage(code, page, signal) {
    const params = lib.buildOfglParams(code, page * lib.OFGL.pageSize);
    // Une coupure réseau ou un délai dépassé est réessayé une fois ; une erreur HTTP ne l'est pas.
    let payload;
    try {
      payload = await fetchJson(lib.OFGL.endpoint + "?" + params.toString(), "ofgl", signal);
    } catch (error) {
      if ((signal && signal.aborted) || !error || !["network", "timeout"].includes(error.reason)) throw error;
      payload = await fetchJson(lib.OFGL.endpoint + "?" + params.toString(), "ofgl", signal);
    }
    if (!payload || !Array.isArray(payload.results)) throw new ServiceError("ofgl", "format");
    return payload;
  }
  async function downloadCommuneFinances(code, signal) {
    const size = lib.OFGL.pageSize;
    const first = await fetchOfglPage(code, 0, signal);
    const rows = [...first.results];
    let total = typeof first.total_count === "number" ? first.total_count : null;
    if (first.results.length >= size && total !== null && rows.length < total) {
      const pages = Math.min(Math.ceil(total / size), lib.OFGL.maxPages);
      const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => fetchOfglPage(code, i + 1, signal)));
      rest.forEach((payload) => {
        rows.push(...payload.results);
        if (typeof payload.total_count === "number") total = payload.total_count;
      });
    } else if (first.results.length >= size && total === null) {
      // Total inconnu : pages lues une à une jusqu'à une page incomplète (comportement d'origine).
      for (let page = 1; page < lib.OFGL.maxPages; page += 1) {
        const payload = await fetchOfglPage(code, page, signal);
        rows.push(...payload.results);
        if (typeof payload.total_count === "number") total = payload.total_count;
        if (payload.results.length < size || (total !== null && rows.length >= total)) break;
      }
    }
    // Date de récupération réelle des lignes : affichée comme date de consultation de la source.
    return { rows, total, retrievedAt: new Date().toISOString() };
  }
  // Commune déjà connue à l'ouverture (adresse ou rappel) : ses comptes partent sans attendre geo.api.gouv.fr.
  // Le résultat n'est servi qu'une fois, à la première demande de la même commune ; une erreur relance un appel normal.
  const prefetchedFinances = new Map();
  function prefetchCommuneFinances(code) {
    if (!lib.isInseeCode(code) || prefetchedFinances.has(code)) return;
    prefetchedFinances.set(code, downloadCommuneFinances(code, null).catch(() => null));
  }
  async function fetchCommuneFinances(commune, signal) {
    const code = String(commune.code).toUpperCase();
    if (prefetchedFinances.has(code)) {
      const pending = prefetchedFinances.get(code);
      prefetchedFinances.delete(code);
      const data = await pending;
      if (signal && signal.aborted) throw new DOMException("Recherche annulée", "AbortError");
      if (data) return data;
    }
    return downloadCommuneFinances(code, signal);
  }

  function serviceErrorText(error, serviceLabel) {
    const reason = error && error.reason ? error.reason : "network";
    if (reason === "timeout") return serviceLabel + " n’a pas répondu dans le délai de " + Math.round((error.timeoutMs || REQUEST_TIMEOUT_MS) / 1000) + " secondes.";
    if (reason === "format") return serviceLabel + " a renvoyé une réponse dans un format inattendu.";
    if (reason.startsWith("http-")) return serviceLabel + " a refusé ou n’a pas pu traiter la demande (code " + reason.slice(5) + ").";
    return serviceLabel + " est injoignable (réseau ou blocage du navigateur).";
  }

  function statusBadge(text, tone) {
    const status = document.createElement("span");
    status.className = "result-status" + (tone ? " result-status-" + tone : "");
    status.textContent = typo(text);
    return status;
  }

  function paragraph(text, className) {
    const p = document.createElement("p");
    if (className) p.className = className;
    p.textContent = typo(text);
    return p;
  }

  // Message de panne d’un service : sans double négation, avec ce que le lecteur peut faire.
  function unavailableText(error, serviceLabel, what) {
    return serviceErrorText(error, serviceLabel) + " " + what + " Les données existent peut-être : réessayez dans quelques minutes ou consultez directement la source officielle.";
  }

  function sourceLink(commune) {
    return externalLink("Ouvrir la source officielle (OFGL)", lib.ofglDatasetLink(commune.code), "button button-primary");
  }

  function postalText(commune) {
    const cps = commune.codesPostaux || [];
    return cps.length ? "Code" + (cps.length > 1 ? "s" : "") + " postal" + (cps.length > 1 ? "aux" : "") + " : " + cps.join(", ") + " · " : "";
  }

  function communeHeader(card, commune) {
    const title = document.createElement("h3");
    title.textContent = commune.nom;
    // Un seul code montré : le code postal (le code INSEE reste dans l'adresse et les sources, pas à l'écran).
    const meta = paragraph(postalText(commune) + "Département : " + (commune.codeDepartement || "non précisé"), "commune-meta");
    card.append(title, meta);
  }

  // Alerte visible quand une source répond dans un format inattendu (citoyen-lib.js, check…Format) : sans elle,
  // un champ renommé ferait passer toutes les valeurs à « Non disponible » sans explication.
  function formatAlert(serviceLabel, check) {
    const text = lib.formatAlertText(serviceLabel, check);
    if (!text) return null;
    const box = document.createElement("div");
    box.className = "format-alert";
    box.setAttribute("role", "status");
    box.append(statusBadge("Format inattendu", "error"), paragraph(text));
    return box;
  }

  function renderCommuneFinances(card, commune, data) {
    const summary = lib.summarizeOfglRecords(data.rows, data.total, commune.code);
    const alertOfgl = formatAlert("L’OFGL", lib.checkOfglFormat(data.rows));
    if (alertOfgl) card.appendChild(alertOfgl);
    if (!summary.received) {
      card.append(
        statusBadge("Aucune ligne financière reçue", "warning"),
        paragraph("L’OFGL n’a renvoyé aucune ligne pour le code INSEE " + commune.code + " (budget principal). Une ligne absente ne vaut pas zéro : aucun montant n’est affiché. Consultez la source officielle pour vérifier.")
      );
      return;
    }
    if (!summary.complete) {
      card.append(
        statusBadge("Réponse incomplète · aucun montant affiché", "warning"),
        paragraph("L’OFGL annonce " + summary.totalCount + " lignes, mais seulement " + summary.received + " ont été reçues. L’exercice le plus récent ne peut pas être déterminé de façon fiable : les montants ne sont pas affichés.")
      );
      return;
    }
    if (summary.latestYear === null) {
      card.append(statusBadge("Exercice non identifiable", "warning"), paragraph(
        (summary.foreignCount ? summary.foreignCount + " ligne(s) reçue(s) concernaient un autre code INSEE et ont été écartées. " : "") +
        "Aucune ligne restante ne comporte d’exercice exploitable pour le code INSEE " + commune.code + ". Aucun montant n’est affiché."));
      return;
    }
    card.append(
      statusBadge("Données OFGL · exercice " + summary.latestYear + " · budget principal · lecture automatique", "warning"),
      paragraph("Montants lus automatiquement dans la base de données de l’OFGL, pour le dernier exercice reçu (" + summary.received + " lignes). Ce sont les totaux publiés par l’OFGL, hors écritures comptables internes (opérations d’ordre). Ils peuvent différer de la fiche DGFiP de la commune, dont le périmètre n’est pas le même. Une ligne absente ne vaut pas zéro."),
      // Mention mot pour mot demandée par l’OFGL (Licence Ouverte v2.0, métadonnées consultées le 07/12/2026).
      paragraph("Source : calcul OFGL - source DGFiP (Licence Ouverte v2.0).", "commune-method-note")
    );
    if (summary.foreignCount) card.appendChild(paragraph(summary.foreignCount + " ligne(s) concernant un autre code INSEE ont été écartées.", "commune-method-note"));
    const list = document.createElement("dl");
    list.className = "finance-result-list";
    const selected = lib.selectPriorityAggregates(summary.latestRecords);
    const shown = selected.length ? selected : summary.latestRecords.slice().sort((a, b) => String(a[lib.OFGL.fields.aggregate]).localeCompare(String(b[lib.OFGL.fields.aggregate]), "fr")).slice(0, 8);
    shown.forEach((row) => {
      const dt = document.createElement("dt");
      dt.textContent = row[lib.OFGL.fields.aggregate] || "Poste comptable non nommé";
      const dd = document.createElement("dd");
      const amount = lib.pickAmount(row);
      const perCapita = lib.pickPerCapita(row);
      dd.textContent = amount === null ? "Non disponible" : formatFinancialAmount(amount);
      if (amount !== null && perCapita !== null) dd.textContent += " · " + formatFinancialAmount(perCapita) + "/hab.";
      list.append(dt, dd);
    });
    card.appendChild(list);
    card.appendChild(paragraph(
      (selected.length ? "" : "Les postes comptables habituels n’ont pas été reconnus : les premiers postes reçus sont affichés par ordre alphabétique. ") +
      "Exercices reçus : " + summary.years.join(", ") + ". Montants en euros courants, non corrigés de l’inflation. Budgets annexes non inclus. Montants par habitant : calcul de l’OFGL, avec sa population de l’exercice.", "commune-method-note"));
  }

  function renderFinanceError(card, error) {
    card.append(
      statusBadge("Comptes momentanément indisponibles", "error"),
      paragraph(unavailableText(error, "Le service de l’OFGL", "Aucun montant n’est affiché."))
    );
  }

  // Définitions courtes (phrases de 25 mots au plus) ; la définition complète est celle du glossaire, commune aux deux sites.
  const MUNICIPAL_DEFINITIONS = [
    { id: "operating_revenue", key: "Recettes de fonctionnement", aliases: ["recettes de fonctionnement"], label: "Recettes de fonctionnement", glossary: "recettes-de-fonctionnement", definition: "Les ressources courantes de l’année : impôts, dotations, participations et produits des services. Ce n’est pas une somme librement disponible.", formula: "Total des recettes de fonctionnement publié par l’OFGL." },
    { id: "operating_expenses", key: "Dépenses de fonctionnement", aliases: ["depenses de fonctionnement"], label: "Dépenses de fonctionnement", glossary: "charges-depenses-de-fonctionnement", definition: "Le coût courant des services : personnel, énergie, achats, entretien, prestations. Le contenu exact dépend du classement comptable.", formula: "Total des dépenses de fonctionnement publié par l’OFGL." },
    { id: "gross_savings", key: "Épargne brute", aliases: ["epargne brute", "capacite d'autofinancement brute"], label: "Épargne brute", glossary: "epargne-brute", definition: "La marge de l’année sur le fonctionnement. Elle vient avant le remboursement du capital des emprunts et le financement des investissements.", formula: "Contrôle : recettes − dépenses de fonctionnement. La définition comptable de la source prévaut." },
    { id: "net_savings", key: "Épargne nette", aliases: ["epargne nette"], label: "Épargne nette", glossary: "epargne-nette", definition: "La marge qui reste après le remboursement du capital de la dette. Elle ne représente pas, à elle seule, tout le financement disponible.", formula: "Souvent : épargne brute − remboursement du capital. Vérifiez la définition de l’OFGL." },
    { id: "debt_outstanding", key: "Encours de dette", aliases: ["encours de dette", "dette"], label: "Encours de dette", glossary: "encours-de-dette", definition: "Le capital restant dû à une date, en général en fin d’année. C’est un stock, différent des emprunts, remboursements et intérêts de l’année.", formula: "Encours déclaré pour l’exercice. La date de référence figure dans la fiche de l’indicateur." },
    { id: "debt_service", key: "Annuité de la dette", aliases: ["annuite de la dette"], label: "Annuité de la dette", glossary: "annuite-de-la-dette", definition: "La somme payée sur l’année au titre de la dette : en général, le capital remboursé et les intérêts. Ce n’est pas la dette restante.", formula: "Total publié par l’OFGL ; son périmètre précis est décrit dans la documentation de l’OFGL." },
    { id: "equipment_expenses", key: "Dépenses d’équipement", aliases: ["depenses d'equipement"], label: "Dépenses d’équipement", glossary: "depenses-d-equipement", definition: "Ce qui sert à construire, acheter ou rénover durablement : bâtiments, écoles, voirie, matériels. C’est une partie des dépenses d’investissement.", formula: "Total des dépenses d’équipement publié par l’OFGL." },
    { id: "investment_expenses", key: "Dépenses d’investissement", aliases: ["depenses d'investissement"], label: "Dépenses d’investissement", glossary: "depenses-d-investissement", definition: "Les dépenses classées en investissement. Elles dépassent parfois les seuls équipements. Comparez seulement des séries définies de la même façon.", formula: "Total des dépenses d’investissement publié par l’OFGL." },
    { id: "investment_revenue", key: "Recettes d’investissement", aliases: ["recettes d'investissement"], label: "Recettes d’investissement", glossary: "recettes-d-investissement", definition: "Les ressources qui financent l’investissement : subventions, fonds, cessions, emprunts selon le total. Un emprunt finance une dépense, mais il augmente la dette.", formula: "Total des recettes d’investissement publié par l’OFGL." },
    { id: "staff_costs", key: "Frais de personnel", aliases: ["frais de personnel", "charges de personnel"], label: "Frais de personnel", glossary: null, definition: "Les dépenses liées aux agents et à leur rémunération. Leur part dans les dépenses informe, mais ne mesure pas l’efficacité des services.", formula: "Frais de personnel ÷ dépenses de fonctionnement × 100, si les deux totaux sont disponibles." }
  ];

  function municipalNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function municipalRow(rows, definition, year) {
    const f = lib.OFGL.fields;
    return rows.find((row) => {
      if (year !== undefined && Number(row[f.year]) !== Number(year)) return false;
      const label = lib.normalizeText(row[f.aggregate] || "");
      return definition.aliases.some((alias) => label === lib.normalizeText(alias));
    }) || null;
  }

  function municipalValue(rows, definition, year) {
    const row = municipalRow(rows, definition, year);
    return row ? lib.pickAmount(row) : null;
  }

  function appendMunicipalMetric(container, definition, value, perCapita, year, retrievedAt) {
    const card = document.createElement("article");
    card.className = "municipal-metric";
    const label = paragraph(definition.label, "municipal-metric-label");
    const amount = paragraph(value === null ? "Non disponible" : formatFinancialAmount(value), "municipal-metric-value");
    const context = paragraph(perCapita === null ? "Montant par habitant non disponible" : formatFinancialAmount(perCapita) + " par habitant (calcul de l’OFGL, avec sa population de l’exercice) · " + year, "municipal-metric-context");
    const meaning = paragraph(definition.definition, "municipal-metric-definition");
    const formula = paragraph("Calcul : " + definition.formula, "municipal-metric-definition");
    card.append(label, amount, context, meaning, formula);
    if (definition.glossary) {
      const more = document.createElement("p");
      more.className = "municipal-metric-definition";
      const link = document.createElement("a");
      // Le glossaire est sur la page « En savoir plus » (ancre locale s’il est dans la page).
      link.href = document.getElementById(definition.glossary) ? "#" + definition.glossary : pageHref("en-savoir-plus.html", definition.glossary);
      link.textContent = "Définition complète dans le glossaire";
      more.appendChild(link);
      card.appendChild(more);
    }
    appendIndicatorQuality(card, definition.id, retrievedAt);
    container.appendChild(card);
  }

  // Statut de vérification, date de consultation de la source, date de vérification à la main et limites d’un
  // indicateur (citoyen-lib.js, indicatorQuality) : même bloc pour toutes les communes. Aucun verdict n’est émis.
  function appendIndicatorQuality(container, id, retrievedAt) {
    const q = lib.indicatorQuality(id, retrievedAt);
    if (!q) return;
    const box = document.createElement("div");
    box.className = "indicator-quality";
    box.dataset.indicator = id;
    const status = document.createElement("p");
    status.className = "indicator-quality-status";
    status.appendChild(statusBadge("Statut : " + q.status_label, "warning"));
    const dates = document.createElement("dl");
    dates.className = "indicator-quality-dates";
    [
      ["Source consultée le", q.retrieved_at ? lib.formatQualityDate(q.retrieved_at) + " (lecture de l’API de l’OFGL)" : "non consignée"],
      ["Vérifié à la main le", q.verification_date ? lib.formatQualityDate(q.verification_date) : q.verification_date_label]
    ].forEach(([term, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = typo(term);
      const dd = document.createElement("dd");
      dd.textContent = typo(value);
      dates.append(dt, dd);
    });
    const title = paragraph("Ce que ce chiffre ne dit pas", "indicator-quality-title");
    const limits = document.createElement("ul");
    limits.className = "indicator-quality-limits";
    q.limits.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = typo(text);
      limits.appendChild(li);
    });
    box.append(status, dates, title, limits);
    container.appendChild(box);
  }

  function renderSelectedTerritory(commune, data, signal) {
    const title = document.getElementById("municipal-title");
    const status = document.getElementById("municipal-status");
    const intro = document.getElementById("municipal-intro");
    const metrics = document.getElementById("commune-metrics");
    const calculations = document.getElementById("commune-calculs");
    const analysis = document.getElementById("commune-analysis");
    const historyWrap = document.getElementById("municipal-history-wrap");
    const history = document.getElementById("commune-history-body");
    // Page sans analyse détaillée (accueil) : seul le bandeau de chiffres clés reprend la commune.
    if (!metrics || !analysis) { updateRibbonFromData(commune, data); return; }

    const summary = lib.summarizeOfglRecords(data.rows, data.total, commune.code);
    if (title) title.textContent = "Les finances de " + commune.nom;
    if (status) status.textContent = !summary.complete ? "Données incomplètes" : "Données OFGL · lecture automatique";
    if (intro) intro.textContent = typo("Commune : " + commune.nom + " · " + postalText(commune) + "département " + (commune.codeDepartement || "non précisé") + ". Budget principal seulement. Les chiffres viennent de la base de données de l’OFGL. Une donnée absente ne vaut jamais zéro. Les résultats décrivent la situation : ils ne disent pas, à eux seuls, si la commune est bien ou mal gérée.");
    metrics.replaceChildren();
    calculations.replaceChildren();
    analysis.replaceChildren();
    analysis.hidden = false;
    if (history) history.replaceChildren();
    const alertOfgl = formatAlert("L’OFGL", lib.checkOfglFormat(data.rows));
    if (alertOfgl) metrics.appendChild(alertOfgl);

    if (!summary.complete || summary.latestYear === null) {
      if (status) status.textContent = "Impossible de valider la série";
      metrics.appendChild(paragraph("Aucun montant de synthèse n’est affiché : la réponse de l’OFGL est incomplète, ou l’exercice ne peut pas être identifié de façon fiable. " + summary.received + " ligne(s) reçue(s), " + (summary.totalCount === null ? "total non communiqué" : summary.totalCount + " ligne(s) annoncée(s)") + ".", "commune-method-note"));
      analysis.append(paragraph("Pourquoi aucun chiffre n’est présenté : choisir le dernier exercice à partir d’une réponse tronquée pourrait mélanger des années ou oublier des postes. Réessayez plus tard ou ouvrez la fiche OFGL de cette commune."));
      if (historyWrap) historyWrap.hidden = true;
      renderDatasetTools(commune, null);
      renderTrend(commune, null);
      return;
    }

    const latestYear = summary.latestYear;
    const retrievedAt = data.retrievedAt || null;
    const shown = MUNICIPAL_DEFINITIONS.filter((d) => municipalRow(summary.latestRecords, d, latestYear));
    shown.forEach((d) => {
      const row = municipalRow(summary.latestRecords, d, latestYear);
      appendMunicipalMetric(metrics, d, lib.pickAmount(row), lib.pickPerCapita(row), latestYear, retrievedAt);
    });
    if (!shown.length) metrics.appendChild(paragraph("L’OFGL a renvoyé des lignes, mais aucun des postes comptables habituels n’a été reconnu. Aucun montant n’est interprété automatiquement. Consultez la source officielle et ses libellés.", "commune-method-note"));

    const revenue = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[0], latestYear);
    const expense = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[1], latestYear);
    const savings = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[2], latestYear);
    const netSavings = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[3], latestYear);
    const debt = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[4], latestYear);
    const annuity = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[5], latestYear);
    const equipment = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[6], latestYear);
    const investment = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[7], latestYear);
    const investmentRevenue = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[8], latestYear);
    const staff = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[9], latestYear);
    const ratio = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const addCalculation = (label, value, explanation, id) => {
      const article = document.createElement("article");
      article.className = "municipal-calculation";
      const h = document.createElement("strong");
      h.textContent = label;
      const v = document.createElement("span");
      v.textContent = value === null || !Number.isFinite(value) ? "Non calculable" : typo(ratio.format(value) + (label.includes("désendettement") ? " ans" : " %"));
      article.append(h, v, paragraph(explanation));
      appendIndicatorQuality(article, id, retrievedAt);
      calculations.appendChild(article);
    };
    const savingsRate = grossSavingsRate(revenue, savings);
    const staffRate = expense !== null && expense > 0 && staff !== null ? staff / expense * 100 : null;
    const debtYears = savings !== null && savings > 0 && debt !== null ? debt / savings : null;
    addCalculation("Taux d’épargne brute", savingsRate, "Épargne brute ÷ recettes de fonctionnement × 100. C’est la part des recettes courantes mise de côté. Il ne dit pas si les services sont suffisants ni si les investissements sont utiles.", "gross_savings_rate");
    addCalculation("Dépenses de personnel / fonctionnement", staffRate, "Frais de personnel ÷ dépenses de fonctionnement × 100. Affiché seulement si les deux totaux sont présents et positifs. Il ne mesure, à lui seul, ni la productivité ni la qualité du service.", "staff_to_operating_expenses");
    addCalculation("Capacité de désendettement théorique", debtYears, "Encours de dette ÷ épargne brute, en années. Le calcul suppose que toute l’épargne brute rembourse la dette, ce qui n’arrive jamais en pratique. Non interprétable si l’épargne brute est nulle ou négative.", "debt_to_gross_savings");
    if (revenue !== null && expense !== null) {
      const article = document.createElement("article");
      article.className = "municipal-calculation";
      const h = document.createElement("strong"); h.textContent = "Écart recettes − dépenses de fonctionnement";
      const v = document.createElement("span"); v.textContent = formatFinancialAmount(revenue - expense);
      article.append(h, v, paragraph("Simple soustraction des deux totaux de l’OFGL. Le résultat peut différer de l’épargne brute officielle, dont la définition comptable est plus précise. Vérifiez cette définition avant de les assimiler."));
      appendIndicatorQuality(article, "operating_gap", retrievedAt);
      calculations.appendChild(article);
    }

    const firstYear = summary.years.length ? Math.min(...summary.years) : latestYear;
    const yearList = summary.years.slice().sort((a, b) => a - b);
    const firstRevenue = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[0], firstYear);
    const firstExpense = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[1], firstYear);
    const firstSavings = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[2], firstYear);
    const firstDebt = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[4], firstYear);
    const changeText = (label, first, last) => {
      if (firstYear === latestYear) return label + " : évolution non calculable (une seule année reçue).";
      const pct = lib.percentChange(last, first);
      if (pct === null) return label + " : évolution non calculable (valeur de départ absente, nulle ou négative).";
      if (Math.abs(pct) < 0.05) return label + " : quasi stable entre " + firstYear + " et " + latestYear + " (variation inférieure à 0,1 %, en euros courants).";
      return label + " : " + (pct > 0 ? "hausse" : "baisse") + " de " + ratio.format(Math.abs(pct)) + " % entre " + firstYear + " et " + latestYear + " (en euros courants).";
    };
    // Lecture en fiches (demande de Lucas du 10/12/2026 : le bloc en paragraphes était illisible) : pour chaque
    // poste, le montant en gros, une phrase « c'est quoi », et le reste replié dans « À savoir ».
    const lead = document.createElement("h3");
    lead.className = "readout-title";
    lead.textContent = "Lire les comptes de " + commune.nom + " : exercice " + latestYear;
    analysis.appendChild(lead);
    analysis.appendChild(paragraph(["Budget principal, dernier exercice reçu.", "Les recettes et les dépenses sont des flux : elles se mesurent sur l’année.", "La dette est un stock : elle se mesure à une date.", "Ne comparez donc pas directement les dépenses de l’année et la dette."].join(" "), "readout-intro"));
    const cards = document.createElement("div");
    cards.className = "readout-cards";
    const card = (label, value, detail, what, more) => {
      const art = document.createElement("article");
      art.className = "readout-card";
      const h = document.createElement("h4"); h.textContent = label;
      const v = document.createElement("p"); v.className = "readout-value"; v.textContent = typo(value);
      art.append(h, v);
      if (detail) art.appendChild(paragraph(detail, "readout-detail"));
      art.appendChild(paragraph(what, "readout-what"));
      if (more.length) {
        const d = document.createElement("details");
        d.className = "readout-more";
        const sm = document.createElement("summary"); sm.textContent = "À savoir";
        const ul = document.createElement("ul");
        more.forEach((t) => { const li = document.createElement("li"); li.textContent = typo(t); ul.appendChild(li); });
        d.append(sm, ul);
        art.appendChild(d);
      }
      cards.appendChild(art);
    };
    if (revenue !== null) card("Recettes de fonctionnement", formatFinancialAmount(revenue), null, "Les ressources courantes qui financent les services.", ["Leur hausse peut venir des impôts, des dotations, des tarifs ou d’autres causes ; les totaux seuls ne disent pas laquelle."]);
    if (expense !== null) card("Dépenses de fonctionnement", formatFinancialAmount(expense), null, "Le coût courant des services.", ["Une hausse peut refléter les prix, l’énergie, les salaires, les besoins ou le périmètre.", "Pour conclure, il faut détailler les postes et comparer avec des communes comparables."]);
    if (savings !== null) card("Épargne brute", formatFinancialAmount(savings), savingsRate === null ? null : ratio.format(savingsRate) + " % des recettes de fonctionnement", "Ce qui reste des recettes courantes après les dépenses courantes.", ["Cette somme n’est pas forcément libre : elle sert d’abord à rembourser le capital des emprunts."]);
    if (netSavings !== null) card("Épargne nette", formatFinancialAmount(netSavings), null, "L’épargne brute après remboursement du capital de la dette, selon la définition de la source.", ["Ce n’est pas l’argent disponible sur le compte bancaire de la commune."]);
    if (debt !== null) card("Encours de dette", formatFinancialAmount(debt), debtYears === null ? null : "Désendettement théorique : " + ratio.format(debtYears) + " ans (encours ÷ épargne brute)", "Le capital restant dû à la date de référence, pas la somme payée dans l’année.", ["Pour l’interpréter, regardez aussi l’épargne brute, les annuités et les investissements financés."].concat(debtYears === null ? [] : ["Le désendettement théorique n’est pas une prévision : la commune doit aussi faire fonctionner ses services et investir."]));
    if (annuity !== null) card("Annuité de la dette", formatFinancialAmount(annuity), null, "L’effort payé dans l’année ; l’encours, lui, mesure la dette restante.", ["En général, ce total regroupe capital et intérêts ; son périmètre précis est décrit par l’OFGL."]);
    if (equipment !== null || investment !== null) card("Investissement", equipment === null ? formatFinancialAmount(investment) : formatFinancialAmount(equipment), equipment === null ? "dépenses d’investissement (dépenses d’équipement non disponibles)" : "de dépenses d’équipement" + (investment === null ? "" : " ; " + formatFinancialAmount(investment) + " de dépenses d’investissement"), "Ce que la commune dépense pour ses équipements et son patrimoine.", ["L’équipement est en général une partie de l’investissement, pas son total.", "Pour juger l’effort, regardez aussi les subventions, l’emprunt, l’état du patrimoine et les besoins."]);
    if (investmentRevenue !== null) card("Recettes d’investissement", formatFinancialAmount(investmentRevenue), null, "Selon le total : subventions, fonds, ventes de biens ou emprunts.", ["Un nouvel emprunt finance l’investissement mais augmente la dette : sa part compte."]);
    if (staff !== null) card("Frais de personnel", formatFinancialAmount(staff), staffRate === null ? null : ratio.format(staffRate) + " % des dépenses de fonctionnement", "Ce poste dépend des compétences exercées, des effectifs et des services rendus.", ["Ce ratio seul ne permet pas de dire qu’une commune dépense trop ou trop peu."]);
    analysis.appendChild(cards);
    const evoTitle = document.createElement("h4");
    evoTitle.className = "readout-subtitle";
    evoTitle.textContent = firstYear === latestYear ? "Évolution" : "Évolution entre " + firstYear + " et " + latestYear;
    analysis.appendChild(evoTitle);
    const changes = document.createElement("ul");
    changes.className = "readout-changes";
    [["Recettes de fonctionnement", firstRevenue, revenue], ["Dépenses de fonctionnement", firstExpense, expense], ["Épargne brute", firstSavings, savings], ["Encours de dette", firstDebt, debt]].forEach(([label, first, last]) => {
      const li = document.createElement("li");
      const pct = firstYear === latestYear ? null : lib.percentChange(last, first);
      li.className = pct === null ? "is-na" : Math.abs(pct) < 0.05 ? "is-flat" : pct > 0 ? "is-up" : "is-down";
      li.textContent = typo(changeText(label, first, last));
      changes.appendChild(li);
    });
    analysis.appendChild(changes);
    const limitsBox = document.createElement("details");
    limitsBox.className = "readout-more municipal-analysis-note";
    const limitsSum = document.createElement("summary");
    limitsSum.textContent = "Limites indispensables";
    const limits = document.createElement("ul");
    ["Montants en euros courants, non corrigés de l’inflation.", "Seules la première et la dernière année sont comparées.", "La comparaison avec les communes de même taille figure dans la section suivante (fiche DGFiP).", "Vérifiez les libellés et le périmètre dans la documentation de l’OFGL. Ces chiffres ne prouvent aucune cause et ne sont pas un jugement politique."].forEach((t) => {
      const li = document.createElement("li");
      li.textContent = typo(t);
      limits.appendChild(li);
    });
    limitsBox.append(limitsSum, limits);
    analysis.appendChild(limitsBox);
    if (historyWrap) historyWrap.hidden = false;
    const cap = document.getElementById("municipal-history-caption");
    if (cap) cap.textContent = commune.nom + " · budget principal · source : calcul OFGL - source DGFiP (lecture automatique)";
    const historyIntro = document.getElementById("municipal-history-intro");
    if (historyIntro) historyIntro.textContent = typo("Exercices reçus : " + yearList.join(", ") + ". Montants en euros courants. « Non disponible » signifie que le poste n’a pas été trouvé ; cela ne veut pas dire zéro. Colonne « Population » : population totale retenue par l’OFGL pour chaque exercice (champ ptot) ; elle sert à la dette par habitant. Elle peut différer de la population légale 2026 indiquée plus bas (DGCL) et de celle de la fiche DGFiP.");
    // Tableau annuel : fiche standard, même structure pour toutes les communes.
    const dataset = lib.buildCommuneDataset(commune, data.rows, data.total, retrievedAt || new Date().toISOString());
    if (history && dataset) {
      const euros0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
      const amount = (v) => (v === null ? "Non disponible" : formatFinancialAmount(v));
      dataset.annual_series.forEach((y) => {
        const tr = document.createElement("tr");
        const cells = [
          String(y.year),
          y.population === null ? "Non disponible" : euros0.format(y.population),
          amount(y.revenue), amount(y.expense), amount(y.gross_savings), amount(y.net_savings),
          amount(y.debt), y.debt_per_capita === null ? "Non calculable" : euros0.format(y.debt_per_capita) + " €",
          amount(y.local_taxes), amount(y.dgf), amount(y.investment_expense), amount(y.working_capital),
          y.savings_rate === null ? "Non calculable" : ratio.format(y.savings_rate) + " %",
          y.debt_years === null ? "Non calculable" : ratio.format(y.debt_years) + " ans"
        ];
        cells.forEach((txt, i) => { const td = document.createElement("td"); td.textContent = txt; if (i > 0) td.className = "numeric-cell"; tr.appendChild(td); });
        if (y.year === latestYear) tr.className = "current-year-row";
        history.appendChild(tr);
      });
    }
    renderHistoryQuality(historyWrap, retrievedAt);
    renderDatasetTools(commune, dataset);
    renderTrend(commune, dataset);
    updateFiche(commune.code, { dataset, rows: data.rows });
    renderEpciBlock(commune, data.rows, signal);
    updateRibbon(commune, latestYear, savings, debt, savingsRate);
  }

  // Taux d’épargne brute = épargne brute ÷ recettes de fonctionnement × 100 (recettes positives seulement).
  function grossSavingsRate(revenue, savings) {
    return revenue !== null && revenue > 0 && savings !== null ? savings / revenue * 100 : null;
  }

  // Accueil : mêmes valeurs que l’analyse détaillée (dernier exercice complet), reprises dans le bandeau.
  function updateRibbonFromData(commune, data) {
    if (!document.getElementById("ribbon-commune-savings")) return;
    const summary = lib.summarizeOfglRecords(data.rows, data.total, commune.code);
    if (!summary.complete || summary.latestYear === null) return;
    const latestYear = summary.latestYear;
    const revenue = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[0], latestYear);
    const savings = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[2], latestYear);
    const debt = municipalValue(data.rows, MUNICIPAL_DEFINITIONS[4], latestYear);
    updateRibbon(commune, latestYear, savings, debt, grossSavingsRate(revenue, savings));
  }

  // Colonnes du tableau annuel sans carte au-dessus : même bloc statut, dates et limites, replié par défaut.
  const HISTORY_ONLY_INDICATORS = [
    ["debt_per_capita", "Dette par habitant"],
    ["local_taxes", "Impôts locaux"],
    ["dgf", "Dotation globale de fonctionnement"],
    ["working_capital", "Fonds de roulement"]
  ];
  function renderHistoryQuality(historyWrap, retrievedAt) {
    if (!historyWrap) return;
    const previous = document.getElementById("municipal-history-quality");
    if (previous) previous.remove();
    const details = document.createElement("details");
    details.id = "municipal-history-quality";
    details.className = "indicator-quality-more";
    const summary = document.createElement("summary");
    summary.textContent = typo("Statut, dates et limites des colonnes sans carte ci-dessus");
    details.appendChild(summary);
    HISTORY_ONLY_INDICATORS.forEach(([id, label]) => {
      const item = document.createElement("section");
      item.className = "indicator-quality-item";
      const h = document.createElement("h4");
      h.textContent = typo(label);
      item.appendChild(h);
      appendIndicatorQuality(item, id, retrievedAt);
      details.appendChild(item);
    });
    historyWrap.appendChild(details);
  }

  // Bandeau : les tuiles communales n’apparaissent qu’une fois une commune chargée ; donnée absente = « Non disponible ».
  function updateRibbon(commune, latestYear, savings, debt, savingsRate) {
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = typo(value); };
    const r = lib.communeRibbon(commune.nom, latestYear, savings, debt, savingsRate);
    set("ribbon-commune-savings", r.savings);
    set("ribbon-commune-debt", r.debt);
    set("ribbon-commune-rate", r.rate);
    set("ribbon-local-savings-context", r.savingsContext);
    set("ribbon-local-debt-context", r.debtContext);
    set("ribbon-local-rate-context", r.rateContext);
    document.querySelectorAll(".headline-commune").forEach((tile) => { tile.hidden = false; });
    const call = document.getElementById("ribbon-call");
    if (call) call.hidden = true;
  }

  // ---------- Ma commune sur plusieurs années (OFGL, fiche standard déjà chargée : aucun appel de plus) ----------
  function renderTrend(commune, dataset) {
    const box = document.getElementById("commune-tendance");
    if (!box) return;
    box.replaceChildren();
    const trend = dataset ? lib.communeTrend(dataset) : null;
    if (!trend) { box.hidden = true; return; }
    const h = document.createElement("h3");
    h.textContent = typo("Sur plusieurs années : " + trend.from + " à " + trend.to);
    const lead = paragraph(trend.headline, "trend-headline");
    const list = document.createElement("ul");
    list.className = "trend-list";
    trend.indicators.forEach((ind) => {
      const li = document.createElement("li");
      li.className = "trend-item";
      li.dataset.serie = ind.key;
      li.appendChild(paragraph(ind.label, "trend-label"));
      // Barres : visuelles seulement (aria-hidden) ; la phrase et le détail replié donnent les mêmes valeurs en texte.
      const bars = document.createElement("div");
      bars.className = "trend-bars";
      bars.setAttribute("aria-hidden", "true");
      const max = Math.max(...ind.points.map((p) => (p.value === null ? 0 : Math.abs(p.value))), 0);
      ind.points.forEach((p) => {
        const col = document.createElement("span");
        col.className = "trend-col" + (p.value === null ? " is-missing" : p.value < 0 ? " is-negative" : "") + (p.year === trend.to ? " is-last" : "");
        const fill = document.createElement("span");
        fill.className = "trend-fill";
        fill.style.height = (p.value === null || !max ? 0 : Math.max(Math.abs(p.value) / max * 100, 2)) + "%";
        const year = document.createElement("span");
        year.className = "trend-year";
        year.textContent = String(p.year);
        col.append(fill, year);
        bars.appendChild(col);
      });
      li.appendChild(bars);
      if (ind.first && ind.last && ind.first.year !== ind.last.year) {
        li.appendChild(paragraph(formatFinancialAmount(ind.first.value) + " en " + ind.first.year + " → " + formatFinancialAmount(ind.last.value) + " en " + ind.last.year, "trend-values"));
      }
      li.appendChild(paragraph(ind.sentence, "trend-sentence"));
      list.appendChild(li);
    });
    const note = paragraph("Euros courants : montants de chaque année, non corrigés de l’inflation. Budget principal. Source : calcul OFGL - source DGFiP (Licence Ouverte v2.0). Exercices publiés par l’OFGL : " + trend.available[0] + " à " + trend.available[trend.available.length - 1] + " ; les " + trend.years.length + " derniers sont retenus ici. La dette est un stock (fin d’année) ; les autres montants sont des flux de l’année. Une évolution décrit ; elle n’explique pas sa cause.", "commune-method-note");
    const details = document.createElement("details");
    details.className = "indicator-quality-more trend-details";
    const summary = document.createElement("summary");
    summary.textContent = "Voir les montants année par année";
    details.appendChild(summary);
    trend.indicators.forEach((ind) => {
      const h4 = document.createElement("h4");
      h4.textContent = typo(ind.label);
      const dl = document.createElement("dl");
      dl.className = "trend-table";
      ind.points.forEach((p) => {
        const dt = document.createElement("dt");
        dt.textContent = String(p.year);
        const dd = document.createElement("dd");
        dd.textContent = formatFinancialAmount(p.value);
        dl.append(dt, dd);
      });
      details.append(h4, dl);
    });
    box.append(h, lead, list, note, details);
    box.hidden = false;
  }

  // ---------- Intercommunalité : un appel OFGL (groupements à fiscalité propre), budget principal ----------
  async function loadEpci(rows, signal) {
    const who = lib.epciOfCommune(rows);
    if (!who) return null;
    const payload = await fetchJson(lib.OFGL_GFP.endpoint + "?" + lib.buildEpciParams(who.siren).toString(), "ofgl", signal);
    if (!payload || !Array.isArray(payload.results)) throw new ServiceError("ofgl", "format");
    const epci = lib.readEpci(payload.results, who.siren);
    if (epci && !epci.name) { epci.name = who.name; epci.label = lib.epciLabel(who.name); }
    return epci;
  }

  async function renderEpciBlock(commune, rows, signal) {
    const box = document.getElementById("commune-epci");
    if (!box) return;
    box.replaceChildren();
    if (!lib.epciOfCommune(rows)) { box.hidden = true; return; }
    const h = document.createElement("h3");
    h.textContent = "Votre intercommunalité";
    box.append(h, paragraph("Chargement des comptes de l’intercommunalité (OFGL)…", "commune-loading"));
    box.hidden = false;
    let epci = null;
    let error = null;
    try { epci = await loadEpci(rows, signal); } catch (e) { error = e; }
    if (signal && signal.aborted) return;
    const socle = await loadSocleCommune(commune).catch(() => null);
    box.replaceChildren(h);
    const who = lib.epciOfCommune(rows);
    const since2026 = socle && socle.parent_epci && socle.parent_epci.official_name && who && socle.parent_epci.entity_id !== who.siren
      ? paragraph("Au 1er janvier 2026, " + commune.nom + " fait partie de « " + socle.parent_epci.official_name + " » (DGCL). Les derniers comptes publiés par l’OFGL sont ceux de l’intercommunalité de l’époque, ci-dessus.", "commune-method-note") : null;
    if (!epci || !epci.depenses) {
      box.appendChild(paragraph(error ? unavailableText(error, "Le service de l’OFGL", "Aucun montant de l’intercommunalité n’est affiché.") : "L’OFGL ne publie pas de comptes exploitables pour l’intercommunalité de " + commune.nom + (who && who.name ? " (" + who.name + ")" : "") + ". Aucune valeur n’est supposée.", "commune-method-note"));
      if (since2026) box.appendChild(since2026);
      return;
    }
    const d = epci.depenses;
    box.appendChild(paragraph((epci.name || "Intercommunalité") + " · comptes " + epci.year + " · budget principal" + (epci.population ? " · population retenue par l’OFGL : " + new Intl.NumberFormat("fr-FR").format(epci.population) + " habitants" : ""), "epci-name"));
    box.appendChild(paragraph("La commune lui a transféré des compétences (selon les cas : déchets, transports, développement économique, eau…). Une partie de vos impôts locaux lui est versée (colonne « Intercommunalité » de l’avis de taxe foncière).", "epci-intro"));
    if (d.complete) {
      const top = d.postes.slice().sort((a, b) => b.share - a.share);
      box.appendChild(paragraph("Principales dépenses en " + epci.year + " : " + top.slice(0, 3).map((p) => p.label.toLowerCase() + " (" + Math.round(p.share) + " %)").join(", ") + ".", "trend-headline"));
      const list = document.createElement("ul");
      list.className = "tax-use";
      list.setAttribute("aria-label", "Dépenses " + epci.year + " de l’intercommunalité, en euros et en part du total");
      top.forEach((p) => {
        const li = document.createElement("li");
        li.className = "tax-use-item";
        const a = document.createElement("span"); a.className = "tax-use-label"; a.textContent = typo(p.label);
        const b = document.createElement("strong"); b.className = "tax-use-amount"; b.textContent = formatFinancialAmount(p.amount);
        const c = document.createElement("span"); c.className = "tax-use-share"; c.textContent = typo(Math.round(p.share) + " %");
        li.append(a, b, c);
        list.appendChild(li);
      });
      box.appendChild(list);
    } else {
      box.appendChild(paragraph("Dépenses non détaillées : un poste manque ou leur somme s’écarte du total publié (" + (d.missing.join(", ") || "écart de plus de 1 %") + "). Aucune part n’est calculée.", "commune-method-note"));
    }
    box.appendChild(paragraph(epci.debt === null ? "Dette : non disponible." : "Dette de l’intercommunalité : " + formatFinancialAmount(epci.debt) + " fin " + epci.year + (epci.debtPerCapita === null ? "" : ", soit " + formatFinancialAmount(Math.round(epci.debtPerCapita)) + " par habitant (calcul de l’OFGL)") + ". Elle s’ajoute à celle de la commune, sans se confondre avec elle.", "epci-debt"));
    if (since2026) box.appendChild(since2026);
    const more = document.createElement("details");
    more.className = "indicator-quality-more";
    const sum = document.createElement("summary");
    sum.textContent = "Périmètre et limites";
    more.append(sum,
      paragraph("Budget principal de l’intercommunalité (budgets annexes non inclus). Dépenses réelles de fonctionnement et d’investissement, remboursement du capital de la dette compris ; écritures internes exclues. Euros courants."),
      paragraph("Les sommes reversées aux communes (attributions de compensation) ne sont pas comptées comme des dépenses : l’OFGL les déduit des recettes (« fiscalité reversée »)."),
      paragraph("Commune et intercommunalité ont des comptes séparés : ne les additionnez pas sans tenir compte des sommes qu’elles s’échangent."));
    const src = document.createElement("p");
    src.className = "commune-method-note";
    src.append(typo("Source : calcul OFGL - source DGFiP (Licence Ouverte v2.0), "), externalLink("comptes des groupements à fiscalité propre", lib.OFGL_GFP.datasetPage), typo(" ; intercommunalité de la commune au sens de l’OFGL (code SIREN " + epci.siren + ")."));
    more.appendChild(src);
    box.appendChild(more);
  }

  // ---------- « <Commune> en 5 chiffres » : texte à copier et image PNG dessinée dans le navigateur ----------
  let ficheState = { code: null };
  function resetFiche(commune) {
    ficheState = { code: commune.code, commune };
    const box = document.getElementById("commune-fiche");
    if (box) { box.replaceChildren(); box.hidden = true; }
  }
  function updateFiche(code, patch) {
    if (!code || ficheState.code !== code) return;
    Object.assign(ficheState, patch);
    renderFiche();
  }

  function renderFiche() {
    const box = document.getElementById("commune-fiche");
    if (!box || !ficheState.commune || !ficheState.dataset) return;
    const fiche = lib.ficheCommune(ficheState);
    const text = typo(lib.ficheTexte(fiche));
    box.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = fiche.title;
    const list = document.createElement("ul");
    list.className = "fiche-chiffres";
    fiche.items.forEach((it) => {
      const li = document.createElement("li");
      li.className = "fiche-item" + (it.value === null ? " is-missing" : "");
      li.dataset.chiffre = it.id;
      const value = paragraph(it.display, "fiche-value");
      // Unité « habitants » en petit : le grand chiffre tient dans la carte, même étroite.
      if (it.value !== null && it.unit === "habitants") {
        const unit = document.createElement("span");
        unit.className = "fiche-unit";
        unit.textContent = " habitants";
        value.replaceChildren(typo(it.display.replace(/\s*habitants$/, "")), unit);
      }
      li.append(paragraph(it.label, "fiche-label"), value,
        paragraph(it.value === null ? "Donnée non reçue : aucune valeur n’est supposée." : it.year + " · " + it.source, "fiche-meta"));
      list.appendChild(li);
    });
    const scope = paragraph(fiche.scope + " Chaque chiffre est daté et sourcé ; il situe la commune, il ne la juge pas.", "commune-method-note");
    const actions = document.createElement("div");
    actions.className = "fiche-actions";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "button button-primary fiche-copy";
    copy.textContent = "Copier le texte";
    const image = document.createElement("button");
    image.type = "button";
    image.className = "button button-secondary fiche-image";
    image.textContent = "Télécharger l’image";
    actions.append(copy, image);
    const status = paragraph("", "fiche-status");
    status.setAttribute("role", "status");
    const details = document.createElement("details");
    details.className = "indicator-quality-more fiche-texte";
    const sum = document.createElement("summary");
    sum.textContent = "Voir le texte à partager";
    const area = document.createElement("textarea");
    area.readOnly = true;
    area.rows = 9;
    area.value = text;
    area.setAttribute("aria-label", "Texte à partager : " + fiche.title);
    details.append(sum, area);
    copy.addEventListener("click", async () => {
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error("presse-papiers indisponible");
        await navigator.clipboard.writeText(text);
        status.textContent = "Texte copié : collez-le dans votre message. Il contient le lien vers la fiche.";
      } catch (error) {
        details.open = true;
        area.focus();
        area.select();
        status.textContent = "Copie automatique impossible : le texte est sélectionné ci-dessous, copiez-le avec votre appareil.";
      }
    });
    image.addEventListener("click", async () => {
      status.textContent = "Préparation de l’image…";
      try {
        const blob = await drawFicheImage(fiche);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = lib.normalizeText(fiche.nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + fiche.code.toLowerCase() + "-en-5-chiffres.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        status.textContent = "Image téléchargée (PNG, 1080 × 1080 pixels), avec les sources et l’adresse du site.";
      } catch (error) {
        status.textContent = "L’image n’a pas pu être créée sur cet appareil. Le texte reste disponible avec « Copier le texte ».";
      }
    });
    box.append(h, list, scope, actions, status, details);
    box.hidden = false;
  }

  // Image carrée 1080 × 1080 aux couleurs et polices du site (Source Serif 4, Source Sans 3), sans service tiers.
  async function drawFicheImage(fiche) {
    const size = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas indisponible");
    if (document.fonts && document.fonts.load) {
      await Promise.all(["700 64px 'Source Serif 4'", "600 30px 'Source Sans 3'", "400 24px 'Source Sans 3'"].map((f) => document.fonts.load(f).catch(() => null)));
    }
    const C = { paper: "#ffffff", ink: "#14213d", muted: "#535d72", line: "#e4dfd3", indigo: "#16306a", lilac: "#f3eee3", onIndigo: "#ffffff" };
    const display = (w, px) => w + " " + px + "px 'Source Serif 4', Georgia, serif";
    const body = (w, px) => w + " " + px + "px 'Source Sans 3', Arial, sans-serif";
    // Taille de police réduite jusqu'à tenir dans la largeur donnée.
    const fit = (txt, weight, px, max, family) => { let s = px; ctx.font = family(weight, s); while (ctx.measureText(txt).width > max && s > 14) { s -= 2; ctx.font = family(weight, s); } return s; };
    const M = 60;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = C.indigo;
    ctx.fillRect(0, 0, size, 220);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.onIndigo;
    ctx.font = body(600, 30);
    ctx.fillText("Information citoyenne · finances publiques, sources à l’appui", M, 78);
    fit(fiche.title, 800, 72, size - 2 * M, display);
    ctx.fillText(fiche.title, M, 170);
    const rowH = 128;
    const top = 250;
    fiche.items.forEach((it, i) => {
      const y = top + i * rowH;
      if (i) { ctx.fillStyle = C.line; ctx.fillRect(M, y - 14, size - 2 * M, 2); }
      const value = it.value === null ? "Non disponible" : it.display.replace(/[  ]/g, " ");
      ctx.fillStyle = it.value === null ? C.muted : C.indigo;
      const vs = fit(value, 800, it.value === null ? 40 : 60, 420, display);
      const vw = ctx.measureText(value).width;
      ctx.fillText(value, size - M - vw, y + 66);
      ctx.font = display(800, vs);
      ctx.fillStyle = C.ink;
      fit(it.label, 600, 32, size - 2 * M - vw - 30, body);
      ctx.fillText(it.label, M, y + 46);
      ctx.fillStyle = C.muted;
      const meta = it.value === null ? "Donnée non reçue" : it.year + " · " + it.source;
      fit(meta, 400, 24, size - 2 * M - vw - 30, body);
      ctx.fillText(meta, M, y + 84);
    });
    ctx.fillStyle = C.lilac;
    ctx.fillRect(0, 900, size, 180);
    ctx.fillStyle = C.ink;
    const scope = fiche.scope + " Une donnée absente n’est jamais remplacée par zéro.";
    const sources = "Sources : OFGL (calcul OFGL - source DGFiP), DGFiP, DGCL.";
    const small = Math.min(fit(scope, 400, 24, size - 2 * M, body), fit(sources, 400, 24, size - 2 * M, body));
    ctx.font = body(400, small);
    ctx.fillText(scope, M, 948);
    ctx.fillText(sources, M, 984);
    ctx.fillStyle = C.indigo;
    const url = fiche.url.replace(/^https:\/\//, "");
    fit(url, 800, 32, size - 2 * M, display);
    ctx.fillText(url, M, 1040);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG impossible"))), "image/png"));
  }

  let ficheUrl = null;
  // Identité issue du socle commun (INSEE, DGCL) et fiche standard téléchargeable.
  async function renderDatasetTools(commune, dataset) {
    const box = document.getElementById("commune-dataset");
    if (!box) return;
    box.replaceChildren();
    const entity = await loadSocleCommune(commune).catch(() => null);
    if (entity) {
      const epci = entity.parent_epci ? entity.parent_epci.official_name + " (" + entity.parent_epci.entity_id + ")" : "aucune (la commune n’appartient à aucune intercommunalité)";
      const pop = entity.population && Number.isFinite(entity.population.municipale)
        ? new Intl.NumberFormat("fr-FR").format(entity.population.municipale) + " habitants (population municipale en vigueur au 1er janvier 2026, publiée par la DGCL)"
        : "non disponible";
      box.appendChild(paragraph("Identité de la commune : " + entity.official_name + " · " + entity.department_name + " · " + entity.region_name + " · intercommunalité : " + epci + " · population : " + pop + ". Source : Insee (Code officiel géographique 2026) ; DGCL (composition des intercommunalités au 1er janvier 2026).", "commune-meta"));
    }
    if (entity) updateFiche(commune.code, { socle: entity });
    if (!dataset) return;
    if (entity) dataset.entity = { ...dataset.entity, department_name: entity.department_name, region_code: entity.region_code, region_name: entity.region_name, parent_epci: entity.parent_epci, population_legale: entity.population };
    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.className = "button button-secondary";
    // Une seule adresse de fichier à la fois : la précédente est libérée.
    if (ficheUrl) URL.revokeObjectURL(ficheUrl);
    ficheUrl = URL.createObjectURL(blob);
    link.href = ficheUrl;
    link.download = "fiche-" + dataset.entity.insee_code + "-finances.json";
    link.textContent = "Télécharger la fiche de " + (commune.nom || dataset.entity.insee_code) + " (JSON)";
    box.appendChild(link);
    box.appendChild(paragraph("Même structure pour toutes les communes : indicateurs du dernier exercice, ratios calculés, série annuelle et provenance des données (OFGL).", "commune-meta"));
    const pdf = document.createElement("button");
    pdf.type = "button";
    pdf.className = "button button-primary report-pdf";
    pdf.textContent = "Télécharger le rapport complet (PDF)";
    pdf.addEventListener("click", () => printReport(commune));
    box.appendChild(pdf);
    box.appendChild(paragraph("Le rapport reprend toute l’analyse de la page, avec les liens vers les sources et vers ce site. Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».", "commune-meta"));
  }

  // Rapport PDF (demande de Lucas du 10/12/2026) : impression de la page par le navigateur (« Enregistrer au format
  // PDF »), sans bibliothèque ni service tiers. Un en-tête et une liste de liens propres à l'impression sont ajoutés ;
  // les blocs repliés sont ouverts le temps de l'impression, puis refermés.
  function reportLinks(commune) {
    const base = new URL(".", (document.querySelector("link[rel='canonical']") || { href: window.location.href }).href).toString();
    return [
      ["Cette fiche en ligne (à jour)", base + "commune.html?commune=" + encodeURIComponent(commune.code)],
      ["Méthode d’analyse", base + "en-savoir-plus.html#methode"],
      ["Limites actuelles", base + "en-savoir-plus.html#limites"],
      ["Glossaire", base + "en-savoir-plus.html#glossaire"],
      ["Sa taxe foncière : qui reçoit quoi", base + "taxe-fonciere.html?commune=" + encodeURIComponent(commune.code)],
      ["Signaler une erreur", base + "a-propos.html#contact"],
      ["Source : OFGL, comptes de la commune (budget principal)", lib.ofglDatasetLink(commune.code)],
      ["Source : DGFiP, comptes individuels des communes 2025", "https://data.economie.gouv.fr/explore/dataset/comptes-individuels-des-communes-fichier-global-2025/"],
      ["Source : Insee, Code officiel géographique 2026", "https://www.insee.fr/fr/information/8740222"],
      ["Source : DGCL, composition des intercommunalités 2026", "https://www.collectivites-locales.gouv.fr/etudes-et-statistiques/acces-aux-statistiques-par-thematique/perimetre-des-intercommunalites/liste-et-composition-des-epci-fiscalite-propre"]
    ];
  }

  function printReport(commune) {
    const main = document.getElementById("contenu");
    if (!main) return;
    document.querySelectorAll(".print-only").forEach((e) => e.remove());
    const head = document.createElement("div");
    head.className = "print-only report-head";
    const h = document.createElement("p");
    h.className = "report-head-title";
    h.textContent = "Information citoyenne · Rapport sur les finances de " + commune.nom;
    const links = reportLinks(commune);
    head.append(h, paragraph("Rapport produit le " + new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + " à partir des données officielles lues ce jour-là. Version en ligne : " + links[0][1]));
    const foot = document.createElement("section");
    foot.className = "print-only report-links";
    const ft = document.createElement("h2");
    ft.textContent = "Sources et liens";
    const ul = document.createElement("ul");
    links.forEach(([label, url]) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = url;
      a.textContent = label;
      li.appendChild(a);
      ul.appendChild(li);
    });
    foot.append(ft, ul, paragraph("Les chiffres décrivent la situation ; ils ne disent pas, à eux seuls, si la commune est bien ou mal gérée."));
    main.prepend(head);
    main.appendChild(foot);
    const closed = [...main.querySelectorAll("details:not([open])")];
    closed.forEach((d) => (d.open = true));
    const restore = () => {
      closed.forEach((d) => (d.open = false));
      head.remove();
      foot.remove();
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  }

  // Comparaison avec la strate et impôts locaux : fiche officielle DGFiP de la commune (aucun calcul).
  const frNumber = (digits) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  function cellText(value, digits, suffix) {
    if (value === undefined) return "Sans objet";
    return value === null ? "Non disponible" : frNumber(digits).format(value) + (suffix || "");
  }

  function strataTable(caption, headers, rows) {
    const wrap = document.createElement("div");
    wrap.className = "strata-table-wrap stack-on-mobile";
    const table = document.createElement("table");
    // Rôles explicites : la sémantique de tableau reste annoncée quand le tableau s’empile sur mobile.
    table.setAttribute("role", "table");
    const cap = document.createElement("caption");
    cap.textContent = typo(caption);
    table.appendChild(cap);
    const thead = document.createElement("thead");
    thead.setAttribute("role", "rowgroup");
    const htr = document.createElement("tr");
    htr.setAttribute("role", "row");
    headers.forEach((h, i) => { const th = document.createElement("th"); th.scope = "col"; th.setAttribute("role", "columnheader"); th.textContent = typo(h); if (i > 0) th.className = "numeric-cell"; htr.appendChild(th); });
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    tbody.setAttribute("role", "rowgroup");
    rows.forEach((cells) => {
      const tr = document.createElement("tr");
      tr.setAttribute("role", "row");
      cells.forEach((txt, i) => {
        const cell = document.createElement(i === 0 ? "th" : "td");
        cell.setAttribute("role", i === 0 ? "rowheader" : "cell");
        // data-label : intitulé de colonne repris devant chaque valeur quand le tableau s’empile (mobile).
        if (i === 0) cell.scope = "row"; else { cell.className = "numeric-cell"; cell.dataset.label = typo(headers[i]); }
        cell.textContent = typo(txt);
        tr.appendChild(cell);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function renderStrata(container, commune, d) {
    const year = d.year || "exercice inconnu";
    const nodes = [
      paragraph(commune.nom + " · exercice " + year + " · budget principal · population retenue par la DGFiP pour cette fiche (population légale, champ pop1) : " + cellText(d.population, 0, " habitants") + ". Les montants par habitant de ces tableaux utilisent cette population. Strate de comparaison de la DGFiP : " + (d.strate || "non disponible") + ".", "strata-context"),
      strataTable("Montants par habitant : " + commune.nom + " et moyenne des communes de la même strate (DGFiP, " + year + ")",
        ["Poste", "Montant de la commune (milliers d’euros)", "Commune (€ par habitant)", "Moyenne de la strate (€ par habitant)"],
        d.perCapita.map((r) => [r.label, cellText(r.thousands, 2), cellText(r.commune, 2), cellText(r.strate, 2)])),
      strataTable("Où va l’argent de fonctionnement : part de chaque poste dans les charges (DGFiP, " + year + ")",
        ["Poste de dépense", "Commune (% des charges)", "Moyenne de la strate (% des charges)"],
        d.structure.charges.map((r) => [r.label, cellText(r.commune, 2, " %"), cellText(r.strate, 2, " %")])),
      strataTable("D’où vient l’argent de fonctionnement : part de chaque ressource dans les produits (DGFiP, " + year + ")",
        ["Ressource", "Commune (% des produits)", "Moyenne de la strate (% des produits)"],
        d.structure.produits.map((r) => [r.label, cellText(r.commune, 2, " %"), cellText(r.strate, 2, " %")])),
      strataTable("Impôts perçus par la commune : produit, montant par habitant et taux votés (DGFiP, " + year + ")",
        ["Impôt", "Produit (milliers d’euros)", "Commune (€ par habitant)", "Moyenne de la strate (€ par habitant)", "Taux voté par la commune", "Taux moyen de la strate"],
        d.taxes.map((r) => [r.label, cellText(r.thousands, 2), cellText(r.commune, 2), cellText(r.strate, 2), cellText(r.rate, 2, " %"), cellText(r.strateRate, 2, " %")])),
      paragraph("Ces tableaux reprennent les valeurs publiées par la DGFiP, sans calcul du site. Une valeur absente est indiquée « Non disponible » ; un zéro publié reste un zéro. Les impôts ci-dessus ne concernent que la part de la commune. D’autres collectivités et organismes (intercommunalité, syndicats…) perçoivent aussi ces impôts et votent leurs propres taux.", "commune-method-note")
    ];
    container.replaceChildren(...nodes);
  }

  async function loadStrataComparison(commune, signal) {
    const container = document.getElementById("strata-content");
    const title = document.getElementById("strata-title");
    const badge = document.getElementById("strata-status");
    if (!container) return;
    // La pastille « Données officielles DGFiP » n’apparaît que si la DGFiP a effectivement répondu.
    if (badge) badge.hidden = true;
    if (title) title.textContent = "Comparer " + commune.nom + " avec les communes de même taille";
    if (!lib.dgfipKey(commune.code)) {
      container.replaceChildren(paragraph("Les comptes individuels de la DGFiP ne couvrent pas cette commune (code INSEE " + commune.code + ").", "commune-method-note"));
      return;
    }
    container.replaceChildren(paragraph("Chargement de la fiche DGFiP de " + commune.nom + "…", "commune-loading"));
    try {
      const payload = await fetchJson(lib.DGFIP.endpoint + "?" + lib.buildDgfipParams(commune.code).toString(), "dgfip", signal);
      if (signal && signal.aborted) return;
      if (!payload || !Array.isArray(payload.results)) throw new ServiceError("dgfip", "format");
      if (payload.results.length !== 1) {
        container.replaceChildren(paragraph(payload.results.length === 0
          ? "Aucune fiche DGFiP 2025 n’est publiée pour cette commune. Ce n’est pas un montant nul : la fiche n’existe pas."
          : "La DGFiP renvoie plusieurs fiches pour ce code : aucune n’est affichée pour éviter une confusion.", "commune-method-note"));
        return;
      }
      const fiche = lib.readDgfip(payload.results[0]);
      renderStrata(container, commune, fiche);
      updateFiche(commune.code, { dgfip: fiche });
      const alertDgfip = formatAlert("La DGFiP", lib.checkDgfipFormat(payload.results[0]));
      if (alertDgfip) container.prepend(alertDgfip);
      requestAnimationFrame(restoreAnchor);
      if (badge) {
        badge.textContent = "Données officielles DGFiP" + (fiche && fiche.year ? " · exercice " + fiche.year : "");
        badge.hidden = false;
      }
    } catch (error) {
      if (signal && signal.aborted) return;
      container.replaceChildren(paragraph(unavailableText(error, "Le service de la DGFiP", "Aucun montant n’est affiché."), "commune-method-note"));
    }
  }

  // Taux par bénéficiaire sur l'avis d'imposition (DGFiP, issus du REI) : valeurs publiées, aucun calcul.
  function renderTaux(container, commune, d) {
    const pct = (v) => cellText(v, 3, " %");
    const rows = d.rows.filter((r) => [r.tfb, r.tfnb, r.th].some((v) => v !== undefined && v !== null && v !== 0));
    const nodes = [
      paragraph(commune.nom + " · année " + (d.year || "inconnue") + (d.epci ? " · intercommunalité : " + d.epci : "") + ". Seuls les bénéficiaires dont le taux n’est pas nul sur la commune sont listés.", "strata-context"),
      strataTable("Sur l’avis d’imposition : qui reçoit quoi (taux votés ou applicables, DGFiP, " + (d.year || "") + ")",
        ["Bénéficiaire", "Taxe foncière sur les propriétés bâties", "Taxe foncière sur les propriétés non bâties", "Taxe d’habitation (résidences secondaires, logements vacants)"],
        rows.map((r) => [r.label, pct(r.tfb), pct(r.tfnb), pct(r.th)]).concat([["Taux global publié par la DGFiP", pct(d.global.tfb), pct(d.global.tfnb), pct(d.global.th)]])),
      paragraph("Taxe d’enlèvement des ordures ménagères (affichée à part par la DGFiP ; taux plein, hors zones à taux particulier) : " + (d.teom === null ? "non renseignée (la collecte peut être financée par une redevance)" : pct(d.teom)) + "." + (d.thMajoration !== undefined ? " Majoration de la taxe d’habitation sur les résidences secondaires : " + pct(d.thMajoration) + "." : ""), "strata-context"),
      paragraph("Selon la DGFiP, le taux global additionne les taux de la commune, de l’intercommunalité, des syndicats et des taxes spéciales. Il exclut les chambres de commerce, de métiers et d’agriculture. Quand des communes ou des intercommunalités fusionnent, leurs taux se rapprochent sur plusieurs années. Le taux de votre avis peut alors différer un temps du taux voté.", "commune-method-note")
    ];
    container.replaceChildren(...nodes);
    window.dispatchEvent(new CustomEvent("citoyen:tax-rates-loaded", { detail: { commune, rates: d } }));
  }

  async function loadTaux(commune, signal) {
    const container = document.getElementById("taux-content");
    if (!container) return;
    container.replaceChildren(paragraph("Chargement des taux d’imposition de " + commune.nom + "…", "commune-loading"));
    try {
      const payload = await fetchJson(lib.TAUX.endpoint + "?" + lib.buildTauxParams(commune.code).toString(), "dgfip", signal);
      if (signal && signal.aborted) return;
      if (!payload || !Array.isArray(payload.results)) throw new ServiceError("dgfip", "format");
      if (!payload.results.length) {
        window.dispatchEvent(new CustomEvent("citoyen:tax-rates-loaded", { detail: { commune, rates: null } }));
        container.replaceChildren(paragraph("La DGFiP ne publie pas de taux pour cette commune. Ce n’est pas un taux nul : la donnée n’existe pas.", "commune-method-note"));
        return;
      }
      const rates = lib.readTaux(payload.results[0]);
      rates.history = lib.readTauxHistory(payload.results, commune.code);
      // Page « Ma taxe foncière » : repères de la commune (comparaisons et dépenses), chargés à part.
      if (document.body && document.body.dataset.page === "taxe-fonciere") loadTaxeContexte(commune, rates, payload.results[0], signal);
      renderTaux(container, commune, rates);
      const alertTaux = formatAlert("La DGFiP", lib.checkTauxFormat(payload.results[0]));
      if (alertTaux) container.prepend(alertTaux);
      requestAnimationFrame(restoreAnchor);
    } catch (error) {
      if (signal && signal.aborted) return;
      window.dispatchEvent(new CustomEvent("citoyen:tax-rates-loaded", { detail: { commune, rates: null } }));
      container.replaceChildren(paragraph(unavailableText(error, "Le service de la DGFiP", "Aucun taux n’est affiché."), "commune-method-note"));
    }
  }

  // Repères de la page « Ma taxe foncière » : position du taux de la commune parmi les communes de son
  // département et de sa strate (agrégats DGFiP, deux petites requêtes par comparaison) et dépenses de la
  // commune (OFGL, dernier exercice). Chaque partie est envoyée à taxe-fonciere.js dès qu'elle est prête ;
  // une partie en échec est envoyée vide : la page dit alors que la donnée manque, sans rien supposer.
  function sendTaxContext(commune, part, value, extra) {
    window.dispatchEvent(new CustomEvent("citoyen:tax-context-loaded", { detail: { commune, part, value, ...(extra || {}) } }));
  }

  async function repartition(endpoint, field, where, value, signal) {
    const p = lib.buildRepartitionParams(field, where, value);
    const [stats, tranches] = await Promise.all([
      fetchJson(endpoint + "?" + p.stats.toString(), "dgfip", signal),
      fetchJson(endpoint + "?" + p.tranches.toString(), "dgfip", signal)
    ]);
    return lib.readRepartition(stats, tranches);
  }

  async function loadTaxeContexte(commune, rates, record, signal) {
    const quoted = (v) => '"' + String(v).replace(/"/g, "") + '"';
    const comparaisons = (async () => {
      const out = [];
      const socle = await loadSocleCommune(commune).catch(() => null);
      const dep = record && record.dep ? String(record.dep) : commune.codeDepartement;
      const depName = socle && socle.department_name ? socle.department_name : null;
      const scope = depName ? "du département (" + depName + ")" : "du département " + dep;
      const communeRate = rates.rows[0] ? rates.rows[0].tfb : null;
      const where = "dep=" + quoted(dep) + " and exercice=" + quoted(rates.year);
      if (dep && rates.year && typeof communeRate === "number") {
        const rep = await repartition(lib.TAUX.endpoint, "e12vote", where, communeRate, signal).catch(() => null);
        if (rep) out.push({ id: "departement", subject: "Le taux de la commune en " + rates.year, value: communeRate, scope, rep });
      }
      if (dep && rates.year && rates.global && typeof rates.global.tfb === "number") {
        const rep = await repartition(lib.TAUX.endpoint, "taux_global_tfb", where, rates.global.tfb, signal).catch(() => null);
        if (rep) out.push({ id: "global", subject: "Le taux global " + rates.year, value: rates.global.tfb, scope, rep });
      }
      if (lib.dgfipKey(commune.code)) {
        const fiche = await fetchJson(lib.DGFIP.endpoint + "?" + lib.buildDgfipParams(commune.code).toString(), "dgfip", signal).catch(() => null);
        const f = fiche && Array.isArray(fiche.results) && fiche.results.length === 1 ? fiche.results[0] : null;
        if (f && typeof f.tfb === "number" && f.nomsst1 && f.nomsst2) {
          const rep = await repartition(lib.DGFIP.endpoint, "tfb", "nomsst1=" + quoted(f.nomsst1) + " and nomsst2=" + quoted(f.nomsst2), f.tfb, signal).catch(() => null);
          if (rep) out.push({ id: "strate", subject: "Le taux de la commune en " + (f.an || "2025"), value: f.tfb, scope: "de même taille en France (" + String(f.nomsst1).replace(/^communes /, "").replace(/ hab$/, " habitants") + ", même type d’intercommunalité)", rep });
        }
      }
      return out;
    })();
    const rows = fetchJson(lib.OFGL.endpoint + "?" + lib.buildDepensesParams(commune.code).toString(), "ofgl", signal)
      .then((payload) => (payload && Array.isArray(payload.results) ? payload.results : null))
      .catch(() => null);
    const depenses = rows.then((list) => (list ? lib.readDepenses(list) : null));
    depenses.then((value) => { if (!(signal && signal.aborted)) sendTaxContext(commune, "depenses", value); });
    // Intercommunalité de la commune (code lu dans ces mêmes lignes) : un appel au jeu des groupements à fiscalité propre.
    rows.then(async (list) => {
      const epci = list ? await loadEpci(list, signal).catch(() => null) : null;
      const socle = await loadSocleCommune(commune).catch(() => null);
      // Intercommunalité au 1er janvier 2026 (DGCL) signalée seulement si elle diffère de celle des comptes (code SIREN).
      const epci2026 = socle && socle.parent_epci && epci && socle.parent_epci.entity_id !== epci.siren ? socle.parent_epci.official_name : null;
      if (!(signal && signal.aborted)) sendTaxContext(commune, "epci", epci, { epci2026 });
    });
    comparaisons.then((value) => { if (!(signal && signal.aborted)) sendTaxContext(commune, "comparaisons", value); })
      .catch(() => { if (!(signal && signal.aborted)) sendTaxContext(commune, "comparaisons", []); });
  }

  async function loadCommuneCard(card, commune, signal) {
    resetFiche(commune);
    const epciBox = document.getElementById("commune-epci");
    if (epciBox) { epciBox.replaceChildren(); epciBox.hidden = true; }
    // Fiche DGFiP chargée en parallèle : sa disponibilité ne dépend pas de celle de l'OFGL.
    loadStrataComparison(commune, signal);
    loadTaux(commune, signal);
    // Page « Ma taxe foncière » : seul le choix de la commune compte ici ; ses comptes restent sur « Ma commune »,
    // pour que l’outil de l’avis ne soit pas repoussé loin sous la carte des comptes.
    if (document.body && document.body.dataset.page === "taxe-fonciere") {
      card.appendChild(paragraph("Commune choisie : ses taux de taxe foncière se chargent ci-dessous.", "commune-meta"));
      const accounts = document.createElement("a");
      accounts.className = "button button-secondary";
      accounts.href = pageHref("commune.html", "analyse-communale", commune.code);
      accounts.textContent = "Voir les comptes de " + commune.nom;
      card.appendChild(accounts);
      return;
    }
    const loading = paragraph("Comptes de l’OFGL pour " + commune.nom + " : chargement…", "commune-loading");
    card.appendChild(loading);
    const selectedStatus = document.getElementById("municipal-status");
    const selectedTitle = document.getElementById("municipal-title");
    const selectedIntro = document.getElementById("municipal-intro");
    const selectedAnalysis = document.getElementById("commune-analysis");
    if (selectedTitle) selectedTitle.textContent = "Les finances de " + commune.nom;
    if (selectedStatus) selectedStatus.textContent = "Chargement des données…";
    // Le texte d’attente est retiré dès qu’une commune est choisie.
    if (selectedIntro) selectedIntro.textContent = typo("Commune : " + commune.nom + ". Les comptes de l’OFGL sont en cours de chargement.");
    if (selectedAnalysis) { selectedAnalysis.replaceChildren(); selectedAnalysis.hidden = true; }
    try {
      const data = await fetchCommuneFinances(commune, signal);
      if (signal.aborted) return;
      loading.remove();
      renderCommuneFinances(card, commune, data);
      renderSelectedTerritory(commune, data, signal);
      requestAnimationFrame(restoreAnchor);
      const link = document.createElement("a");
      link.className = "button button-secondary";
      // L’analyse détaillée est sur la page « Ma commune » (ancre locale si elle est dans la page).
      link.href = document.getElementById("analyse-communale") ? "#analyse-communale" : pageHref("commune.html", "analyse-communale", commune.code);
      link.textContent = "Lire l’analyse détaillée de " + commune.nom;
      card.appendChild(link);
    } catch (error) {
      if (signal.aborted) return;
      loading.remove();
      renderFinanceError(card, error);
      if (selectedStatus) selectedStatus.textContent = "Données indisponibles";
      if (selectedIntro) selectedIntro.textContent = typo("Commune : " + commune.nom + ". Les comptes de l’OFGL n’ont pas pu être chargés.");
      const metrics = document.getElementById("commune-metrics");
      if (metrics) metrics.replaceChildren(paragraph(unavailableText(error, "Le service de l’OFGL", "Aucun montant n’est affiché."), "commune-method-note"));
      const calculations = document.getElementById("commune-calculs");
      if (calculations) calculations.replaceChildren();
      const historyWrap = document.getElementById("municipal-history-wrap");
      if (historyWrap) historyWrap.hidden = true;
    }
    card.appendChild(sourceLink(commune));
  }

  function showSearchMessage(result, title, text, withOfglLink) {
    result.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = typo(title);
    result.append(heading, paragraph(text));
    if (withOfglLink) addResultLink(result, "Ouvrir la base des comptes communaux — OFGL", lib.OFGL.datasetPage);
    result.hidden = false;
  }

  async function searchCommunes(kind, signal) {
    const base = { fields: "nom,code,codeDepartement,codesPostaux", limit: "10" };
    const query = (extra) => fetchJson("https://geo.api.gouv.fr/communes?" + new URLSearchParams({ ...base, ...extra }).toString(), "geo", signal, GEO_TIMEOUT_MS);
    // Cinq chiffres saisis = code postal seulement (le code INSEE n'est cherché que pour rouvrir une adresse).
    if (kind.type === "postal") return lib.mergeCommunes([{ communes: await query({ codePostal: kind.value }), matchedBy: "codePostal" }]);
    if (kind.type === "insee") return lib.mergeCommunes([{ communes: await query({ code: kind.value }), matchedBy: "code" }]);
    return lib.mergeCommunes([{ communes: await query({ nom: kind.value, boost: "population" }), matchedBy: "nom" }]);
  }

  // geo.api.gouv.fr d'abord ; s'il ne répond pas, le socle commun publié avec le site prend le relais.
  async function searchCommunesWithFallback(kind, signal) {
    try {
      return { communes: await searchCommunes(kind, signal), fallback: false };
    } catch (error) {
      if (signal.aborted) throw error;
      try {
        return { communes: await searchSocle(kind, 10), fallback: true };
      } catch (fallbackError) {
        throw error;
      }
    }
  }

  // Menu replié (bouton « Menu », aria-expanded, Échap, retour du focus, fermeture au clic extérieur).
  function initMobileNavigation() {
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.getElementById("navigation-principale");
    if (!toggle || !nav) return;
    const collapsed = () => window.matchMedia(NAV_COLLAPSED_QUERY).matches;
    const icon = toggle.querySelector(".nav-toggle-icon");
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
      if (icon) icon.textContent = open ? "−" : "+";
    };
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      setOpen(open);
      if (open) {
        const first = nav.querySelector("a");
        if (first) first.focus();
      }
    });
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a") && collapsed()) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", (event) => {
      if (toggle.getAttribute("aria-expanded") === "true" && !event.target.closest(".site-header")) setOpen(false);
    });
    // Le focus qui quitte le menu ouvert (Tab après le dernier lien) le referme.
    nav.addEventListener("focusout", (event) => {
      if (collapsed() && toggle.getAttribute("aria-expanded") === "true" && event.relatedTarget && !event.relatedTarget.closest(".site-header")) setOpen(false);
    });
    window.addEventListener("resize", () => {
      if (!collapsed()) setOpen(false);
    });
  }

  // Section visible signalée dans le menu (aria-current="location").
  function initCurrentSection() {
    const links = Array.from(document.querySelectorAll("#navigation-principale a[href^='#']"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const visible = new Map();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting ? entry.boundingClientRect.top : null));
      let current = null;
      let best = Infinity;
      visible.forEach((top, id) => { if (top !== null && Math.abs(top) < best) { best = Math.abs(top); current = id; } });
      links.forEach((a) => a.removeAttribute("aria-current"));
      if (current && byId.has(current)) byId.get(current).setAttribute("aria-current", "location");
    }, { rootMargin: "-20% 0px -60% 0px" });
    byId.forEach((_, id) => { const section = document.getElementById(id); if (section) observer.observe(section); });
  }

  // Bouton « Haut de page », affiché après le premier écran.
  function initBackToTop() {
    const button = document.querySelector(".back-to-top");
    if (!button) return;
    let ticking = false;
    const update = () => {
      button.hidden = window.scrollY < window.innerHeight;
      ticking = false;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    button.addEventListener("click", () => {
      const target = document.getElementById("contenu");
      if (target) setTimeout(() => target.focus({ preventScroll: true }), 0);
    });
    update();
  }

  // Tableaux larges : zone défilante focalisable au clavier et indice visible quand le tableau dépasse.
  function initScrollHints() {
    const selector = ".table-wrap, .composition-table-wrap, .strata-table-wrap, .history-scroll";
    const prepare = (wrap) => {
      if (wrap.dataset.scrollReady) return;
      wrap.dataset.scrollReady = "1";
      const caption = wrap.querySelector("caption");
      wrap.setAttribute("role", "region");
      wrap.setAttribute("tabindex", "0");
      wrap.setAttribute("aria-label", caption ? caption.textContent.trim() : "Tableau");
      const hint = document.createElement("p");
      hint.className = "scroll-hint";
      hint.textContent = "Tableau large : faites-le défiler horizontalement →";
      hint.setAttribute("aria-hidden", "true");
      wrap.parentNode.insertBefore(hint, wrap);
      const check = () => hint.classList.toggle("is-visible", wrap.scrollWidth > wrap.clientWidth + 2);
      if ("ResizeObserver" in window) new ResizeObserver(check).observe(wrap);
      check();
    };
    const scan = () => document.querySelectorAll(selector).forEach(prepare);
    scan();
    if ("MutationObserver" in window) {
      const main = document.getElementById("contenu");
      if (main) new MutationObserver(scan).observe(main, { childList: true, subtree: true });
    }
  }

  // Commune reflétée dans l’adresse : ?commune=<code INSEE>. Recharger ou partager l’adresse relance la recherche.
  function communeFromUrl() {
    const code = (new URLSearchParams(window.location.search).get("commune") || "").trim().toUpperCase();
    return lib.isInseeCode(code) ? code : null;
  }
  function writeCommuneToUrl(code, replace) {
    if (!window.history || !window.history.pushState) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("commune") === code) return;
    url.searchParams.set("commune", code);
    window.history[replace ? "replaceState" : "pushState"]({ commune: code }, "", url.toString());
  }

  // Commune choisie conservée d’une page à l’autre : paramètre ?commune= (prioritaire), rappel dans
  // stockage du navigateur (voir storedCommune) et liens entre les pages complétés. Rien n’est envoyé à un tiers.
  const PAGE_HREF = /^(?:\.\/|index\.html|commune\.html|taxe-fonciere\.html|dette\.html|verifier\.html|en-savoir-plus\.html|a-propos\.html)(?:#.*)?$/;
  function pageHref(file, hash, code) {
    const commune = code || currentCommune;
    return file + (commune ? "?commune=" + encodeURIComponent(commune) : "") + (hash ? "#" + hash : "");
  }
  // Rappel de la commune : onglet en cours (sessionStorage), puis ce navigateur (localStorage, effaçable par le
  // bouton « Oublier ma commune » du bandeau). Rien n’est envoyé à un tiers.
  function storedCommune() {
    for (const store of ["sessionStorage", "localStorage"]) {
      try {
        const code = (window[store].getItem(COMMUNE_KEY) || "").trim().toUpperCase();
        if (lib.isInseeCode(code)) return code;
      } catch (error) { /* stockage refusé */ }
    }
    return null;
  }
  function storedCommuneInfo() {
    try {
      const info = JSON.parse(window.localStorage.getItem(COMMUNE_INFO_KEY) || "null");
      return info && lib.isInseeCode(info.code) && typeof info.nom === "string" ? info : null;
    } catch (error) {
      return null;
    }
  }
  function rememberCommuneInfo(commune) {
    const info = { code: commune.code, nom: commune.nom, codeDepartement: commune.codeDepartement || null };
    try { window.localStorage.setItem(COMMUNE_INFO_KEY, JSON.stringify(info)); } catch (error) { /* stockage refusé */ }
    return info;
  }
  function forgetCommune() {
    for (const store of ["sessionStorage", "localStorage"]) {
      try { window[store].removeItem(COMMUNE_KEY); window[store].removeItem(COMMUNE_INFO_KEY); } catch (error) { /* stockage refusé */ }
    }
  }
  function rememberCommune(code) {
    if (!lib.isInseeCode(code)) return;
    currentCommune = code;
    for (const store of ["sessionStorage", "localStorage"]) {
      try { window[store].setItem(COMMUNE_KEY, code); } catch (error) { /* stockage refusé : l’adresse suffit */ }
    }
    document.querySelectorAll("a[href]").forEach((a) => {
      const original = a.dataset.pageHref || a.getAttribute("href");
      if (!PAGE_HREF.test(original)) return;
      a.dataset.pageHref = original;
      const [file, hash] = original.split("#");
      a.setAttribute("href", pageHref(file, hash, code));
    });
  }

  async function initMunicipalitySearch() {
    const form = document.getElementById("commune-form");
    const input = document.getElementById("commune-query");
    const result = document.getElementById("commune-result");
    if (!form || !input || !result) return;
    const button = form.querySelector("button[type=submit]");
    let current = null;
    const setBusy = (busy) => {
      // Le bouton reste actif : une nouvelle recherche annule la précédente.
      if (button) button.textContent = busy ? "Recherche…" : "Rechercher";
    };
    const setResultBusy = (busy) => result.setAttribute("aria-busy", busy ? "true" : "false");
    // Saisie vide ou invalide : message du site (zone aria-live #commune-result) plutôt que la bulle native.
    const setInvalid = (invalid) => {
      if (invalid) {
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", "commune-result commune-hint");
        input.focus();
      } else {
        input.removeAttribute("aria-invalid");
        input.setAttribute("aria-describedby", "commune-hint");
      }
    };

    // kind : résultat de lib.classifyCommuneQuery ; fromUrl : recherche relancée depuis l’adresse.
    const search = async (kind, fromUrl) => {
      if (current) {
        current.abort();
        current = null;
        setBusy(false);
        setResultBusy(false);
      }
      setInvalid(kind.type === "empty" || kind.type === "partial-code" || kind.type === "invalid-code");
      if (kind.type === "empty") {
        showSearchMessage(result, "Saisissez une commune", "Indiquez le nom de la commune ou son code postal (5 chiffres, par exemple 57290).", false);
        return;
      }
      if (kind.type === "partial-code" || kind.type === "invalid-code") {
        showSearchMessage(result, "Code postal incomplet ou invalide", "Un code postal comporte exactement 5 chiffres (par exemple 57290). Vous avez saisi « " + kind.value + " ». Vous pouvez aussi taper le nom de la commune.", false);
        return;
      }
      const controller = new AbortController();
      current = controller;
      setBusy(true);
      setResultBusy(true);
      result.replaceChildren(paragraph("Recherche de la commune…", "commune-loading"));
      result.hidden = false;
      try {
        const { communes, fallback } = await searchCommunesWithFallback(kind, controller.signal);
        if (controller.signal.aborted) return;
        // Commune identifiée : le bouton retrouve son libellé, les comptes se chargent bloc par bloc.
        setBusy(false);
        result.replaceChildren();
        if (!communes.length) {
          showSearchMessage(result, "Aucune commune trouvée", "Vérifiez l’orthographe du nom ou le code postal. Vous pouvez aussi chercher directement dans la base financière officielle.", true);
          return;
        }
        const heading = document.createElement("h3");
        heading.textContent = communes.length === 1 ? "Commune trouvée" : communes.length + " communes correspondent : choisissez la bonne";
        result.append(heading, paragraph(fallback
          ? "Le service geo.api.gouv.fr ne répond pas : la liste vient du référentiel des communes publié avec ce site (Code officiel géographique de l’INSEE au 1er janvier 2026)."
          : "Commune identifiée par le service public geo.api.gouv.fr. Les comptes de l’OFGL ont leur propre périmètre, exercice et disponibilité.", "commune-meta"));
        const loads = [];
        const open = (card, commune) => {
          if (fromUrl && !input.value) input.value = commune.nom;
          writeCommuneToUrl(commune.code, fromUrl);
          rememberCommune(commune.code);
          window.dispatchEvent(new CustomEvent("citoyen:commune-selected", { detail: { commune } }));
          return loadCommuneCard(card, commune, controller.signal);
        };
        communes.forEach((commune) => {
          const card = document.createElement("article");
          card.className = "commune-result-card";
          communeHeader(card, commune);
          result.appendChild(card);
          if (communes.length === 1) {
            loads.push(open(card, commune));
          } else {
            const choose = document.createElement("button");
            choose.type = "button";
            choose.className = "button button-secondary";
            choose.textContent = "Afficher les comptes de " + commune.nom + " (" + (commune.codesPostaux && commune.codesPostaux.length ? commune.codesPostaux[0] + ", " : "") + "dép. " + (commune.codeDepartement || "?") + ")";
            choose.addEventListener("click", () => {
              choose.remove();
              open(card, commune);
            }, { once: true });
            card.appendChild(choose);
          }
        });
        await Promise.all(loads);
      } catch (error) {
        if (controller.signal.aborted) return;
        showSearchMessage(result, "Recherche momentanément indisponible", serviceErrorText(error, "Le référentiel géographique geo.api.gouv.fr") + " Vous pouvez quand même chercher les comptes dans la base officielle de l’OFGL.", true);
      } finally {
        if (current === controller) {
          setBusy(false);
          setResultBusy(false);
        }
      }
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      search(lib.classifyCommuneQuery(input.value), false);
    });

    // Adresse d’abord, puis commune choisie sur une autre page du site (même onglet).
    // Le champ reçoit ensuite le nom de la commune trouvée (jamais le code INSEE, qui n'est pas cherchable).
    const fromUrl = (code) => {
      if (!code) return;
      input.value = "";
      search({ type: "insee", value: code }, true);
    };
    window.addEventListener("popstate", () => fromUrl(communeFromUrl()));
    fromUrl(communeFromUrl() || storedCommune());
  }

  function initGlossary() {
    const input = document.getElementById("glossary-search");
    const list = document.getElementById("glossary-list");
    const count = document.getElementById("glossary-count");
    if (!input || !list || !count) return;
    const entries = Array.from(list.querySelectorAll(".glossary-entry"));
    // Sur mobile (une colonne), seules les 12 premières définitions sont dépliées dans la page ;
    // la recherche porte toujours sur toutes. Sur grand écran, le bouton est masqué par la feuille de style.
    let more = null;
    if (entries.length > 12) {
      more = document.createElement("button");
      more.type = "button";
      more.className = "button button-secondary glossary-more";
      more.textContent = "Afficher les " + entries.length + " définitions";
      more.setAttribute("aria-controls", "glossary-list");
      more.setAttribute("aria-expanded", "false");
      list.classList.add("is-collapsed");
      list.after(more);
      more.addEventListener("click", () => {
        list.classList.remove("is-collapsed");
        more.setAttribute("aria-expanded", "true");
        more.hidden = true;
        const next = entries[12] && entries[12].querySelector("summary");
        if (next) next.focus();
      });
    }
    const update = () => {
      const query = normalizeSearch(input.value);
      list.classList.toggle("has-query", Boolean(query));
      let visible = 0;
      entries.forEach((entry) => {
        const matches = !query || normalizeSearch(entry.textContent).includes(query);
        entry.hidden = !matches;
        if (matches) visible += 1;
      });
      if (!visible) {
        count.textContent = typo("Aucune définition pour « " + input.value.trim() + " ». Essayez un mot plus court.");
        return;
      }
      count.textContent = typo(visible + " définition" + (visible > 1 ? "s" : "") + (query ? " pour « " + input.value.trim() + " »." : " dans le glossaire."));
    };
    input.addEventListener("input", update);
    update();
    // Une ancre vers un terme (#encours-de-dette) ouvre sa définition.
    const openTarget = () => {
      let target = null;
      try { target = location.hash ? document.querySelector(location.hash) : null; } catch (error) { target = null; }
      if (target && target.classList.contains("glossary-entry")) {
        list.classList.remove("is-collapsed");
        if (more) more.hidden = true;
        target.hidden = false;
        target.open = true;
      }
    };
    window.addEventListener("hashchange", openTarget);
    openTarget();
  }

  async function initDebtComposition() {
    const table = document.getElementById("composition-table-body");
    if (!table) return;
    try {
      const response = await fetch("data/indicators/dette-publique-composition-2026-T2.json");
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      const total = data.headline.gross_debt;
      const netValue = document.getElementById("net-debt-value");
      const netContext = document.getElementById("net-debt-context");
      if (netValue) netValue.textContent = typo(money.format(data.headline.net_debt) + " Md€");
      if (netContext) netContext.textContent = typo(money.format(data.headline.net_debt_gdp_percent) + " % du PIB · variation sur le trimestre : " + signed(data.headline.net_debt_change_qoq, money) + " Md€");
      table.replaceChildren();
      const addRow = (cells, className) => {
        const tr = document.createElement("tr");
        if (className) tr.className = className;
        cells.forEach((text, index) => {
          const td = document.createElement("td");
          td.textContent = typo(text);
          if (index > 0) td.className = "numeric-cell";
          tr.appendChild(td);
        });
        table.appendChild(tr);
      };
      data.subsectors.forEach((item) => {
        addRow([item.label, money.format(item.debt) + " Md€", signed(item.change_qoq, money) + " Md€", ratio.format(item.debt / total * 100) + " %"]);
      });
      addRow(["Total des administrations publiques", money.format(total) + " Md€", signed(data.headline.gross_debt_change_qoq, money) + " Md€", "100,0 %"], "composition-total-row");
    } catch (error) {
      table.replaceChildren();
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = "Données de composition momentanément indisponibles. Consultez la publication de l’INSEE liée sous le tableau.";
      row.appendChild(cell);
      table.appendChild(row);
    }
  }


  // Les tableaux chargés après coup déplacent les sections : on revient sur l’ancre demandée,
  // sauf si le lecteur a déjà fait défiler la page lui-même.
  let userScrolled = false;
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((type) => window.addEventListener(type, () => { userScrolled = true; }, { once: true, passive: true }));
  function restoreAnchor() {
    if (!location.hash || userScrolled) return;
    let target = null;
    try { target = document.querySelector(location.hash); } catch (error) { return; }
    if (target) target.scrollIntoView({ block: "start", behavior: "instant" });
  }

  // Partage (pied de page) : adresse de référence de la page, avec la commune choisie (?commune=<code INSEE>), sans
  // ancre. Copie dans le presse-papiers, partage du système (mobile) ou courriel : aucun service tiers, aucun pistage.
  function shareUrl() {
    const canonical = document.querySelector("link[rel='canonical']");
    const url = new URL(canonical ? canonical.href : window.location.href);
    url.search = "";
    url.hash = "";
    if (currentCommune) url.searchParams.set("commune", currentCommune);
    return url.toString();
  }
  // Liste de partage : réseaux (liens de partage public), Instagram (partage du téléphone, sinon lien copié),
  // copie du lien. getUrl et getTitle sont relus à chaque clic : la commune choisie est toujours à jour.
  function fillShareList(list, getUrl, getTitle, say) {
    list.querySelectorAll(".share-net").forEach((li) => li.remove());
    const make = (link) => {
      const li = document.createElement("li");
      li.className = "share-net";
      const a = document.createElement("a");
      a.className = "share-button share-" + link.id;
      a.href = link.href;
      a.textContent = link.label;
      if (link.id !== "email") {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        const hidden = document.createElement("span");
        hidden.className = "visually-hidden";
        hidden.textContent = " (nouvel onglet)";
        a.appendChild(hidden);
      }
      const refresh = () => {
        const fresh = lib.shareLinks(getUrl(), getTitle()).find((l) => l.id === link.id);
        if (fresh) a.href = fresh.href;
      };
      ["focus", "mouseenter", "click"].forEach((type) => a.addEventListener(type, refresh));
      // Commune choisie après coup : les liens prennent tout de suite la nouvelle adresse.
      window.addEventListener("citoyen:commune-selected", () => setTimeout(refresh, 0));
      li.appendChild(a);
      return li;
    };
    lib.shareLinks(getUrl(), getTitle()).filter((l) => l.id !== "email").forEach((l) => list.appendChild(make(l)));
    const insta = document.createElement("li");
    insta.className = "share-net";
    const ib = document.createElement("button");
    ib.type = "button";
    ib.className = "share-button share-instagram";
    ib.textContent = "Instagram";
    ib.addEventListener("click", async () => {
      const url = getUrl();
      if (typeof navigator.share === "function") {
        navigator.share({ title: getTitle(), url }).catch(() => null);
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        say("Instagram n’accepte pas les liens de partage depuis un ordinateur : le lien est copié, collez-le dans votre story, votre bio ou un message (" + url + ").");
      } catch (error) {
        say("Instagram n’accepte pas les liens de partage depuis un ordinateur. Adresse à coller : " + url);
      }
    });
    insta.appendChild(ib);
    list.appendChild(insta);
  }

  function initShare() {
    const box = document.querySelector(".footer-share");
    if (!box) return;
    const status = box.querySelector(".share-status");
    const say = (text) => { if (status) status.textContent = text; };
    const email = box.querySelector(".share-email");
    const refreshEmail = () => {
      if (email) email.href = "mailto:?subject=" + encodeURIComponent(document.title) + "&body=" + encodeURIComponent(shareUrl());
    };
    refreshEmail();
    if (email) ["focus", "mouseenter", "click"].forEach((type) => email.addEventListener(type, refreshEmail));
    const copy = box.querySelector(".share-copy");
    if (copy && navigator.clipboard && window.isSecureContext) {
      copy.closest("li").hidden = false;
      copy.addEventListener("click", async () => {
        const url = shareUrl();
        try {
          await navigator.clipboard.writeText(url);
          say("Lien copié : " + url);
        } catch (error) {
          say("Copie impossible. Adresse à copier : " + url);
        }
      });
    }
    const native = box.querySelector(".share-native");
    if (native && typeof navigator.share === "function") {
      native.closest("li").hidden = false;
      native.addEventListener("click", () => {
        navigator.share({ title: document.title, url: shareUrl() }).catch(() => null);
      });
    }
    const list = box.querySelector(".share-links");
    if (list) fillShareList(list, shareUrl, () => document.title, say);
    initSectionShare();
  }

  // Partage d'une section (« par carte ») : bouton « Partager » replié sous le titre de chaque section de contenu,
  // avec l'adresse de la page (commune comprise) et l'ancre de la section.
  function initSectionShare() {
    document.querySelectorAll("main section[id] > .section-heading, main section[id] > h2").forEach((heading) => {
      const section = heading.closest("section");
      const titleEl = heading.matches("h2") ? heading : heading.querySelector("h2");
      if (!section || !titleEl || section.querySelector(":scope > .share-card")) return;
      const details = document.createElement("details");
      details.className = "share-card";
      const summary = document.createElement("summary");
      summary.textContent = "Partager cette partie";
      const list = document.createElement("ul");
      list.className = "share-links";
      const status = document.createElement("p");
      status.className = "share-status";
      status.setAttribute("role", "status");
      const url = () => shareUrl() + "#" + section.id;
      const title = () => titleEl.textContent.trim() + " · Information citoyenne";
      const say = (t) => { status.textContent = t; };
      details.append(summary, list, status);
      details.addEventListener("toggle", () => {
        if (details.open && !list.children.length) {
          fillShareList(list, url, title, say);
          if (navigator.clipboard && window.isSecureContext) {
            const li = document.createElement("li");
            const b = document.createElement("button");
            b.type = "button";
            b.className = "share-button";
            b.textContent = "Copier le lien";
            b.addEventListener("click", async () => {
              try { await navigator.clipboard.writeText(url()); say("Lien copié : " + url()); } catch (e) { say("Adresse à copier : " + url()); }
            });
            li.appendChild(b);
            list.prepend(li);
          }
        }
      });
      heading.after(details);
    });
  }


  // ---------- Votre commune : bandeau de toutes les pages, blason, carte d’identité de l’accueil ----------
  // Crédits des images et rattachement département → région (data/credits-images.json, lu une fois).
  let creditsPromise = null;
  function loadCredits() {
    if (!creditsPromise) creditsPromise = fetchJson("data/credits-images.json", "socle").catch(() => { creditsPromise = null; return null; });
    return creditsPromise;
  }
  const CREDIT_TIMEOUT_MS = 6000;
  // Index des blasons communaux, un fichier par département (lu une fois ; nouvel essai après une erreur).
  const blasonIndexes = new Map();
  function loadBlasonIndex(dep) {
    if (!blasonIndexes.has(dep)) {
      blasonIndexes.set(dep, fetchJson("data/blasons/communes/" + encodeURIComponent(dep) + ".json", "socle").catch(() => { blasonIndexes.delete(dep); return null; }));
    }
    return blasonIndexes.get(dep);
  }
  async function blasonRepli(dep, raison, commune, releve) {
    const fallback = lib.blasonFallback(dep, await loadCredits());
    return Object.assign({}, fallback, { raison, communeNom: commune.nom, releve: releve || null });
  }
  // Blason de la commune (index local, image Commons), sinon repli département, région, écusson neutre, avec sa raison :
  // « absent » (aucun blason référencé), « ambigu » (plusieurs), « illisible » (index non lu), « image » (image non chargée).
  const blasonCache = new Map();
  function resolveBlason(commune) {
    const code = commune.code;
    if (!blasonCache.has(code)) {
      blasonCache.set(code, (async () => {
        const dep = commune.codeDepartement || lib.socleDepartment(code);
        const lu = lib.blasonFromIndex(await loadBlasonIndex(dep), code);
        if (lu.statut !== "trouve") return blasonRepli(dep, lu.statut, commune, lu.releve);
        return { kind: "commune", code, nom: commune.nom, dep, image: lu.image, imageSecours: lu.imageSecours, page: lu.page, file: lu.file, auteur: "", licence: "", licenceUrl: "", releve: lu.releve };
      })());
    }
    return blasonCache.get(code);
  }
  // Auteur et licence du blason communal, lus sur Commons seulement là où le crédit est affiché (accueil).
  async function blasonCredit(blason) {
    if (!blason || blason.kind !== "commune") return blason;
    try {
      const credit = lib.readCommonsCredit(await fetchJson(lib.buildCommonsCreditUrl(blason.file), "commons", null, CREDIT_TIMEOUT_MS));
      return credit ? Object.assign({}, blason, credit) : blason;
    } catch (error) {
      return blason;
    }
  }
  // Écusson : image du blason, ou écusson neutre portant le numéro du département. Une image communale qui ne
  // charge pas est remplacée par le blason de repli ; onRepli reçoit ce repli pour que la légende le dise.
  function shieldElement(blason, depCode, size, onRepli) {
    const wrap = document.createElement("span");
    wrap.className = "shield" + (size ? " shield-" + size : "");
    const neutral = () => {
      wrap.classList.add("shield-neutral");
      const n = document.createElement("span");
      n.className = "shield-number";
      n.textContent = depCode || "";
      wrap.replaceChildren(n);
    };
    const show = (b) => {
      if (!b || !b.image) { neutral(); return; }
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.width = 120;
      img.height = 140;
      img.addEventListener("error", () => {
        if (b.kind !== "commune") { neutral(); return; }
        // Vignette directe refusée : nouvel essai par Special:FilePath avant le repli.
        if (b.imageSecours) { show(Object.assign({}, b, { image: b.imageSecours, imageSecours: null })); return; }
        blasonRepli(b.dep, "image", { nom: b.nom }, b.releve).then((r) => { show(r); if (onRepli) onRepli(r); }).catch(neutral);
      }, { once: true });
      img.src = b.image;
      wrap.classList.remove("shield-neutral");
      wrap.replaceChildren(img);
    };
    show(blason);
    return wrap;
  }
  const RAISONS_REPLI = {
    absent: (b) => "aucun blason de " + b.communeNom + " n’est référencé sur Wikidata" + (b.releve ? " (relevé du " + b.releve.split("-").reverse().join("/") + ")" : ""),
    ambigu: (b) => "Wikidata référence plusieurs blasons pour " + b.communeNom + ", le site n’en choisit aucun",
    illisible: (b) => "l’index des blasons n’a pas pu être lu pour " + b.communeNom + " (réessayez plus tard)",
    image: (b) => "l’image du blason de " + b.communeNom + " n’a pas pu être chargée depuis Wikimedia Commons (réessayez plus tard)"
  };
  function blasonCaption(blason) {
    const p = document.createElement("p");
    p.className = "photo-credit blason-credit";
    if (!blason) return p;
    const raison = RAISONS_REPLI[blason.raison] ? RAISONS_REPLI[blason.raison](blason) : "";
    if (!blason.image) {
      p.textContent = typo("Écusson neutre : " + raison + ", et ni son département ni sa région n’ont de blason dans le site.");
      return p;
    }
    const what = blason.kind === "commune" ? "Blason de " + blason.nom
      : "Blason " + (blason.kind === "departement" ? "du département" : "de la région") + " (" + blason.nom + ") : " + raison;
    p.append(typo(what) + " · ");
    p.appendChild(externalLink("Wikimedia Commons", blason.page));
    const parts = [blason.auteur, blason.licence].filter(Boolean);
    if (parts.length) p.append(", " + parts.join(", "));
    else if (blason.kind === "commune") p.append(" (auteur et licence sur la page du fichier)");
    return p;
  }

  // Bandeau sous l’en-tête : commune choisie (blason, nom, changer, oublier) ou invitation à l’indiquer.
  function initCommuneBar() {
    const header = document.querySelector(".site-header");
    if (!header || document.getElementById("commune-bar")) return;
    const bar = document.createElement("div");
    bar.id = "commune-bar";
    bar.className = "commune-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Votre commune");
    header.insertAdjacentElement("afterend", bar);
    const formHere = document.getElementById("commune-form");
    const goToForm = (event) => {
      if (!formHere) return;
      event.preventDefault();
      formHere.scrollIntoView({ behavior: "smooth", block: "center" });
      const input = document.getElementById("commune-query");
      if (input) setTimeout(() => input.focus({ preventScroll: true }), 250);
    };
    const render = (info) => {
      bar.hidden = false;
      bar.replaceChildren();
      const inner = document.createElement("div");
      inner.className = "commune-bar-inner";
      bar.appendChild(inner);
      if (!info) {
        bar.classList.add("commune-bar-empty");
        const text = document.createElement("p");
        text.textContent = typo("Indiquez votre commune : chaque page s’adapte ensuite à ses comptes, ses taux et sa dette.");
        const link = document.createElement("a");
        link.className = "button button-signal";
        link.href = formHere ? "#commune-form" : "index.html#communes";
        link.textContent = "Indiquer ma commune";
        link.addEventListener("click", goToForm);
        inner.append(text, link);
        return;
      }
      bar.classList.remove("commune-bar-empty");
      const dep = info.codeDepartement || lib.socleDepartment(info.code);
      const label = document.createElement("p");
      label.className = "commune-bar-label";
      const shield = shieldElement(null, dep, "sm");
      label.append(shield, typo("Votre commune : "));
      const strong = document.createElement("a");
      strong.href = pageHref("commune.html", "analyse-communale", info.code);
      strong.textContent = info.nom;
      label.appendChild(strong);
      const actions = document.createElement("p");
      actions.className = "commune-bar-actions";
      const change = document.createElement("a");
      change.href = formHere ? "#commune-form" : "index.html#communes";
      change.textContent = "Changer de commune";
      change.addEventListener("click", goToForm);
      const forget = document.createElement("button");
      forget.type = "button";
      forget.className = "link-button";
      forget.textContent = "Oublier ma commune";
      forget.addEventListener("click", () => {
        forgetCommune();
        currentCommune = null;
        const url = new URL(window.location.href);
        url.searchParams.delete("commune");
        window.location.assign(url.toString());
      });
      actions.append(change, forget);
      inner.append(label, actions);
      resolveBlason({ code: info.code, nom: info.nom, codeDepartement: dep }).then((b) => {
        shield.replaceWith(shieldElement(b, dep, "sm"));
      }).catch(() => null);
    };
    // Accueil sans commune : le formulaire du haut de page est l’invitation ; le bandeau ne flotte en bas de l’écran
    // qu’une fois ce formulaire sorti de la vue, tant qu’aucune commune n’est choisie.
    const hero = document.getElementById("communes");
    if (hero && formHere && "IntersectionObserver" in window) {
      bar.classList.add("commune-bar-accueil");
      new IntersectionObserver((entries) => {
        bar.classList.toggle("commune-bar-visible", !entries[0].isIntersecting);
      }, { rootMargin: "-120px 0px 0px 0px" }).observe(formHere);
    }
    let choisie = false;
    window.addEventListener("citoyen:commune-selected", (event) => { choisie = true; render(rememberCommuneInfo(event.detail.commune)); });
    const code = communeFromUrl() || storedCommune();
    const known = storedCommuneInfo();
    if (!code || (known && known.code === code)) {
      render(code ? known : null);
      return;
    }
    // Commune connue par l’adresse mais pas encore son nom (lien partagé) : nom lu dans le socle du site.
    bar.hidden = true;
    loadSocleCommune({ code }).then((entity) => {
      if (choisie) return;
      render(entity ? rememberCommuneInfo({ code, nom: entity.official_name, codeDepartement: entity.department_code }) : null);
    }).catch(() => { if (!choisie) render(null); }).finally(() => { bar.hidden = false; });
  }

  // Accueil : carte d’identité de la commune (blason, département, région, population) et photo de sa région.
  function initAccueil() {
    const card = document.getElementById("commune-identite");
    if (!card) return;
    const heroPhoto = document.getElementById("hero-photo");
    const heroCredit = document.getElementById("hero-photo-credit");
    const setPhoto = (photo) => {
      if (!heroPhoto || !photo) return;
      if (heroPhoto.getAttribute("src") !== photo.image) heroPhoto.setAttribute("src", photo.image);
      heroPhoto.alt = "";
      if (heroCredit) {
        heroCredit.replaceChildren(typo(photo.titre) + " · Photo : ");
        heroCredit.appendChild(externalLink(photo.auteur || "Wikimedia Commons", photo.page));
        heroCredit.append(", " + photo.licence);
      }
    };
    let token = 0;
    window.addEventListener("citoyen:commune-selected", async (event) => {
      const commune = event.detail.commune;
      const mine = ++token;
      const dep = commune.codeDepartement || lib.socleDepartment(commune.code);
      const credits = await loadCredits();
      if (mine !== token) return;
      const t = lib.territoireCommune(dep, credits);
      card.classList.remove("commune-identite-vide");
      const shieldSlot = card.querySelector(".commune-identite-blason");
      const shield = shieldElement(null, dep, "lg");
      shieldSlot.replaceChildren(shield);
      card.querySelector(".commune-identite-nom").textContent = commune.nom;
      const lines = [t.departement ? t.departement + " (" + dep + ")" : "Département " + (dep || "non précisé"), t.region].filter(Boolean);
      card.querySelector(".commune-identite-lieu").textContent = typo(lines.join(" · "));
      const pop = card.querySelector(".commune-identite-pop");
      pop.textContent = "";
      const link = card.querySelector(".commune-identite-lien");
      link.href = pageHref("commune.html", "analyse-communale", commune.code);
      link.textContent = "Voir toute la fiche de " + commune.nom;
      link.hidden = false;
      const credit = card.querySelector(".commune-identite-credit");
      credit.replaceChildren();
      setPhoto(t.photo);
      loadSocleCommune(commune).then((entity) => {
        if (mine !== token || !entity || !entity.population || typeof entity.population.municipale !== "number") return;
        pop.textContent = typo(new Intl.NumberFormat("fr-FR").format(entity.population.municipale) + " habitants (population municipale en vigueur au 1er janvier 2026, INSEE)");
      }).catch(() => null);
      const blason = await resolveBlason(commune);
      if (mine !== token) return;
      // Légende : celle du blason, puis son crédit Commons ; une image non chargée passe au repli, dit dans la légende.
      let repli = false;
      const caption = (b) => { if (mine === token) credit.replaceChildren(blasonCaption(b)); };
      shieldSlot.replaceChildren(shieldElement(blason, dep, "lg", (r) => { repli = true; caption(r); }));
      caption(blason);
      if (blason.kind === "commune") blasonCredit(blason).then((b) => { if (!repli) caption(b); });
    });
  }

  async function init() {
    const knownCommune = communeFromUrl() || storedCommune();
    if (knownCommune) rememberCommune(knownCommune);
    // Pages qui affichent les comptes dès l'ouverture (accueil, « Ma commune ») : téléchargement lancé tout de suite.
    if (knownCommune && document.getElementById("commune-form") && document.body.dataset.page !== "taxe-fonciere") prefetchCommuneFinances(knownCommune);
    initShare();
    initCommuneBar();
    initAccueil();
    initMunicipalitySearch();
    initGlossary();
    initCurrentSection();
    initBackToTop();
    initScrollHints();
    const pending = [initDebtComposition()];
    const form = document.getElementById("claim-form");
    if (form) {
      form.addEventListener("submit", handleClaim);
      // Noms des communes préchargés dès la saisie (reconnaissance de toutes les communes) : noms seuls, sans les
      // codes postaux ni les codes INSEE (environ 185 Ko transférés au lieu de 360 Ko).
      form.addEventListener("focusin", () => { loadSearchFile("noms").catch(() => null); }, { once: true });
    }
    // Série de dette chargée seulement sur les pages qui l’affichent ou s’en servent (accueil, dette, vérification).
    const needsDebt = ["latest-debt", "ribbon-debt", "claim-form"].some((id) => document.getElementById(id));
    if (needsDebt) {
      try {
        const response = await fetch(DATA_URL);
        if (!response.ok) throw new Error("HTTP " + response.status);
        debtData = await response.json();
        renderDebt(debtData);
        const latest = debtData.records && debtData.records[0];
        const ribbonDebt = document.getElementById("ribbon-debt");
        const ribbonDebtContext = document.getElementById("ribbon-debt-context");
        if (latest && ribbonDebt) {
          const unit = document.createElement("abbr");
          unit.title = "milliards d’euros";
          unit.textContent = "Md€";
          ribbonDebt.replaceChildren(typo(money.format(latest.debt_eur_billion)) + "\u00a0", unit);
        }
        if (latest && ribbonDebtContext) ribbonDebtContext.textContent = typo(ratio.format(latest.debt_gdp_percent) + " % du PIB · " + lib.formatQuarter(latest.period).replace(/ /g, "\u00a0"));
      } catch (error) {
        const value = document.getElementById("latest-debt");
        if (value) value.textContent = "Données indisponibles";
        const period = document.getElementById("latest-period");
        if (period) period.textContent = "Ouvrez le fichier source officiel pour consulter la dernière publication.";
        const body = document.getElementById("debt-table-body");
        if (body) body.textContent = "Impossible de charger les données. Consultez directement la source de l’INSEE.";
      }
    }
    await Promise.allSettled(pending);
    requestAnimationFrame(restoreAnchor);
  }

  // Pages courtes, sans données à attendre : l’ancre est aussi rétablie une fois polices et images chargées.
  window.addEventListener("load", () => requestAnimationFrame(restoreAnchor), { once: true });
  document.addEventListener("DOMContentLoaded", initMobileNavigation);
  document.addEventListener("DOMContentLoaded", init);
})();
