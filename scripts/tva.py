#!/usr/bin/env python3
"""Jeu « La TVA » : lecture et rapprochement des documents officiels (demande de Lucas du 10/12/2026).

Deux sources, chacune lue dans son fichier officiel, empreinte SHA-256 consignée :
- INSEE, « Impôts — données annuelles de 1995 à 2025 » (XLSX, comptes nationaux annuels base 2020) : montant de la
  TVA chaque année et des principaux autres impôts en 2025 ;
- Annexe au projet de loi de finances pour 2026, « Évaluation des voies et moyens », tome I « Recettes » (PDF) :
  tableau de passage de la TVA brute à la TVA nette de l'État (exécution 2024, prévisions 2025 et 2026), taux de
  TVA et assiette (encadré méthodologique). Le texte est extrait par `pdftotext -layout` (poppler-utils).

Usage :
  python3 scripts/tva.py econ-fin-pub-impots-categ.xlsx voies-et-moyens-tome1-plf2026.pdf --bofip <dossier> [--ecrire]
(--bofip : pages https://bofip.impots.gouv.fr/bofip/<numéro>-PGP.html enregistrées sous b<numéro>.html.)
Sans --ecrire : compare les fichiers au jeu publié (data/indicators/tva.json), affiche chaque écart et sort avec le
code 1 s'il y en a un. Avec --ecrire : réécrit le jeu à partir des fichiers ; dates et adresses viennent de
METADONNEES ci-dessous (jamais d'adresse devinée). Dépendances : openpyxl, pdftotext.
"""
import argparse, hashlib, json, os, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SORTIE = os.path.join(ROOT, "data", "indicators", "tva.json")

METADONNEES = {
    "insee": {
        "producer": "INSEE",
        "publication_title": "Impôts — données annuelles de 1995 à 2025 (chiffres-clés)",
        "collection": "Comptes nationaux annuels, base 2020",
        "publication_date": "2026-08-28",
        "url": "https://www.insee.fr/fr/statistiques/2381408",
        "file_url": "https://www.insee.fr/fr/statistiques/fichier/2381408/econ-fin-pub-impots-categ.xlsx",
        "retrieved_on": "2026-12-10",
        "license": "Licence Ouverte / Open Licence 2.0 (Etalab), selon les mentions légales de l'INSEE : mention « Source : Insee », date de dernière mise à jour des données, ne pas altérer le sens des informations",
        "license_proof_url": "https://www.insee.fr/fr/information/2008466",
    },
    "voies_et_moyens": {
        "producer": "Ministère de l'Économie et des Finances (direction du Budget, DGFiP) — annexe au projet de loi de finances",
        "publication_title": "Évaluation des voies et moyens, annexe au projet de loi de finances pour 2026, tome I « Recettes »",
        "publication_date": "2025-10-14",
        "url": "https://www.assemblee-nationale.fr/dyn/contenu/visualisation/1087930/file/PLF%202026%20-%20V%26M%20TI%20-%20Evaluations%20des%20recettes.pdf",
        "hebergement": "Document budgétaire déposé au Parlement, publié par l'Assemblée nationale (date : date de création du PDF)",
        "pages_pdf": {"encadre_methodologique": 31, "tableau_tva": 33},
        "retrieved_on": "2026-12-10",
        "license": "Reproduction autorisée par l'Assemblée nationale, qui publie le document (mentions légales, rubrique « Utilisation de documents ou de ressources multimédia », consultée le 2026-12-10) : « Les documents « publics » ou « officiels » ne sont couverts par aucun droit d'auteur […]. Ils peuvent donc être reproduits librement. C'est le cas pour les débats et les documents parlementaires. » Obligations : usage non commercial et non publicitaire ; diffusion gratuite ; respect de l’intégrité des documents reproduits ; mention du nom de l’auteur (le Gouvernement, auteur du projet de loi de finances et de ses annexes) et de la source ; lien vers le document original en ligne sur le site de l’Assemblée nationale. Le site ne reprend que des montants et de courtes citations, sans les modifier, avec ce lien.",
        "license_checked_on": "2026-12-10",
        "license_proof_url": "https://www.assemblee-nationale.fr/dyn/info-site",
    },
    "publication_approval": {
        "basis": "Demande de Lucas du 10/12/2026 (« Ajoute toute une section tva ») et décision du 09/12/2026 : les données des sources officielles sont considérées comme fiables ; publication après rapprochement machine de chaque valeur avec le fichier officiel.",
        "approved_on": "2026-12-10",
        "approved_by": "Lucas, propriétaire du projet (décisions citées)",
    },
}

