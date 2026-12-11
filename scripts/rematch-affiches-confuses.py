# -*- coding: utf-8 -*-
# Rematch des films dont l'affiche appartenait à un autre film (confusion de
# recherche TMDB). Pour chaque référence : nouvelle recherche TMDB (titre FR puis
# titre original, sans forcer l'année), score = titre + proximité d'année,
# mise à jour du cache, retéléchargement de l'affiche w500 dans Affiches/.
# Sortie : affiches_rematch_resultat.csv + liste des cas manuels.
# Usage : PYTHONIOENCODING=utf-8 python scripts/rematch-affiches-confuses.py

import csv, json, os, re, time, unicodedata
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
TAILLE = "w500"
FILMS = "public/data/films.json"
CACHE_F = "scripts/tmdb-cache.json"

CIBLES = [
    "F1982A-A0001", "F2011F-F0011", "F1982H-T0001", "F1983DRA0034", "F1983COM0014",
    "F1997C-D0009", "F2008H-T0005", "F2009F-F0012", "F1972DRA0029", "F2016A-A0008",
    "F2018WES0002", "F2019DRA0050", "F2019DRA0059", "F2022COM0029", "F2023DRA0038",
    "F2023H-T0001", "F2024COM0008", "F2024DRA0034", "F2025DRA0009", "F2014DRA0033",
    "F2015C-D0002", "F2015H-T0012", "F2018F-F0019", "F2018COM0033", "F2012DRA0041",
    "F2013H-T0004", "F2021ANI0013", "F1928DRA0014", "F1929DRA0007", "F1958DRA0011",
    "F1924F-F0005", "F1959DRA0016", "F2014A-A0028", "F1922DRA0012",
    "F1913DRA0014", "F1914COM0007",
]

def normaliser(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-rematch/1.0"})
    for essai in range(3):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

def chercher(query):
    return (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&query="
                  + urllib.parse.quote(query)) or {}).get("results", [])

import urllib.parse

films = {f["reference"]: f for f in json.load(open(FILMS, encoding="utf-8"))}
cache = json.load(open(CACHE_F, encoding="utf-8"))

lignes = []
manuels = []
for ref in CIBLES:
    f = films.get(ref)
    if not f:
        continue
    titre = (f.get("FILMS") or "").strip()
    annee = str(f.get("Année") or "").strip()
    vo = (f.get("Titre original") or "").strip()
    ancien_id = (cache.get(ref) or {}).get("tmdb")

    resultats = []
    vus = set()
    for q in [titre, vo] if vo and vo != titre else [titre]:
        for r in chercher(q):
            if r["id"] in vus:
                continue
            vus.add(r["id"])
            resultats.append(r)
        time.sleep(0.2)

    n_titre = normaliser(titre)
    n_vo = normaliser(vo)
    meilleure, meilleur_score = None, 0.0
    for r in resultats:
        n_r = normaliser(r.get("title") or "")
        n_rvo = normaliser(r.get("original_title") or "")
        score = 0.0
        if n_r == n_titre or (n_vo and n_rvo == n_vo):
            score = 100.0
        elif n_rvo == n_titre or (n_vo and n_r == n_vo):
            score = 95.0
        else:
            ta, tb = set(n_titre.split()), set(n_r.split()) | set(n_rvo.split())
            if ta and tb:
                j = len(ta & tb) / len(ta | tb)
                if j >= 0.5:
                    score = 40 + j * 30
        if score <= 0:
            continue
        an_tmdb = int((r.get("release_date") or "0")[:4] or 0)
        if an_tmdb and annee.isdigit():
            d = an_tmdb - int(annee)
            if d > 1:            # sortie TMDB trop tardive vs année France : suspect
                score -= min(abs(d), 12) * 3
            elif d < -4:
                score -= min(abs(d), 12) * 1
        if score > meilleur_score:
            meilleure, meilleur_score = r, score

    if not meilleure or meilleur_score < 55:
        manuels.append(ref)
        lignes.append([ref, titre, annee, ancien_id, "", "MANUEL - aucun match sûr", meilleur_score])
        print(f"MANUEL {ref} {titre}", flush=True)
        continue

    mid = meilleure["id"]
    detail = appel(f"https://api.themoviedb.org/3/movie/{mid}?api_key={KEY}&language=fr-FR") or {}
    cache[ref] = {
        "t": titre, "y": annee, "tmdb": mid,
        "affiche": meilleure.get("poster_path"),
        "bande": meilleure.get("backdrop_path"),
        "synopsis": (meilleure.get("overview") or "").strip() or None,
        "note_tmdb": meilleure.get("vote_average") or None,
    }
    chg = "CHANGEMENT" if mid != ancien_id else "CONFIRME"
    # retélécharger l'affiche
    dest = os.path.join("Affiches", ref + ".jpg")
    if cache[ref]["affiche"]:
        try:
            os.remove(dest)
        except FileNotFoundError:
            pass
        data = urlopen(Request(f"https://image.tmdb.org/t/p/{TAILLE}{cache[ref]['affiche']}",
                               headers={"User-Agent": "AMC-rematch/1.0"}), timeout=30).read()
        with open(dest + ".tmp", "wb") as fh:
            fh.write(data)
        os.replace(dest + ".tmp", dest)
    else:
        try:
            os.remove(dest)
        except FileNotFoundError:
            pass
    lignes.append([ref, titre, annee, ancien_id, mid, chg, meilleur_score])
    print(f"{chg} {ref} {titre} -> TMDB {mid} {meilleure.get('title')} ({(meilleure.get('release_date') or '')[:4]}) score={meilleur_score:.0f}", flush=True)
    time.sleep(0.2)

json.dump(cache, open(CACHE_F, "w", encoding="utf-8"), ensure_ascii=False)
with open("affiches_rematch_resultat.csv", "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh, delimiter=";")
    w.writerow(["reference", "FILMS", "Annee", "tmdb_avant", "tmdb_apres", "verdict", "score"])
    w.writerows(lignes)
print(f"\n{len(lignes)} traites, {len(manuels)} manuels : {manuels}", flush=True)
