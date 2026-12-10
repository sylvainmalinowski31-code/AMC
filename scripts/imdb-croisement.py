# -*- coding: utf-8 -*-
# CROISEMENT export IMDb (films vus par Sylvain) <-> sheet AMC FILMS.
# Sources : imdb_films_vus.csv (export IMDb) + amc-films-tmp.csv (export gviz du sheet).
# Compare : année, réalisateur, durée (+/-2 min), note IMDb (/20 vs /10 x2).
# Sortie : imdb_croisement.csv trié par NB_ECARTS décroissant.
# Usage : PYTHONIOENCODING=utf-8 python scripts/imdb-croisement.py

import csv, re, sys, unicodedata

FICH_IMDB = "imdb_films_vus.csv"
FICH_SHEET = "amc-films-tmp.csv"
FICH_OUT = "imdb_croisement.csv"

ROMAINS = {"i": "1", "ii": "2", "iii": "3", "iv": "4", "v": "5", "vi": "6", "vii": "7",
           "viii": "8", "ix": "9", "x": "10", "xi": "11", "xii": "12"}
ALIAS = {"dr": "docteur", "mr": "monsieur", "mme": "madame", "st": "saint", "ste": "sainte",
         "vol": "volume", "pt": "partie"}

def norm(s):
    if not s:
        return ""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"\b(le|la|les|l'|un|une|des|du|de|d'|the|a|an|el|los|las|il|der|die|das)\b", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    s = " ".join(ALIAS.get(w, ROMAINS.get(w, w)) for w in s.split())
    return s.strip()

def norm_nom(s):
    if not s:
        return ""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return s.strip()

def duree_vers_min(d):
    d = (d or "").strip()
    m = re.match(r"^(\d+):(\d+)$", d)
    if m:
        return int(m.group(1)) * 60 + int(m.group(2))
    return None

def fnum(s):
    s = (s or "").strip().replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None