# BOFiP-Impôts (bulletin officiel des finances publiques) : taux par type de dépense (demande de Lucas du 10/12/2026 :
# « choisir entre carburant etc. par type »). Pages téléchargées dans un dossier passé par --bofip (b<numéro>.html).
BOFIP = {
    "licence": {
        "texte": "Mentions légales du BOFiP, § XIV : « La reproduction dans toute publication (ouvrage, article, site internet, etc.) des commentaires contenus dans bofip.impots.gouv.fr est autorisée, conformément aux dispositions du code des relations entre le public et l'administration (CRPA) […] à condition d'en indiquer la source, sous la forme développée « Bulletin Officiel des Finances Publiques-Impôts » ou sous la forme est abrégée : « BOFiP-Impôts » et la date de publication. »",
        "url": "https://bofip.impots.gouv.fr/footer/mentions-legales",
        "checked_on": "2026-12-10",
    },
    "documents": {
        "1376": {"identifiant": "BOI-TVA-LIQ-20", "titre": "TVA - Liquidation - Taux - Le taux normal", "publication": "2014-09-19"},
        "1438": {"identifiant": "BOI-TVA-LIQ-20-10", "titre": "TVA - Liquidation - Taux - Produits imposables au taux normal", "publication": "2021-12-22"},
        "2033": {"identifiant": "BOI-TVA-LIQ-30-10-10", "titre": "TVA - Liquidation - Taux réduits - Produits destinés à l’alimentation humaine", "publication": "2025-11-19"},
        "12615": {"identifiant": "BOI-TVA-CHAMP-40-40", "titre": "TVA - Champ d'application et territorialité - Régime suspensif - Opérations relatives aux produits pétroliers sous un régime suspensif", "publication": "2021-02-24"},
        "14705": {"identifiant": "BOI-RES-TVA-000209", "titre": "RES - Taxe sur la valeur ajoutée - Liquidation - Modalités d’entrée en vigueur de la suppression du taux réduit de TVA sur les abonnements de gaz et d’électricité", "publication": "2026-08-26"},
    },
}
VM = "voies_et_moyens"
# Types de dépense du calculateur : taux, source (document BOFiP ou annexe « Voies et moyens ») et citation exacte.
TYPES = [
    ("courses", "Courses alimentaires (hors alcool)", 5.5, "2033", "relèvent du taux réduit de 5,5 % de la taxe sur la valeur ajoutée (TVA)"),
    ("livres", "Livres", 5.5, VM, "le taux réduit à 5,5 % concerne essentiellement les produits alimentaires, mais, aussi, les livres"),
    ("cinema", "Places de cinéma", 5.5, VM, "les livres, la rénovation thermique et les places de cinéma"),
    ("renovation-energetique", "Travaux de rénovation énergétique", 5.5, VM, "la rénovation thermique et les places de cinéma"),
    ("restaurant", "Restaurant et vente à emporter (hors alcool)", 10, VM, "la restauration sur place et à emporter (hors alcool)"),
    ("transports", "Transports (billets)", 10, VM, "(hors alcool), les transports, la rénovation immobilière"),
    ("travaux", "Travaux de rénovation du logement", 10, VM, "les transports, la rénovation immobilière"),
    ("medicaments-non-rembourses", "Médicaments non remboursables", 10, VM, "les médicaments non remboursables"),
    ("medicaments-rembourses", "Médicaments remboursables", 2.1, VM, "principalement les médicaments remboursables et la presse"),
    ("presse", "Presse (journaux, magazines)", 2.1, VM, "principalement les médicaments remboursables et la presse"),
    ("carburant", "Carburant (essence, gazole)", 20, "12615", "est appliqué le taux normal de TVA"),
    ("energie", "Électricité et gaz (abonnement et consommation)", 20, "14705", "par le taux normal de 20 % s’applique aux abonnements"),
    ("alcool", "Boissons alcoolisées", 20, "2033", "les boissons alcooliques relèvent du taux normal de 20 % de la TVA"),
    ("vetements", "Vêtements et chaussures", 20, "1438", "habillement (vêtements, tissus, lingerie, passementerie, mercerie, etc.)"),
    ("maison", "Meubles et électroménager", 20, "1438", "articles ménagers et électroménagers"),
    ("vehicule", "Véhicule, vélo, pneus", 20, "1438", "véhicules, cycles, pneumatiques"),
    ("fournitures", "Papeterie et fournitures scolaires", 20, "1438", "papeteries et fournitures scolaires"),
    ("lunettes", "Lunettes", 20, "1438", "lunettes"),
    ("autres", "Autres achats et services", 20, "1376", "Le taux normal est applicable à toutes les opérations pour lesquelles aucun autre taux n'est prévu. Il est fixé à 20 % pour la France métropolitaine et la Corse"),
]
PRECISIONS = {
    "energie": "Abonnement : taux normal de 20 % pour les périodes qui commencent à partir du 1er août 2025 (5,5 % auparavant) ; consommation : taux normal, aucun autre taux n'étant prévu (BOI-TVA-LIQ-20).",
}
# Lignes du classeur INSEE reprises (libellé officiel exact, sans espaces de tête) → identifiant et libellé simple.
IMPOTS = [
    ("Taxe sur la valeur ajoutée (TVA)", "tva", "TVA"),
    ("contribution sociale généralisée (CSG)1", "csg", "CSG (contribution sociale généralisée)"),
    ("impôt sur le revenu des personnes physiques (IRPP), avant crédits d'impôt", "impot-revenu", "Impôt sur le revenu (avant crédits d'impôt)"),
    ("impôt sur les sociétés (IS), avant crédits d'impôt", "impot-societes", "Impôt sur les sociétés (avant crédits d'impôt)"),
    ("taxe foncière", "taxe-fonciere", "Taxe foncière"),
    ("accises sur les produits énergétiques (TICPE)", "ticpe", "Taxe sur les carburants et l'énergie (TICPE)"),
]

