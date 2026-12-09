#!/usr/bin/env python3
"""Construit le socle commun des territoires (data/entities.json et data/entities/communes/<DEP>.json).

Une seule structure pour toutes les communes, celle de la fiche pilote de Fameck : identité INSEE,
département, région, codes postaux, intercommunalité de rattachement, population légale.

Sources (téléchargées par le script, jamais modifiées à la main) :
- INSEE, Code officiel géographique (COG) du millésime : communes, départements, régions ;
- DGCL, composition communale des EPCI à fiscalité propre au 1er janvier du millésime, avec les populations
  légales en vigueur ;
- geo.api.gouv.fr : codes postaux, utilisés seulement pour la recherche (le code INSEE identifie la commune).

Usage :
  python3 scripts/socle/construire-socle.py [dossier_cache] [--millesime 2026] [--rafraichir] [--essai]
                                            [--accepter-ecart] [--index-recherche]
  --millesime       millésime du COG et de la DGCL (adresses consignées dans MILLESIMES ci-dessous) ;
  --rafraichir      ignore le cache et retélécharge tous les fichiers ;
  --essai           construit et contrôle, n'écrit rien dans data/ (à lancer avant toute publication) ;
  --accepter-ecart  accepte un écart de nombre de communes ou d'EPCI au-delà du seuil (changement de millésime
                    relu par un humain) ; les autres contrôles restent bloquants.
  --index-recherche reconstruit seulement l'index de recherche découpé (data/entities/recherche/) à partir du
                    socle déjà publié (data/entities/communes/), sans téléchargement ni autre écriture.
Dépendance : openpyxl (lecture du fichier .xlsx de la DGCL), chargée seulement pour la construction.

Traçabilité : chaque fichier source est consigné avec son adresse, sa taille, son empreinte SHA-256 et sa date
de téléchargement (data/entities.json, « source_files »). Un fichier réutilisé depuis le cache est signalé par un
avertissement et garde sa date de téléchargement d'origine : deux exécutions sur les mêmes fichiers produisent
la même sortie. Le statut « ingestion_automatique_cog_<millésime> » dit ce qui a été fait : une lecture
automatique des fichiers officiels, et non une vérification à la main.
"""
import argparse, csv, hashlib, json, os, sys, time, urllib.request
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GEO = "https://geo.api.gouv.fr/communes?fields=code,codesPostaux&format=json"

# Adresses par millésime. Ajouter un millésime = recopier les adresses depuis les pages officielles de l'INSEE
# et de la DGCL (jamais les deviner) ; voir RUNBOOK_MAINTENANCE.md, « Changer de millésime ».
MILLESIMES = {
    "2026": {
        "cog_page": "https://www.insee.fr/fr/information/8740222",
        "cog_fichiers": "https://www.insee.fr/fr/statistiques/fichier/8740222/",
        "epci_page": "https://www.collectivites-locales.gouv.fr/etudes-et-statistiques/acces-aux-statistiques-par-thematique/perimetre-des-intercommunalites/liste-et-composition-des-epci-fiscalite-propre",
        "epci_xlsx": "https://www.collectivites-locales.gouv.fr/files/files/Etudes-et-statistiques/DESL/2026/EPCI/epcicom2026.xlsx",
    },
}

# Seuils bloquants. Un écart avec le socle déjà publié au-delà de ces valeurs arrête le script (sauf
# --accepter-ecart) ; un champ obligatoire vide ou un code en double l'arrête toujours.
SEUILS = {
    "communes_min": 30000,          # en dessous : fichier tronqué ou mauvais fichier
    "ecart_communes_max": 0.01,     # 1 % de communes en plus ou en moins par rapport au socle publié
    "ecart_epci_max": 0.05,         # 5 % d'EPCI en plus ou en moins
    "communes_sans_epci_max": 10,   # 4 îles mono-communales en 2026
    "communes_sans_code_postal_max": 50,
}
CHAMPS_OBLIGATOIRES = ("entity_id", "official_name", "department_code", "department_name", "region_code", "region_name")
MANIFESTE = "manifeste.json"


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for bloc in iter(lambda: f.read(1 << 20), b""):
            h.update(bloc)
    return h.hexdigest()


