#!/usr/bin/env python3
"""Comparateur, niveau B « chiffres » : séries annuelles officielles en % du PIB, lues dans l'API Eurostat et
rapprochées des valeurs INSEE déjà publiées par le site (mission 1, GO de Lucas du 10/12/2026).

Séries (France, administrations publiques, % du PIB, comptes nationaux) :
- dépense publique totale (gov_10a_main, TE, S13) — rapprochée de la part publiée par l'INSEE (57,3 % en 2025,
  data/indicators/depenses-publiques-fonctions-2025.json) ;
- recettes publiques totales (gov_10a_main, TR, S13) ;
- déficit public (gov_10dd_edpt1, B9, S13 ; négatif = déficit) ;
- dette de Maastricht (gov_10dd_edpt1, GD, S13) — rapprochée du ratio INSEE de fin d'année
  (4e trimestre, data/indicators/dette-publique-france.json) ;
- impôts et cotisations sociales obligatoires (gov_10a_taxag, définition Eurostat, S13_S212) : proche, mais pas
  identique, du « taux de prélèvements obligatoires » de l'INSEE ; nommé comme tel, jamais confondu.

Licence Eurostat : réutilisation autorisée, à des fins commerciales ou non, à condition de citer la source
(https://ec.europa.eu/eurostat/web/main/help/copyright-notice, lu le 10/12/2026).

Usage : python3 scripts/series-comparateur.py [--ecrire]
Sans --ecrire : compare au jeu publié (data/indicators/finances-publiques-pib-annuel.json) et sort avec le code 1
en cas d'écart. Avec --ecrire : réécrit le jeu. Un rapprochement INSEE en désaccord bloque toujours l'écriture.
Python 3 seul (urllib, json, hashlib).
"""
import argparse, datetime, hashlib, json, os, sys, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SORTIE = os.path.join(ROOT, "data/indicators/finances-publiques-pib-annuel.json")
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
SERIES = [
    ("depense_publique", "Dépense publique totale", "gov_10a_main", {"na_item": "TE", "sector": "S13"}),
    ("recettes_publiques", "Recettes publiques totales", "gov_10a_main", {"na_item": "TR", "sector": "S13"}),
    ("deficit_public", "Solde public (négatif = déficit)", "gov_10dd_edpt1", {"na_item": "B9", "sector": "S13"}),
    ("dette_maastricht", "Dette publique au sens de Maastricht, en fin d'année", "gov_10dd_edpt1", {"na_item": "GD", "sector": "S13"}),
    ("impots_cotisations_obligatoires",
     "Impôts et cotisations sociales obligatoires (définition Eurostat, proche du taux de prélèvements obligatoires)",
     "gov_10a_taxag", {"na_item": "D2_D5_D91_D61_M_D611V_D612_M_M_D613V_D614_M_D995", "sector": "S13_S212"}),
]


def lire(table, filtres):
    q = "&".join(f"{k}={v}" for k, v in {"geo": "FR", "unit": "PC_GDP", "format": "JSON", **filtres}.items())
    url = f"{API}{table}?{q}"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "information-citoyenne"}), timeout=60) as r:
        brut = r.read()
    d = json.loads(brut)
    if "error" in d:
        raise SystemExit(f"Eurostat refuse {table} : {d['error']}")
    temps = {i: k for k, i in d["dimension"]["time"]["category"]["index"].items()}
    statuts = d.get("status", {})
    valeurs = [{"annee": int(temps[int(i)]), "valeur": v, **({"statut_eurostat": statuts[i]} if i in statuts else {})}
               for i, v in d["value"].items()]
    valeurs.sort(key=lambda x: x["annee"])
    if not valeurs:
        raise SystemExit(f"Eurostat : série vide pour {table} {filtres}")
    return url, hashlib.sha256(brut).hexdigest(), d.get("updated"), valeurs