# Lignes du tableau « TVA » de l'annexe (libellé exact) → identifiant, libellé simple.
LIGNES_VM = [
    ("TVA brute totale (en comptabilité budgétaire)", "brute", "TVA encaissée (brute)"),
    ("Remboursements et dégrèvements", "remboursements", "Remboursements aux entreprises"),
    ("TVA nette totale (en comptabilité budgétaire)", "nette", "TVA nette"),
    ("Transferts à la sécurité sociale", "securite-sociale", "Sécurité sociale"),
    ("Transferts aux collectivités territoriales", "collectivites", "Collectivités locales (régions, départements, communes et intercommunalités)"),
    ("Compensation audiovisuel public", "audiovisuel", "Audiovisuel public"),
    ("TVA nette État (en comptabilité budgétaire)", "etat", "État"),
]
DESTINATIONS = ["etat", "securite-sociale", "collectivites", "audiovisuel"]

# Citations de l'encadré méthodologique (page 31 du PDF), contrôlées mot pour mot dans le texte extrait.
TAUX = [
    {"taux": 20, "nom": "taux normal", "citation": "le taux normal à 20 % s’applique par défaut",
     "exemples": "Par défaut : tout achat qui ne relève pas d'un autre taux."},
    {"taux": 10, "nom": "taux intermédiaire", "citation": "le taux intermédiaire à 10 % s’applique notamment à la restauration sur place et à emporter (hors alcool), les transports, la rénovation immobilière, les médicaments non remboursables",
     "exemples": "Restaurant et vente à emporter (hors alcool), transports, travaux de rénovation, médicaments non remboursables."},
    {"taux": 5.5, "nom": "taux réduit", "citation": "le taux réduit à 5,5 % concerne essentiellement les produits alimentaires, mais, aussi, les livres, la rénovation thermique et les places de cinéma",
     "exemples": "Produits alimentaires, livres, rénovation thermique, places de cinéma."},
    {"taux": 2.1, "nom": "taux super-réduit", "citation": "le taux super-réduit à 2,1 % porte sur un nombre limité de produits, principalement les médicaments remboursables et la presse",
     "exemples": "Médicaments remboursables, presse."},
]
CITATIONS = {
    "assiette": "En moyenne récente, la TVA repose pour environ trois cinquièmes sur les dépenses de consommation des ménages et, pour le reste, sur l’investissement (notamment celui des ménages et des administrations publiques) et les consommations intermédiaires non déductibles (pour un cinquième chacun environ).",
    "nette": "Les recettes budgétaires nettes de TVA sont le résultat de la différence entre recettes budgétaires brutes et remboursements et dégrèvements de TVA",
    "versement": "Chaque mois, l’entreprise calcule la TVA collectée sur les ventes du mois échu précédent.",
    "exoneres": "Toutes les ventes et les prestations de services réalisées en France sont soumises à la TVA, à part celles qui sont exonérées (certains services financiers par exemple).",
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for bloc in iter(lambda: f.read(1 << 20), b""):
            h.update(bloc)
    return h.hexdigest()


def r1(x):
    return float(f"{x:.1f}")


def lire_insee(path):
    import openpyxl
    ws = openpyxl.load_workbook(path, data_only=True).active
    lignes = [list(r) for r in ws.iter_rows(values_only=True)]
    entete = next(r for r in lignes if r[0] == "Impôts" and isinstance(r[1], int))
    annees = []
    for c in entete[1:]:
        if c is None:
            break
        m = re.fullmatch(r"(\d{4})(?: \((sd|p)\))?", str(c).strip())
        if not m:
            raise SystemExit(f"En-tête d'année inattendu : {c!r}")
        annees.append((int(m.group(1)), {"sd": "semi-définitif", "p": "provisoire"}.get(m.group(2), "définitif")))
    par_libelle = {str(r[0]).replace("\xa0", " ").strip(): r for r in lignes if r[0]}
    valeurs = {}
    for libelle, ident, _ in IMPOTS:
        r = par_libelle.get(libelle)
        if r is None:
            raise SystemExit(f"Ligne absente du classeur INSEE : {libelle}")
        valeurs[ident] = [r[1 + i] for i in range(len(annees))]
    note = next((str(r[0]) for r in lignes if r[0] and str(r[0]).startswith("Lecture")), "")
    return annees, valeurs, note.replace("\xa0", " ")


def lire_vm(path):
    texte = subprocess.run(["pdftotext", "-layout", path, "-"], check=True, capture_output=True, text=True).stdout
    pages = texte.split("\f")
    p31 = re.sub(r"\s+", " ", pages[METADONNEES["voies_et_moyens"]["pages_pdf"]["encadre_methodologique"] - 1])
    p33 = pages[METADONNEES["voies_et_moyens"]["pages_pdf"]["tableau_tva"] - 1]
    # Les coupures de mots en fin de ligne du PDF (« dé- penses ») sont recollées avant la recherche des citations.
    p31_colle = re.sub(r"(\w)- (\w)", r"\1\2", p31)
    absentes = [k for k, c in list(CITATIONS.items()) + [(t["nom"], t["citation"]) for t in TAUX] if c not in p31_colle]
    if absentes:
        raise SystemExit("Citations introuvables page 31 : " + ", ".join(absentes))
    m = re.search(r"Exécution\s+Prévision\s+Prévision\s+En Md€\s+(\d{4})\s+(\d{4})\s+(\d{4})", p33)
    if not m:
        raise SystemExit("En-tête du tableau TVA introuvable page 33")
    annees = [int(a) for a in m.groups()]
    lignes = {}
    for libelle, ident, _ in LIGNES_VM:
        lm = re.search(re.escape(libelle) + r"\s+(-?[\d ]+,\d)\s+(-?[\d ]+,\d)\s+(-?[\d ]+,\d)", p33)
        if not lm:
            raise SystemExit(f"Ligne introuvable page 33 : {libelle}")
        lignes[ident] = [float(v.replace(" ", "").replace(",", ".")) for v in lm.groups()]
    return annees, lignes


def texte_page(path):
    import html as h
    s = open(path, encoding="utf-8", errors="ignore").read()
    s = re.sub(r"(?s)<(script|style|nav|header|footer).*?</\1>", "", s)
    return h.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s)))