class Telechargeur:
    """Téléchargement avec réessais ; cache consigné dans un manifeste (adresse, empreinte, taille, date)."""

    def __init__(self, cache, rafraichir=False):
        self.cache, self.rafraichir = cache, rafraichir
        os.makedirs(cache, exist_ok=True)
        p = os.path.join(cache, MANIFESTE)
        self.manifeste = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
        self.utilises = []

    def fichier(self, url, name, attempts=8):
        path = os.path.join(self.cache, name)
        entree = self.manifeste.get(name)
        if not self.rafraichir and os.path.exists(path) and os.path.getsize(path) > 0:
            empreinte = sha256(path)
            if entree and entree.get("sha256") == empreinte and entree.get("url") == url:
                print(f"AVERTISSEMENT : {name} réutilisé depuis le cache (téléchargé le {entree['telecharge_le']}) ; "
                      "--rafraichir pour le retélécharger.", file=sys.stderr)
            else:
                # Fichier présent sans trace fiable : sa date de téléchargement est inconnue, on ne l'invente pas.
                print(f"AVERTISSEMENT : {name} présent dans le cache sans manifeste concordant ; "
                      "date de téléchargement inconnue. --rafraichir recommandé.", file=sys.stderr)
                self.manifeste[name] = {"url": url, "sha256": empreinte, "octets": os.path.getsize(path), "telecharge_le": None}
            self.utilises.append(name)
            return path
        for i in range(attempts):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Information-citoyenne"})
                with urllib.request.urlopen(req, timeout=120) as r:
                    data = r.read()
                with open(path, "wb") as f:
                    f.write(data)
                self.manifeste[name] = {"url": url, "sha256": sha256(path), "octets": len(data),
                                        "telecharge_le": time.strftime("%Y-%m-%d")}
                self.enregistrer()
                self.utilises.append(name)
                return path
            except Exception as e:  # noqa: BLE001 — on réessaie puis on échoue clairement
                print(f"  essai {i + 1} : {url} : {e}", file=sys.stderr)
                time.sleep(2 + i * 2)
        sys.exit(f"Téléchargement impossible : {url}")

    def enregistrer(self):
        with open(os.path.join(self.cache, MANIFESTE), "w", encoding="utf-8") as f:
            json.dump(self.manifeste, f, ensure_ascii=False, indent=2, sort_keys=True)
            f.write("\n")

    def consignation(self):
        return [{"fichier": n, **self.manifeste[n]} for n in self.utilises]


def controler(communes, counts, precedent=None, accepter_ecart=False, seuils=SEUILS):
    """Contrôles bloquants. communes : entités construites ; counts : effectifs ; precedent : « counts » du socle
    déjà publié (ou None). Renvoie (erreurs, avertissements) ; une erreur interdit toute écriture."""
    erreurs, avert = [], []
    n = counts.get("communes", 0)
    if n < seuils["communes_min"]:
        erreurs.append(f"{n} communes seulement (minimum {seuils['communes_min']}) : fichier tronqué ou erroné ?")
    vides = defaultdict(int)
    codes = set()
    for c in communes:
        for k in CHAMPS_OBLIGATOIRES:
            if c.get(k) in (None, ""):
                vides[k] += 1
        if c.get("entity_id") in codes:
            erreurs.append(f"code INSEE en double : {c.get('entity_id')}")
        codes.add(c.get("entity_id"))
        if c.get("parent_epci") and (c.get("population") is None or c["population"].get("municipale") in (None, "")):
            vides["population.municipale"] += 1
    for k, v in sorted(vides.items()):
        erreurs.append(f"champ « {k} » vide pour {v} commune(s)")
    if counts.get("communes_sans_epci", 0) > seuils["communes_sans_epci_max"]:
        erreurs.append(f"{counts['communes_sans_epci']} communes sans intercommunalité (maximum {seuils['communes_sans_epci_max']})")
    if counts.get("communes_sans_code_postal", 0) > seuils["communes_sans_code_postal_max"]:
        erreurs.append(f"{counts['communes_sans_code_postal']} communes sans code postal (maximum {seuils['communes_sans_code_postal_max']})")
    if precedent:
        for cle, seuil in (("communes", "ecart_communes_max"), ("epci", "ecart_epci_max")):
            avant, apres = precedent.get(cle), counts.get(cle)
            if avant and apres is not None and abs(apres - avant) / avant > seuils[seuil]:
                msg = f"{cle} : {avant} → {apres} (écart supérieur à {seuils[seuil]:.0%})"
                if accepter_ecart:
                    avert.append(msg + " — accepté par --accepter-ecart")
                else:
                    erreurs.append(msg)
    return erreurs, avert


