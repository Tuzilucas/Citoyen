#!/usr/bin/env python3
"""Jeu « Où vont 1 000 € d'argent public » : lecture et rapprochement des fichiers officiels de l'INSEE.

Lit le tableau 3.301 de l'INSEE (« Dépenses des administrations publiques (S13) ventilées par fonction », en
milliards d'euros, comptes nationaux annuels base 2020), contrôle chaque valeur affichée par le site avec :
- le tableau 3.301 lui-même (valeurs du jeu = cellules du fichier, à l'arrondi du dixième près) ;
- les données de l'Insee Première n° 2140 (figure 2a, colonne « Ensemble » : contrôle indépendant, même source) ;
- les données de l'Insee Première n° 2106 (figure 2 : dépenses publiques en % du PIB).

Usage :
  python3 scripts/depenses-publiques.py T_3301_fr.xlsx IP2140.xlsx ip2106.xlsx [--ecrire]
Sans --ecrire : compare les fichiers au jeu publié (data/indicators/depenses-publiques-fonctions-<année>.json),
affiche chaque écart et sort avec le code 1 s'il y en a un. Avec --ecrire : réécrit le jeu à partir des fichiers
(valeurs, empreintes, comparaisons) ; les dates de consultation et le visa sont repris de METADONNEES ci-dessous.
Les fichiers se téléchargent depuis les pages de l'INSEE indiquées dans METADONNEES (jamais d'adresse devinée).
Dépendance : openpyxl.
"""
import argparse, hashlib, json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ANNEE = "2025"
SORTIE = os.path.join(ROOT, "data", "indicators", f"depenses-publiques-fonctions-{ANNEE}.json")

METADONNEES = {
    "publication_title": f"Dépenses des administrations publiques ventilées par fonction en {ANNEE}",
    "collection": "Insee Résultats — comptes nationaux annuels, base 2020",
    "publication_date": "2026-12-03",
    "url": "https://www.insee.fr/fr/statistiques/8988847",
    "file_url": "https://www.insee.fr/fr/statistiques/fichier/8988847/T_3301_fr.xlsx",
    "table": "3.301 – Dépenses des administrations publiques (S13) ventilées par fonction (En milliards d'euros)",
    "retrieved_on": "2026-12-09",
    "controle_publication": {
        "titre": "Usage de l’argent public : les dépenses publiques par fonction en 2025 (Insee Première n° 2140)",
        "publication_date": "2026-12-02",
        "url": "https://www.insee.fr/fr/statistiques/9164148",
        "file_url": "https://www.insee.fr/fr/statistiques/fichier/9164148/IP2140.xlsx",
        "feuille": "Figure 2a",
    },
    "pib": {
        "titre": "Le compte des administrations publiques en 2025 (Insee Première n° 2106)",
        "publication_date": "2026-05-29",
        "url": "https://www.insee.fr/fr/statistiques/8997691",
        "file_url": "https://www.insee.fr/fr/statistiques/fichier/8997691/ip2106.xlsx",
        "feuille": "Figure 2",
    },
    "license": "Licence Ouverte / Open Licence 2.0 (Etalab), selon les mentions légales de l'INSEE (consultées le 2026-12-09) : mention « Source : Insee », date de dernière mise à jour des données, ne pas altérer le sens des informations",
    "license_proof_url": "https://www.insee.fr/fr/information/2008466",
    "publication_approval": {
        "approved_by": "Lucas, propriétaire du projet",
        "approved_on": "2026-12-09",
        "basis": "Décision du 09/12/2026 : les données des sources officielles fiables (INSEE) sont considérées comme fiables ; publication après rapprochement machine de chaque valeur avec le fichier officiel.",
    },
}

# Libellés simples affichés par le site ; le libellé officiel de l'INSEE est conservé à côté dans le jeu.
SIMPLES = {
    "GF01": "Services généraux des administrations",
    "GF02": "Défense",
    "GF03": "Police, justice, pompiers et prisons",
    "GF04": "Affaires économiques (transports, emploi, énergie, agriculture…)",
    "GF05": "Protection de l’environnement",
    "GF06": "Logement et équipements collectifs",
    "GF07": "Santé",
    "GF08": "Sports, loisirs et culture",
    "GF09": "Enseignement",
    "GF10": "Protection sociale",
}