# ---- Charger IMDb ----
imdb = []
with open(FICH_IMDB, encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        if (r.get("Title Type") or "").strip() not in ("Film", "Movie"):
            continue
        imdb.append({
            "const": r["Const"].strip(),
            "titre": (r.get("Title") or "").strip(),
            "titre_vo": (r.get("Original Title") or "").strip(),
            "year": (r.get("Year") or "").strip(),
            "runtime": (r.get("Runtime (mins)") or "").strip(),
            "rating": (r.get("IMDb Rating") or "").strip(),
            "realis": (r.get("Directors") or "").strip(),
        })
print(f"IMDb : {len(imdb)} films")

# ---- Charger sheet ----
with open(FICH_SHEET, encoding="utf-8") as f:
    rows = list(csv.reader(f))
entete = [h.strip() for h in rows[0]]
idx = {h: i for i, h in enumerate(entete)}
films = []
for r in rows[1:]:
    if len(r) < len(entete) or not (r[idx["reference"]] or "").strip():
        continue
    films.append(r)
print(f"Sheet : {len(films)} films")

# ---- Index de correspondance ----
index = {}
for r in films:
    ref = r[idx["reference"]].strip()
    titre = r[idx["FILMS"]].strip()
    vo = (r[idx["Titre original"]] or "").strip()
    annee = (r[idx["Année"]] or "").strip()
    for key in [(norm(titre), annee), (norm(vo), annee)]:
        if key[0]:
            index.setdefault(key, ref)

index_annee = {}
for r in films:
    a = (r[idx["Année"]] or "").strip()
    if a.isdigit():
        index_annee.setdefault(int(a), set()).add(r[idx["reference"]].strip())

def trouver(it):
    y = it["year"]
    for dy in (0, -1, 1, 2):
        for t in (it["titre"], it["titre_vo"]):
            ref = index.get((norm(t), str(int(y) + dy) if y.isdigit() else y))
            if ref:
                return ref, dy
    # Repli flou : meilleurs candidats même année (+/-1), similitude de mots >= 0,55
    if not y.isdigit():
        return None, None
    yc = int(y)
    cands = set()
    for dy in (0, -1, 1):
        cands.update(index_annee.get(yc + dy, []))
    nt = [set(norm(it["titre"]).split()), set(norm(it["titre_vo"]).split())]
    nt = [t for t in nt if t]
    best, best_s = None, 0.0
    for ref in cands:
        r = film_par_ref[ref]
        ts = [set(norm(r[idx["FILMS"]]).split()), set(norm(r[idx["Titre original"]]).split())]
        ts = [t for t in ts if t]
        for a in nt:
            for b in ts:
                s = len(a & b) / len(a | b) if a | b else 0.0
                # inclusion stricte avec >=2 mots communs (ex. "Aliens 2 le retour" / "Aliens le retour")
                if (a <= b or b <= a) and len(a & b) >= 2 and a != b:
                    s = max(s, 0.75)
                if s > best_s:
                    best, best_s = ref, s
    return (best, None) if best_s >= 0.7 else (None, None)

def noms_egaux(a, b):
    """Tolère l'ordre des tokens, les initiales (J.A. = Juan Antonio) et les accents."""
    ta, tb = a.split(), b.split()
    if not ta or not tb:
        return False
    if ta == tb:
        return True
    # intersection de tokens multi-lettres présents dans les deux noms (>=2 tokens de part et d'autre)
    communs = [t for t in set(ta) & set(tb) if len(t) > 1]
    if communs and len(ta) >= 2 and len(tb) >= 2:
        return True
    return False

def reals_en_commun(reals_tab, reals_imdb):
    for a in reals_tab:
        for b in reals_imdb:
            if noms_egaux(a, b):
                return True
    return False

# ---- Comparaison ----
resultats = []
matched = 0
non_trouves = 0
non_trouves_liste = []
film_par_ref = {r[idx["reference"]].strip(): r for r in films}
for it in imdb:
    ref, dy = trouver(it)
    if not ref:
        non_trouves += 1
        non_trouves_liste.append(it)
        continue
    matched += 1
    r = film_par_ref[ref]
    ecarts = []
    # Année : +/-1 = convention année France, pas une erreur. Flag si |diff| >= 2
    an_tab = (r[idx["Année"]] or "").strip()
    if it["year"] and an_tab and it["year"].isdigit() and an_tab.isdigit():
        if abs(int(it["year"]) - int(an_tab)) >= 2:
            ecarts.append(f"ANNEE tab={an_tab} imdb={it['year']}")
    # Réalisateur
    real_tab = (r[idx["Réalisateur"]] or "").strip()
    reals_tab = {norm_nom(x) for x in re.split(r",| et ", real_tab) if x.strip()}
    reals_imdb = {norm_nom(x) for x in re.split(r",", it["realis"]) if x.strip()}
    if reals_tab and reals_imdb and not reals_en_commun(reals_tab, reals_imdb):
        ecarts.append(f"REAL tab={real_tab} imdb={it['realis']}")
    # Durée : seuil 6 min (en dessous = variations de montage/arrondi)
    d_tab = duree_vers_min(r[idx["Durée"]])
    d_imdb = int(it["runtime"]) if it["runtime"].isdigit() else None
    if d_tab and d_imdb and abs(d_tab - d_imdb) > 5:
        ecarts.append(f"DUREE tab={r[idx['Durée']]} imdb={d_imdb}min")
    # Note : tolérance 1.5 (arrondi /20 + dérive des notes IMDb dans le temps)
    n_tab = fnum(r[idx["Note_IMDB"]])
    n_imdb = fnum(it["rating"])
    if n_tab is not None and n_imdb is not None and abs(n_tab - n_imdb * 2) > 1.5:
        ecarts.append(f"NOTE tab={n_tab} imdb={n_imdb}/10")
    if ecarts:
        if dy is not None and abs(dy) >= 2:
            ecarts.append(f"PAIRE DOUTEUSE (titre homonyme, annee IMDb decalée de {dy})")
        resultats.append({
            "reference": ref, "FILMS": r[idx["FILMS"]].strip(),
            "titre_imdb": it["titre"], "const_imdb": it["const"],
            "NB_ECARTS": len(ecarts), "DETAIL": " | ".join(ecarts),
        })

resultats.sort(key=lambda x: -x["NB_ECARTS"])
with open(FICH_OUT, "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["reference", "FILMS", "titre_imdb", "const_imdb", "NB_ECARTS", "DETAIL"])
    w.writeheader()
    w.writerows(resultats)

# Listes par catégorie (un film peut figurer dans plusieurs)
def ecrire(nom, champ, titre_cols, lignes, entetes):
    with open(nom, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(entetes)
        w.writerows(lignes)
    print(f"{nom} : {len(lignes)} lignes")

ecrire("imdb_realisateurs.csv", "REAL", None,
       [[r["reference"], r["FILMS"], r["DETAIL"]] for r in resultats if "REAL" in r["DETAIL"]],
       ["reference", "FILMS", "DETAIL"])
ecrire("imdb_durees.csv", "DUREE", None,
       [[r["reference"], r["FILMS"], r["DETAIL"]] for r in resultats if "DUREE" in r["DETAIL"]],
       ["reference", "FILMS", "DETAIL"])
ecrire("imdb_annees.csv", "ANNEE", None,
       [[r["reference"], r["FILMS"], r["DETAIL"]] for r in resultats if "ANNEE" in r["DETAIL"]],
       ["reference", "FILMS", "DETAIL"])
ecrire("imdb_non_trouves.csv", None, None,
       [[it["titre"], it["titre_vo"], it["year"], it["realis"], it["runtime"], it["rating"], it["const"]]
        for it in non_trouves_liste],
       ["Titre IMDb", "Titre original", "Année", "Réalisateur(s)", "Durée (min)", "Note IMDb", "ID IMDb"])

from collections import Counter
c = Counter(x["NB_ECARTS"] for x in resultats)
print(f"Apparies : {matched} | non trouves dans le sheet : {non_trouves}")
print(f"Films avec ecarts : {len(resultats)}")
print("Repartition :", dict(sorted(c.items(), reverse=True)))
types = Counter(x["DETAIL"].split(" ")[0] for x in resultats for _ in [0])
for x in resultats:
    for e in x["DETAIL"].split(" | "):
        types[e.split(" ")[0]] += 1
print("Par type d'ecart :", dict(types))