def rapprochements(series):
    """Compare Eurostat aux valeurs INSEE déjà publiées par le site. Renvoie la liste des comparaisons."""
    out = []
    dep = json.load(open(os.path.join(ROOT, "data/indicators/depenses-publiques-fonctions-2025.json"), encoding="utf-8"))
    v = {x["annee"]: x["valeur"] for x in series["depense_publique"]["valeurs"]}
    out.append({"champ": "depense_publique 2025", "eurostat": v.get(2025), "insee_publie_par_le_site": dep["pib"]["depenses_pourcent_pib"],
                "fichier_insee": "data/indicators/depenses-publiques-fonctions-2025.json (pib.depenses_pourcent_pib)"})
    dette = json.load(open(os.path.join(ROOT, "data/indicators/dette-publique-france.json"), encoding="utf-8"))
    v = {x["annee"]: x["valeur"] for x in series["dette_maastricht"]["valeurs"]}
    for r in dette["records"]:
        if r["period"].endswith("-T4"):
            a = int(r["period"][:4])
            if a in v:
                out.append({"champ": f"dette_maastricht {a}", "eurostat": v[a], "insee_publie_par_le_site": r["debt_gdp_percent"],
                            "fichier_insee": f"data/indicators/dette-publique-france.json ({r['period']}, debt_gdp_percent)"})
    for c in out:
        c["concorde"] = c["eurostat"] is not None and abs(c["eurostat"] - c["insee_publie_par_le_site"]) < 0.05
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--ecrire", action="store_true")
    a = p.parse_args()
    series = {}
    for cle, libelle, table, filtres in SERIES:
        url, sha, maj, valeurs = lire(table, filtres)
        series[cle] = {"libelle": libelle, "unite": "% du PIB", "table_eurostat": table, "filtres": {"geo": "FR", "unit": "PC_GDP", **filtres},
                       "url": url, "reponse_sha256": sha, "mise_a_jour_eurostat": maj, "valeurs": valeurs}
    comp = rapprochements(series)
    for c in comp:
        print(("concorde " if c["concorde"] else "ÉCART    ") + f"{c['champ']} : Eurostat {c['eurostat']} / INSEE {c['insee_publie_par_le_site']}")
    if not all(c["concorde"] for c in comp):
        print("Rapprochement en désaccord : rien n'est écrit.")
        sys.exit(1)
    jeu = {
        "schema_version": "1.0.0",
        "dataset_id": "finances-publiques-pib-annuel",
        "title": "Finances publiques de la France en % du PIB, séries annuelles (Eurostat)",
        "entity_id": "FR-S13",
        "perimetre": "Ensemble des administrations publiques (S13) ; pour les impôts et cotisations obligatoires, S13 et institutions de l'Union européenne (S13_S212), définition Eurostat.",
        "unit": "% du PIB (euros courants rapportés au PIB de la même année)",
        "source": {
            "producer": "Eurostat (comptes nationaux transmis par l'INSEE)",
            "license": "Réutilisation autorisée à des fins commerciales ou non, à condition de citer la source (avis de droit d'auteur d'Eurostat)",
            "license_proof_url": "https://ec.europa.eu/eurostat/web/main/help/copyright-notice",
            "license_checked_on": "2026-12-10",
            "outil": "scripts/series-comparateur.py",
        },
        "series": series,
        "rapprochement_insee": comp,
        "caveats": [
            "Comptes nationaux : les dernières années sont provisoires et révisées chaque année ; un statut Eurostat (p = provisoire, e = estimé…) est recopié quand Eurostat le donne.",
            "Ce sont des ratios au PIB : une baisse du ratio peut venir d'une hausse du PIB, pas seulement d'une baisse du montant.",
            "Le taux de prélèvements obligatoires publié par l'INSEE suit une définition française proche mais différente : ne pas comparer les deux sans le dire.",
            "Données nationales consolidées : ni le budget de l'État voté, ni les comptes d'une collectivité.",
        ],
    }
    texte = json.dumps(jeu, ensure_ascii=False, indent=2) + "\n"
    if a.ecrire:
        open(SORTIE, "w", encoding="utf-8").write(texte)
        print("Écrit :", SORTIE)
        return
    actuel = open(SORTIE, encoding="utf-8").read() if os.path.exists(SORTIE) else ""
    # La date de mise à jour Eurostat change sans que les valeurs changent : on compare les valeurs seulement.
    def valeurs(t):
        try:
            return {k: v["valeurs"] for k, v in json.loads(t)["series"].items()}
        except Exception:
            return None
    if valeurs(actuel) != valeurs(texte):
        print("Valeurs différentes du jeu publié (relancer avec --ecrire après relecture).")
        sys.exit(1)
    print("Valeurs identiques au jeu publié.")


if __name__ == "__main__":
    main()
