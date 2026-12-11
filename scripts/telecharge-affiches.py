# -*- coding: utf-8 -*-
# Télécharge les affiches (w500) des films du site AMC dans le dossier Affiches/.
# Source : scripts/tmdb-cache.json (clé = référence) + public/data/films.json.
# Fichiers nommés par référence : F1892ANI0001.jpg. Reprise automatique :
# les fichiers déjà présents (taille > 1 Ko) ne sont pas retéléchargés.
# Usage : PYTHONIOENCODING=utf-8 python scripts/telecharge-affiches.py

import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError

TAILLE = "w500"
DOSSIER = "Affiches"
CACHE = "scripts/tmdb-cache.json"
FILMS = "public/data/films.json"
PARALLELE = 10

os.makedirs(DOSSIER, exist_ok=True)
cache = json.load(open(CACHE, encoding="utf-8"))
films = json.load(open(FILMS, encoding="utf-8"))
taches = []
for f in films:
    ref = f.get("reference")
    aff = cache.get(ref, {}).get("affiche")
    if not aff:
        continue
    dest = os.path.join(DOSSIER, ref + ".jpg")
    if os.path.exists(dest) and os.path.getsize(dest) > 1024:
        continue
    taches.append((ref, f"https://image.tmdb.org/t/p/{TAILLE}{aff}"))

print(f"{len(taches)} affiches à télécharger", flush=True)
if not taches:
    sys.exit(0)

faits = [0]
echecs = []
verrou_exec = __import__("threading").Lock()

def telecharger(t):
    ref, url = t
    dest = os.path.join(DOSSIER, ref + ".jpg")
    for essai in range(3):
        try:
            req = Request(url, headers={"User-Agent": "AMC-affiches/1.0"})
            data = urlopen(req, timeout=30).read()
            if len(data) < 1024:
                raise ValueError("trop petit")
            with open(dest + ".tmp", "wb") as fh:
                fh.write(data)
            os.replace(dest + ".tmp", dest)
            with verrou_exec:
                faits[0] += 1
                if faits[0] % 500 == 0:
                    print(f"{faits[0]}/{len(taches)}", flush=True)
            return
        except Exception:
            time.sleep(1 + essai)
    with verrou_exec:
        echecs.append(ref)

debut = time.time()
with ThreadPoolExecutor(PARALLELE) as ex:
    list(ex.map(telecharger, taches))

print(f"Terminé : {faits[0]} téléchargées, {len(echecs)} échecs, "
      f"{(time.time() - debut) / 60:.1f} min", flush=True)
if echecs:
    with open("scripts/affiches-echecs.json", "w", encoding="utf-8") as fh:
        json.dump(echecs, fh)
    print("Échecs listés dans scripts/affiches-echecs.json", flush=True)