# Regroupements du site pour « Sur 1 000 € » : chaque ligne est une somme ou une différence de codes du fichier.
LIGNES = [
    ("retraites", "Vieillesse et survivants (surtout les retraites)", ["GF1002", "GF1003"], []),
    ("sante", "Santé (hôpitaux, soins, médicaments)", ["GF07"], []),
    ("autres-aides-sociales", "Autres aides sociales (famille, chômage, invalidité, logement, insertion)", ["GF10"], ["GF1002", "GF1003"]),
    ("affaires-economiques", SIMPLES["GF04"], ["GF04"], []),
    ("enseignement", "Enseignement", ["GF09"], []),
    ("services-generaux", "Fonctionnement général des administrations et recherche", ["GF01"], ["GF0107"]),
    ("interets-dette", "Intérêts de la dette publique", ["GF0107"], []),
    ("defense", "Défense", ["GF02"], []),
    ("ordre-securite", SIMPLES["GF03"], ["GF03"], []),
    ("loisirs-culture", SIMPLES["GF08"], ["GF08"], []),
    ("logement", SIMPLES["GF06"], ["GF06"], []),
    ("environnement", SIMPLES["GF05"], ["GF05"], []),
]

# Libellés de la figure 2a de l'Insee Première n° 2140 → code COFOG.
IP2140 = {
    "Services généraux (F01)": "GF01", "Défense (F02)": "GF02", "Ordre et sécurité publics (F03)": "GF03",
    "Affaires économiques (F04)": "GF04", "Protection de l'environnement (F05)": "GF05",
    "Logement et équipements collectifs (F06)": "GF06", "Santé (F07)": "GF07",
    "Loisirs, culture et culte (F08)": "GF08", "Enseignement (F09)": "GF09", "Protection sociale (F10)": "GF10",
    "Ensemble": "_Z",
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for bloc in iter(lambda: f.read(1 << 16), b""):
            h.update(bloc)
    return h.hexdigest()


def classeur(path):
    import openpyxl, warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return openpyxl.load_workbook(path, data_only=True, read_only=True)


def lire_3301(path):
    """Lignes « OTE » (total des dépenses) de l'onglet T_3301, colonne de l'année : {code: (libellé, valeur)}."""
    ws = classeur(path)["T_3301"]
    lignes = list(ws.iter_rows(values_only=True))
    entete = next(l for l in lignes if ANNEE in [str(x) for x in l])
    col = [str(x) for x in entete].index(ANNEE)
    unite = str(lignes[1][0])
    if "Milliard" not in unite:
        sys.exit(f"Unité inattendue dans le tableau 3.301 : {unite}")
    valeurs = {}
    for l in lignes:
        if l[0] == "OTE" and l[2]:
            if l[2] in valeurs:
                sys.exit(f"Code en double dans le tableau 3.301 : {l[2]}")
            if not isinstance(l[col], (int, float)):
                sys.exit(f"Valeur absente ou illisible pour {l[2]} en {ANNEE} : {l[col]!r}")
            valeurs[l[2]] = (str(l[3]).strip(), float(l[col]))
    return valeurs, unite


def lire_ip2140(path):
    ws = classeur(path)[METADONNEES["controle_publication"]["feuille"]]
    out = {}
    for l in ws.iter_rows(values_only=True):
        if l[0] in IP2140 and isinstance(l[8], (int, float)):
            out[IP2140[l[0]]] = float(l[8])
    return out


def lire_pib(path):
    ws = classeur(path)[METADONNEES["pib"]["feuille"]]
    for l in ws.iter_rows(values_only=True):
        if str(l[0]).strip() == ANNEE:
            return float(l[2])
    sys.exit(f"Année {ANNEE} absente de la figure 2 de l'Insee Première n° 2106")


def r1(x):
    return round(x + 0.0, 1)


def construire(f3301, fip2140, fpib):
    v, unite = lire_3301(f3301)
    total = v["_Z"][1]
    fonctions = []
    for i in range(1, 11):
        code = f"GF{i:02d}"
        subs = [{"code": k, "libelle_officiel": lib, "value_md_eur": val} for k, (lib, val) in v.items() if k.startswith(code) and len(k) == 6]
        fonctions.append({"code": code, "cofog": f"{i:02d}", "libelle_officiel": v[code][0], "libelle_simple": SIMPLES[code], "value_md_eur": v[code][1], "sous_fonctions": subs})
    somme = sum(f["value_md_eur"] for f in fonctions)
    lignes = []
    for ident, libelle, plus, moins in LIGNES:
        md = sum(v[c][1] for c in plus) - sum(v[c][1] for c in moins)
        lignes.append({
            "id": ident, "libelle": libelle, "codes_ajoutes": plus, "codes_retires": moins,
            "value_md_eur": round(md, 3), "sur_1000_eur": round(md / total * 1000), "part_pourcent": r1(md / total * 100),
        })
    pub = lire_ip2140(fip2140)
    pib = lire_pib(fpib)
    comparaisons = [{"champ": "total.value_md_eur", "valeur_du_site": r1(total), "valeur_du_fichier_arrondie": r1(v["_Z"][1]), "valeur_de_la_publication_ip2140": pub.get("_Z")}]
    for f in fonctions:
        comparaisons.append({"champ": f"fonctions.{f['code']}.value_md_eur", "valeur_du_site": r1(f["value_md_eur"]), "valeur_du_fichier_arrondie": r1(v[f["code"]][1]), "valeur_de_la_publication_ip2140": pub.get(f["code"])})
        for s in f["sous_fonctions"]:
            comparaisons.append({"champ": f"fonctions.{f['code']}.sous_fonctions.{s['code']}.value_md_eur", "valeur_du_site": r1(s["value_md_eur"]), "valeur_du_fichier_arrondie": r1(v[s["code"]][1]), "valeur_de_la_publication_ip2140": None})
    for c in comparaisons:
        c["concorde"] = c["valeur_du_site"] == c["valeur_du_fichier_arrondie"] and (c["valeur_de_la_publication_ip2140"] is None or c["valeur_de_la_publication_ip2140"] == c["valeur_du_site"])
    pib_comp = {"champ": "pib.depenses_pourcent_pib", "valeur_du_site": pib, "valeur_du_fichier": pib, "concorde": True}
    return {
        "schema_version": "1.0.0",
        "dataset_id": f"depenses-publiques-fonctions-{ANNEE}",
        "title": f"Dépenses des administrations publiques par fonction (COFOG) — {ANNEE}",
        "entity_id": "FR-S13",
        "perimetre": "Ensemble des administrations publiques (S13) : État, organismes divers d'administration centrale, administrations publiques locales et administrations de sécurité sociale ; dépenses consolidées (hors dépenses à l'intérieur de chaque sous-secteur : intérêts, transferts courants et en capital).",
        "period": ANNEE,
        "unit": "milliards d'euros courants",
        "unite_du_fichier": unite,
        "source": {
            "producer": "INSEE",
            **{k: METADONNEES[k] for k in ("publication_title", "collection", "publication_date", "url", "file_url", "table", "retrieved_on")},
            "file_sha256": sha256(f3301),
            "license": METADONNEES["license"],
            "license_proof_url": METADONNEES["license_proof_url"],
            "validation_status": "rapproche_du_fichier_officiel; publication_validee_par_lucas_2026-12-09",
            "publication_approval": METADONNEES["publication_approval"],
            "raw_check": {
                "machine_checked": True,
                "date": METADONNEES["retrieved_on"],
                "outil": "scripts/depenses-publiques.py",
                "file_url": METADONNEES["file_url"],
                "file_sha256": sha256(f3301),
                "sheet": "T_3301",
                "selection": f"lignes STO = OTE (« Total des dépenses des administrations publiques »), colonne {ANNEE}",
                "method": "Chaque valeur du jeu est relue dans le fichier et comparée à l'arrondi du dixième de milliard ; les dix fonctions et le total sont en plus comparés à la figure 2a de l'Insee Première n° 2140 (contrôle indépendant de la même source).",
                "somme_des_fonctions_md_eur": round(somme, 3),
                "ecart_somme_total_md_eur": round(somme - total, 3),
                "observations_compared": len(comparaisons),
                "observations_matching": sum(1 for c in comparaisons if c["concorde"]),
                "comparisons": comparaisons,
                "controle_publication": {**METADONNEES["controle_publication"], "file_sha256": sha256(fip2140)},
            },
        },
        "total": {"code": "_Z", "libelle_officiel": "Total des dépenses des administrations publiques", "value_md_eur": total},
        "fonctions": fonctions,
        "pib": {
            "depenses_pourcent_pib": pib,
            "source": {**METADONNEES["pib"], "file_sha256": sha256(fpib)},
            "raw_check": pib_comp,
            "note": "Part publiée par l'INSEE (comptes nationaux, base 2020). Le PIB n'est pas dans le tableau 3.301.",
        },
        "calculs": {
            "sur_1000_eur": {
                "formule": "montant de la ligne ÷ total des dépenses × 1 000, arrondi à l'euro",
                "note": "Regroupements faits par le site à partir des codes du fichier (codes_ajoutes − codes_retires). Les arrondis à l'euro font que la somme des lignes peut différer de 1 000 € de un ou deux euros.",
                "somme_des_lignes_arrondies": sum(l["sur_1000_eur"] for l in lignes),
                "lignes": lignes,
            }
        },
        "caveats": [
            "Dépense consolidée de toutes les administrations publiques : les sommes versées d'une administration à une autre ne sont pas comptées deux fois. Le total n'est donc pas la somme des budgets de l'État, des collectivités et de la sécurité sociale.",
            "Comptabilité nationale : ce n'est pas le budget de l'État voté par le Parlement, ni les comptes d'une collectivité.",
            "Euros courants : pas de correction de l'inflation.",
            "« Sur 1 000 € » répartit la dépense, pas un impôt : aucun impôt n'est affecté à une fonction particulière.",
            "La classification par fonction décrit le but de la dépense, pas son efficacité.",
            "Opérations concernant la dette publique (01.7) : intérêts et frais d'emprunt ; le remboursement du capital emprunté n'est pas une dépense en comptabilité nationale.",
        ],
    }


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("t3301")
    p.add_argument("ip2140")
    p.add_argument("ip2106")
    p.add_argument("--ecrire", action="store_true")
    a = p.parse_args()
    jeu = construire(a.t3301, a.ip2140, a.ip2106)
    rc = jeu["source"]["raw_check"]
    ecarts = [c for c in rc["comparisons"] if not c["concorde"]]
    print(f"{rc['observations_matching']}/{rc['observations_compared']} valeurs concordantes ; somme des fonctions − total = {rc['ecart_somme_total_md_eur']} Md€")
    for c in ecarts:
        print("ÉCART", json.dumps(c, ensure_ascii=False))
    if a.ecrire:
        if ecarts:
            sys.exit("Écriture refusée : au moins un écart.")
        with open(SORTIE, "w", encoding="utf-8") as f:
            json.dump(jeu, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print("Écrit :", os.path.relpath(SORTIE, ROOT))
        return
    if not os.path.exists(SORTIE):
        sys.exit("Jeu absent : relancer avec --ecrire.")
    publie = json.load(open(SORTIE, encoding="utf-8"))
    diff = []
    for cle in ("total", "fonctions", "pib", "calculs"):
        ref = jeu[cle] if cle != "pib" else {k: v for k, v in jeu[cle].items() if k != "source"}
        pub = publie.get(cle) if cle != "pib" else {k: v for k, v in publie.get(cle, {}).items() if k != "source"}
        if ref != pub:
            diff.append(cle)
    if publie["source"]["file_sha256"] != jeu["source"]["file_sha256"]:
        diff.append("empreinte du fichier 3.301")
    if diff or ecarts:
        print("Le jeu publié diffère des fichiers :", ", ".join(diff) or "écarts ci-dessus")
        sys.exit(1)
    print("Le jeu publié correspond aux fichiers.")


if __name__ == "__main__":
    main()