def lire_arguments(argv):
    p = argparse.ArgumentParser(description="Construit le socle commun des territoires.")
    p.add_argument("cache", nargs="?", default=os.path.join(ROOT, ".cache-socle"))
    p.add_argument("--millesime", default="2026")
    p.add_argument("--rafraichir", action="store_true")
    p.add_argument("--essai", action="store_true")
    p.add_argument("--accepter-ecart", action="store_true")
    p.add_argument("--index-recherche", action="store_true")
    return p.parse_args(argv)


def departement_du_code(code):
    """Département d'une commune déduit de son code INSEE (3 caractères outre-mer, 2 sinon, Corse 2A/2B)."""
    return code[:3] if code.startswith("97") else code[:2]


def ecrire_index_recherche(lignes, dossier=None):
    """Index de recherche de secours (si geo.api.gouv.fr ne répond pas), découpé pour alléger le site :
    - index.json : départements (dans l'ordre des codes INSEE) et, pour chaque début de code postal (2 chiffres),
      les départements à lire ; quelques centaines d'octets, seul fichier lu pour une recherche par code ;
    - <département>.json : lignes [code INSEE, nom, département, codes postaux] du département ;
    - noms.json : noms seuls, rangés comme les fichiers des départements, pour la recherche par nom et la
      reconnaissance des communes dans « Vérifier une affirmation ».
    lignes : [code, nom, département, codes postaux], triées par code INSEE. Remplace l'ancien index unique
    recherche.json (1,4 Mo), supprimé s'il existe encore."""
    dossier = dossier or os.path.join(ROOT, "data", "entities", "recherche")
    codes = [l[0] for l in lignes]
    if codes != sorted(codes) or len(set(codes)) != len(codes):
        sys.exit("Index de recherche : codes INSEE non triés ou en double.")
    par_dep, prefixes = {}, defaultdict(set)
    for code, nom, dep, cps in lignes:
        if departement_du_code(code) != dep:
            sys.exit(f"Index de recherche : département {dep} inattendu pour {code}.")
        par_dep.setdefault(dep, []).append([code, nom, dep, cps])
        for cp in cps:
            prefixes[cp[:2]].add(dep)
    deps = list(par_dep)
    os.makedirs(dossier, exist_ok=True)
    for name in os.listdir(dossier):
        if name.endswith(".json"):
            os.remove(os.path.join(dossier, name))

    def ecrire(nom_fichier, contenu):
        with open(os.path.join(dossier, nom_fichier), "w", encoding="utf-8") as f:
            json.dump(contenu, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")

    champs = ["code_insee", "nom", "departement", "codes_postaux"]
    ecrire("index.json", {"schema_version": "3.0.0", "communes": len(lignes), "fields": champs, "departements": deps,
                          "codes_postaux": {p: [d for d in deps if d in v] for p, v in sorted(prefixes.items())}})
    ecrire("noms.json", {"schema_version": "3.0.0", "departements": deps, "noms": [[l[1] for l in par_dep[d]] for d in deps]})
    for dep in deps:
        ecrire(f"{dep}.json", {"schema_version": "3.0.0", "departement": dep, "fields": champs, "communes": par_dep[dep]})
    ancien = os.path.join(ROOT, "data", "entities", "recherche.json")
    if os.path.exists(ancien):
        os.remove(ancien)
    return len(deps)


def lignes_du_socle_publie():
    """Lignes de l'index de recherche lues dans le socle déjà publié (data/entities/communes/<DEP>.json)."""
    dossier = os.path.join(ROOT, "data", "entities", "communes")
    lignes = []
    for name in sorted(os.listdir(dossier)):
        if name.endswith(".json"):
            contenu = json.load(open(os.path.join(dossier, name), encoding="utf-8"))
            lignes.extend([e["entity_id"], e["official_name"], contenu["department_code"], e["postal_codes"]] for e in contenu["entities"])
    lignes.sort(key=lambda l: l[0])
    return lignes


def main(argv=None):
    args = lire_arguments(sys.argv[1:] if argv is None else argv)
    if args.index_recherche:
        lignes = lignes_du_socle_publie()
        n = ecrire_index_recherche(lignes)
        print(f"Index de recherche : {len(lignes)} communes, {n} départements (data/entities/recherche/).")
        return
    m = args.millesime
    if m not in MILLESIMES:
        sys.exit(f"Millésime {m} inconnu : ajoutez ses adresses officielles dans MILLESIMES (voir RUNBOOK_MAINTENANCE.md).")
    conf = MILLESIMES[m]
    import openpyxl  # noqa: PLC0415 — seulement pour la construction (les contrôles n'en ont pas besoin)

    dl = Telechargeur(args.cache, args.rafraichir)
    cog_id, epci_id = f"insee-cog-{m}", f"dgcl-epci-{m}"
    sources = {
        cog_id: {"producer": "INSEE", "title": f"Code officiel géographique au 1er janvier {m}", "url": conf["cog_page"]},
        epci_id: {"producer": "DGCL (ministère de l'Intérieur)", "title": f"Composition communale des EPCI à fiscalité propre au 1er janvier {m}", "url": conf["epci_page"]},
        "geo-api-codes-postaux": {"producer": "Etalab / geo.api.gouv.fr", "title": "API Découpage administratif : codes postaux des communes", "url": "https://geo.api.gouv.fr/decoupage-administratif"},
    }

    def read_csv(name):
        with open(dl.fichier(conf["cog_fichiers"] + name, name), encoding="utf-8") as f:
            return list(csv.DictReader(f))

    regions = {r["REG"]: r["LIBELLE"] for r in read_csv(f"v_region_{m}.csv")}
    departements = {d["DEP"]: d for d in read_csv(f"v_departement_{m}.csv")}
    communes = [c for c in read_csv(f"v_commune_{m}.csv") if c["TYPECOM"] == "COM"]

    ws = openpyxl.load_workbook(dl.fichier(conf["epci_xlsx"], f"epcicom{m}.xlsx"), read_only=True).active
    rows = ws.iter_rows(values_only=True)
    header = list(next(rows))
    try:
        col = {k: header.index(k) for k in ("siren", "raison_sociale", "nature_juridique", "insee", "siren_membre", f"ptot_{m}", f"pmun_{m}")}
    except ValueError as e:
        sys.exit(f"Fichier DGCL : colonne attendue absente ({e}) ; en-tête lu : {header}")
    membership, epcis = {}, {}
    for r in rows:
        if not r[col["insee"]]:
            continue
        code = str(r[col["insee"]])
        epci = {"entity_id": str(r[col["siren"]]), "official_name": r[col["raison_sociale"]], "legal_nature": r[col["nature_juridique"]]}
        membership[code] = {"epci": epci, "siren": str(r[col["siren_membre"]]), "ptot": r[col[f"ptot_{m}"]], "pmun": r[col[f"pmun_{m}"]]}
        epcis.setdefault(epci["entity_id"], {**epci, "members": 0})["members"] += 1

    with open(dl.fichier(GEO, "geo-codes-postaux.json"), encoding="utf-8") as f:
        postal = {c["code"]: sorted(c.get("codesPostaux") or []) for c in json.load(f)}

    # Date d'ingestion : date de téléchargement du fichier des communes (stable si le cache est réutilisé).
    date_ingestion = dl.manifeste[f"v_commune_{m}.csv"].get("telecharge_le")
    by_dep = defaultdict(list)
    missing_postal, isolated = 0, []
    for c in communes:
        code, dep = c["COM"], c["DEP"]
        mb = membership.get(code)
        if mb is None:
            isolated.append(code)
        cps = postal.get(code, [])
        missing_postal += not cps
        by_dep[dep].append({
            "entity_id": code,
            "entity_type": "commune",
            "official_name": c["LIBELLE"],
            "department_code": dep,
            "department_name": departements[dep]["LIBELLE"] if dep in departements else None,
            "region_code": c["REG"],
            "region_name": regions.get(c["REG"]),
            "postal_codes": cps,
            "siren": mb["siren"] if mb else None,
            # Commune isolée (îles mono-communales) : aucune intercommunalité, jamais une valeur inventée.
            "parent_epci": {**mb["epci"], "verification_source_id": epci_id} if mb else None,
            "population": {"municipale": mb["pmun"], "totale": mb["ptot"], "en_vigueur_au": f"{m}-01-01", "source_id": epci_id} if mb else None,
            "verification_status": f"ingestion_automatique_cog_{m}",
            "verification_date": date_ingestion,
            "source_id": cog_id,
        })

    counts = {"communes": len(communes), "departements": len(departements), "regions": len(regions), "epci": len(epcis), "communes_sans_epci": len(isolated), "communes_sans_code_postal": missing_postal}
    index_path = os.path.join(ROOT, "data", "entities.json")
    precedent = json.load(open(index_path, encoding="utf-8")).get("counts") if os.path.exists(index_path) else None
    toutes = [e for items in by_dep.values() for e in items]
    erreurs, avert = controler(toutes, counts, precedent, args.accepter_ecart)
    if date_ingestion is None:
        avert.append("date de téléchargement du fichier des communes inconnue : verification_date restera null")
    for a in avert:
        print("AVERTISSEMENT : " + a, file=sys.stderr)
    dl.enregistrer()
    print("Fichiers sources :")
    for s in dl.consignation():
        print(f"  {s['fichier']} : {s['sha256']} ({s['octets']} octets, téléchargé le {s['telecharge_le']})")
    if erreurs:
        for e in erreurs:
            print("BLOQUANT : " + e, file=sys.stderr)
        sys.exit("Contrôles bloquants en échec : rien n'a été écrit dans data/.")
    print(f"{len(communes)} communes ({len(by_dep)} fichiers), {len(epcis)} EPCI, sans EPCI : {isolated}, sans code postal : {missing_postal}")
    if args.essai:
        print("Mode --essai : contrôles réussis, rien n'a été écrit.")
        return

    out_dir = os.path.join(ROOT, "data", "entities", "communes")
    os.makedirs(out_dir, exist_ok=True)
    for name in os.listdir(out_dir):
        os.remove(os.path.join(out_dir, name))
    search = []
    for dep, items in sorted(by_dep.items()):
        items.sort(key=lambda e: e["entity_id"])
        with open(os.path.join(out_dir, f"{dep}.json"), "w", encoding="utf-8") as f:
            json.dump({"schema_version": "2.0.0", "department_code": dep, "entities": items}, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        search.extend([e["entity_id"], e["official_name"], dep, e["postal_codes"]] for e in items)

    # Index de recherche de secours (si geo.api.gouv.fr ne répond pas), découpé par département.
    search.sort(key=lambda l: l[0])
    ecrire_index_recherche(search)

    index = {
        "schema_version": "2.0.0",
        "description": "Socle commun des territoires : une structure identique pour chaque commune, chaque département, chaque région et chaque intercommunalité.",
        "millesime": f"{m}-01-01",
        "generated_on": date_ingestion,
        "generator": "scripts/socle/construire-socle.py",
        "verification_status_definition": VERIFICATION_STATUS_DEFINITION.format(m=m),
        "sources": sources,
        "source_files": dl.consignation(),
        "counts": counts,
        "communes_files": "data/entities/communes/<code département>.json",
        "search_index": "data/entities/recherche/ (index.json, noms.json, <code département>.json)",
        "entities": (
            [{"entity_id": k, "entity_type": "region", "official_name": v, "source_id": cog_id} for k, v in sorted(regions.items())]
            + [{"entity_id": k, "entity_type": "departement", "official_name": d["LIBELLE"], "region_code": d["REG"], "region_name": regions.get(d["REG"]), "chef_lieu": d["CHEFLIEU"], "source_id": cog_id} for k, d in sorted(departements.items())]
            + [{"entity_id": k, "entity_type": "epci", "official_name": e["official_name"], "legal_nature": e["legal_nature"], "member_communes": e["members"], "source_id": epci_id} for k, e in sorted(epcis.items())]
        ),
        "notes": [
            "Le code INSEE identifie la commune ; le code postal sert uniquement à la recherche.",
            "Les données financières ne sont pas stockées ici : elles sont lues à la demande auprès de l'OFGL et de la DGFiP, avec la même structure pour toutes les communes (citoyen-lib.js, buildCommuneDataset).",
            "Une commune sans intercommunalité (îles mono-communales) a parent_epci = null ; une donnée absente vaut null, jamais 0.",
        ],
    }
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
        f.write("\n")


VERIFICATION_STATUS_DEFINITION = (
    "ingestion_automatique_cog_{m} : lecture automatique des fichiers officiels (INSEE, DGCL) avec les contrôles "
    "bloquants du script ; aucune vérification à la main commune par commune. verification_date = date de "
    "téléchargement du fichier des communes de l'INSEE."
)

if __name__ == "__main__":
    main()