def norm(t):
    return re.sub(r"\s+", " ", t.replace("’", "'")).strip()


def lire_bofip(dossier):
    docs = []
    textes = {}
    for num, meta in BOFIP["documents"].items():
        chemin = os.path.join(dossier, f"b{num}.html")
        t = texte_page(chemin)
        if meta["identifiant"] not in t or meta["publication"][8:10] + "/" + meta["publication"][5:7] + "/" + meta["publication"][:4] not in t:
            raise SystemExit(f"BOFiP {num} : identifiant ou date de publication introuvable")
        textes[num] = norm(t)
        docs.append(dict(meta, numero=num, url=f"https://bofip.impots.gouv.fr/bofip/{num}-PGP.html", retrieved_on="2026-12-10", page_sha256=sha256(chemin)))
    return docs, textes


def construire(fx, fp, dossier_bofip):
    annees, valeurs, note = lire_insee(fx)
    annees_vm, vm = lire_vm(fp)
    docs_bofip, textes_bofip = lire_bofip(dossier_bofip)
    texte_vm = re.sub(r"(\w)- (\w)", r"\1\2", norm(" ".join(subprocess.run(["pdftotext", "-layout", fp, "-"], check=True, capture_output=True, text=True).stdout.split("\f")[30:31])))
    types = []
    for ident, libelle, taux, src, citation in TYPES:
        texte = texte_vm if src == VM else textes_bofip[src]
        if norm(citation) not in texte:
            raise SystemExit(f"Citation introuvable pour « {libelle} » ({src}) : {citation}")
        ref = "Annexe « Voies et moyens », PLF 2026, encadré méthodologique (p. 31 du PDF)" if src == VM else f"BOFiP-Impôts, {BOFIP['documents'][src]['identifiant']} (publié le {BOFIP['documents'][src]['publication']})"
        types.append({"id": ident, "libelle": libelle, "taux": taux, "source": src, "reference": ref, "citation": citation})
        if ident in PRECISIONS:
            types[-1]["precision"] = PRECISIONS[ident]
    serie = [
        {"annee": a, "statut": s, "valeur_du_fichier": valeurs["tva"][i], "value_md_eur": r1(valeurs["tva"][i])}
        for i, (a, s) in enumerate(annees)
    ]
    derniere = serie[-1]
    autres = [
        {"id": ident, "libelle_officiel": lib, "libelle_simple": simple, "valeur_du_fichier": valeurs[ident][-1],
         "value_md_eur": r1(valeurs[ident][-1])}
        for lib, ident, simple in IMPOTS
    ]
    # Tableau de l'annexe : valeurs signées telles qu'imprimées (transferts et remboursements négatifs).
    tableau = [
        {"id": ident, "libelle_officiel": lib, "libelle_simple": simple,
         "valeurs": [{"annee": a, "nature": "exécution" if j == 0 else "prévision", "value_md_eur": vm[ident][j]}
                     for j, a in enumerate(annees_vm)]}
        for lib, ident, simple in LIGNES_VM
    ]
    exec_ = {ident: vm[ident][0] for _, ident, _ in LIGNES_VM}
    nette = exec_["nette"]
    destinations = []
    for ident in DESTINATIONS:
        md = abs(exec_[ident])
        destinations.append({
            "id": ident,
            "libelle_simple": next(s for _, i, s in LIGNES_VM if i == ident),
            "value_md_eur": md,
            "part_pourcent": r1(md / nette * 100),
            "sur_100_eur": round(md / nette * 100),
        })
    somme_dest = round(sum(d["value_md_eur"] for d in destinations), 1)
    comparaisons = (
        [{"source": "insee", "champ": f"serie_tva.{p['annee']}", "valeur_du_fichier_arrondie": r1(p["valeur_du_fichier"]),
          "valeur_du_site": p["value_md_eur"]} for p in serie]
        + [{"source": "insee", "champ": f"impots_{derniere['annee']}.{a['id']}", "valeur_du_fichier_arrondie": r1(a["valeur_du_fichier"]),
            "valeur_du_site": a["value_md_eur"]} for a in autres]
        + [{"source": "voies_et_moyens", "champ": f"tableau.{l['id']}.{v['annee']}", "valeur_du_fichier_arrondie": vm[l['id']][k],
            "valeur_du_site": v["value_md_eur"]} for l in tableau for k, v in enumerate(l["valeurs"])]
    )
    for c in comparaisons:
        c["concorde"] = c["valeur_du_site"] == c["valeur_du_fichier_arrondie"]
    premiere = serie[0]
    p2020 = next(p for p in serie if p["annee"] == 2020)
    return {
        "schema_version": "1.0.0",
        "dataset_id": "tva-france",
        "title": "La TVA en France : montant annuel, répartition entre bénéficiaires, taux",
        "entity_id": "FR",
        "unit": "milliards d'euros courants (Md€)",
        "perimetre": {
            "serie_tva": "Comptabilité nationale (INSEE) : TVA de l'ensemble des administrations publiques, champ France.",
            "repartition": "Comptabilité budgétaire de l'État (annexe au PLF 2026) : TVA encaissée, remboursements, puis TVA nette partagée entre l'État, la sécurité sociale, les collectivités territoriales et l'audiovisuel public.",
        },
        "sources": {
            "insee": dict(METADONNEES["insee"], file_sha256=sha256(fx), note_de_lecture=note),
            "voies_et_moyens": dict(METADONNEES["voies_et_moyens"], file_sha256=sha256(fp)),
            "bofip": {"documents": docs_bofip, "licence": BOFIP["licence"]},
        },
        "publication_approval": METADONNEES["publication_approval"],
        "serie_tva": {"periode": f"{premiere['annee']}-{derniere['annee']}", "valeurs": serie},
        f"impots_{derniere['annee']}": autres,
        "repartition": {
            "annee": annees_vm[0],
            "nature": "exécution (montants réellement encaissés et transférés)",
            "tableau_officiel": tableau,
            "destinations": destinations,
            "somme_des_destinations_md_eur": somme_dest,
            "note_arrondi": f"Montants publiés au dixième : la somme des quatre destinations fait {str(somme_dest).replace('.', ',')} Md€ pour une TVA nette de {str(nette).replace('.', ',')} Md€.",
        },
        "taux": TAUX,
        "types_de_depense": types,
        "note_territoire": "Taux de France métropolitaine. Des aménagements existent pour la Corse (par exemple 13 % sur les carburants, BOI-TVA-CHAMP-40-40) et l'outre-mer : non couverts par le calculateur.",
        "citations": CITATIONS,
        "calculs": {
            "formule_tva_dans_un_prix": "TVA contenue dans un prix TTC = prix TTC × taux ÷ (100 + taux) ; exemple : 120 € TTC à 20 % contiennent 20 € de TVA.",
            "formule_part": "part = montant de la destination ÷ TVA nette × 100",
            "multiplication_depuis_debut": {"de": premiere["annee"], "a": derniere["annee"], "rapport": round(derniere["valeur_du_fichier"] / premiere["valeur_du_fichier"], 2)},
            "evolution_depuis_2020_pourcent": r1((derniere["valeur_du_fichier"] / p2020["valeur_du_fichier"] - 1) * 100),
            "remboursements_sur_brute_pourcent": r1(abs(exec_["remboursements"]) / exec_["brute"] * 100),
        },
        "raw_check": {
            "machine_checked": True,
            "checked_on": "2026-12-10",
            "methode": "Chaque valeur du jeu est relue dans le fichier officiel (cellule du XLSX arrondie au dixième ; nombre imprimé dans le tableau du PDF) ; les citations sont recherchées mot pour mot dans le texte du PDF.",
            "observations_compared": len(comparaisons),
            "observations_matching": sum(c["concorde"] for c in comparaisons),
            "comparisons": comparaisons,
        },
        "caveats": [
            "Deux comptabilités différentes : le montant annuel vient des comptes nationaux de l'INSEE (208,8 Md€ en 2025) et la répartition du budget de l'État (TVA nette de 210,7 Md€ en 2024). Les deux chiffres ne se comparent pas directement.",
            "Euros courants : les montants ne sont pas corrigés de l'inflation.",
            "La répartition est celle de 2024 (exécution) ; les années 2025 et 2026 de l'annexe sont des prévisions, affichées comme telles.",
            "Le calculateur donne un ordre de grandeur : il applique un seul taux par catégorie de dépense. Certaines dépenses ne supportent pas de TVA.",
            "La part d'un euro de TVA versée à chaque bénéficiaire est une moyenne nationale ; aucun impôt n'est réservé à une dépense précise.",
        ],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("xlsx")
    ap.add_argument("pdf")
    ap.add_argument("--bofip", required=True, help="dossier des pages BOFiP téléchargées (b<numéro>.html)")
    ap.add_argument("--ecrire", action="store_true")
    a = ap.parse_args()
    jeu = construire(a.xlsx, a.pdf, a.bofip)
    if jeu["raw_check"]["observations_matching"] != jeu["raw_check"]["observations_compared"]:
        raise SystemExit("Écart entre le jeu et les fichiers")
    if a.ecrire:
        with open(SORTIE, "w", encoding="utf-8") as f:
            json.dump(jeu, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"Écrit : {os.path.relpath(SORTIE, ROOT)} ({jeu['raw_check']['observations_compared']} valeurs rapprochées)")
        return 0
    with open(SORTIE, encoding="utf-8") as f:
        publie = json.load(f)
    ecarts = [k for k in jeu if jeu[k] != publie.get(k)]
    for k in ecarts:
        print("Écart :", k)
    print("Aucun écart." if not ecarts else f"{len(ecarts)} écart(s).")
    return 1 if ecarts else 0


if __name__ == "__main__":
    sys.exit(main())
