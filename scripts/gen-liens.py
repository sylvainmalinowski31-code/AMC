# -*- coding: utf-8 -*-
# Genere data/liens-refs.json : pour chaque ligne du sheet, l'id TMDB (cache,
# complete par recherche API) et l'id IMDb (export imdb_films_vus.csv).
# Puis un petit Apps Script lira ce JSON pour remplir les colonnes AP et AQ.
import csv, json, re, time, unicodedata, urllib.parse, os
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-liens/1.0"})
    for essai in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
i_ref, i_titre, i_an = ix['reference'], ix['FILMS'], ix['Année']

cache = json.load(open('scripts/tmdb-cache.json', encoding='utf-8'))

# --- TMDB : cache d'abord, recherche API pour les manquants ---
tmdb = {}
a_chercher = []
for i in range(1, len(rows)):
    r = rows[i]
    ref = (r[i_ref] or '').strip()
    if not ref.startswith('F'):
        continue
    e = cache.get(ref)
    if e and not e.get('echec') and e.get('tmdb'):
        tmdb[i + 1] = e['tmdb']
    else:
        a_chercher.append((i + 1, (r[i_titre] or '').strip(), (r[i_an] or '').strip()))

print(f"{len(tmdb)} refs TMDB depuis le cache, {len(a_chercher)} a chercher via API")

def chercher_tmdb(titre, annee):
    nt = norm(titre); ta = set(nt.split())
    resultats, ids = [], set()
    for kw in ([{'query': titre, 'year': annee}] if annee.isdigit() else []) + [{'query': titre}]:
        p = urllib.parse.urlencode(kw)
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        for x in lst:
            if x['id'] not in ids:
                ids.add(x['id']); resultats.append(x)
        time.sleep(0.12)
    best, best_s, best_pop = None, 0.0, -1.0
    for x in resultats:
        nr = norm(x.get('title') or ''); nrvo = norm(x.get('original_title') or '')
        tb = set(nr.split()) | set(nrvo.split())
        s = 0.0
        if nr == nt or nrvo == nt:
            s = 100.0
        elif ta and tb and (ta <= tb or tb <= ta) and (ta & tb):
            s = 85.0
        elif ta and tb:
            j = len(ta & tb) / len(ta | tb)
            if j >= 0.5:
                s = 55 + j * 20
        an = int((x.get('release_date') or '0')[:4] or 0)
        if an and annee.isdigit():
            d0 = an - int(annee)
            if d0 > 1:
                s -= min(abs(d0), 12) * 3
            elif d0 < -4:
                s -= min(abs(d0), 12) * 2
        pop = float(x.get('popularity') or 0)
        if s > best_s or (s == best_s and s > 0 and pop > best_pop):
            best, best_s, best_pop = x, s, pop
    return best['id'] if best and best_s >= 55 else None

echecs = []
for k, (ligne, titre, annee) in enumerate(a_chercher):
    tid = chercher_tmdb(titre, annee) if titre else None
    if tid:
        tmdb[ligne] = tid
    else:
        echecs.append((ligne, titre, annee))
    if k % 100 == 0:
        print(f"  {k}/{len(a_chercher)}...")

# --- IMDb : export, exact puis fuzzy ---
imdb_export = []
for r in csv.DictReader(open('imdb_films_vus.csv', encoding='utf-8-sig')):
    c = (r.get('Const') or '').strip()
    if not c:
        continue
    imdb_export.append((norm(r.get('Title')), norm(r.get('Original Title')),
                        (r.get('Year') or '').strip(), c))

def chercher_imdb(titre, annee):
    nt = norm(titre)
    ta = {t for t in nt.split() if len(t) > 1} or set(nt.split())
    for ntt, nto, y, c in imdb_export:
        if (ntt == nt or nto == nt) and (not y or y == annee):
            return c
    best, best_s = None, 0.0
    for ntt, nto, y, c in imdb_export:
        tb = {t for t in (set(ntt.split()) | set(nto.split())) if len(t) > 1}
        if not ta or not tb:
            continue
        j = len(ta & tb) / len(ta | tb)
        if j > best_s and (not y or not annee.isdigit() or abs(int(y or 0) - int(annee)) <= 1):
            best, best_s = c, j
    return best if best_s >= 0.6 else None

imdb = {}
sans_imdb = 0
for i in range(1, len(rows)):
    r = rows[i]
    titre = (r[i_titre] or '').strip()
    if not titre:
        continue
    c = chercher_imdb(titre, (r[i_an] or '').strip())
    if c:
        imdb[i + 1] = c
    else:
        sans_imdb += 1

print(f"TMDB : {len(tmdb)} liens ({len(echecs)} echecs) ; IMDb : {len(imdb)} liens, {sans_imdb} sans")

os.makedirs('data', exist_ok=True)
with open('data/liens-refs.json', 'w', encoding='utf-8') as f:
    json.dump({'tmdb': tmdb, 'imdb': imdb}, f, ensure_ascii=False, separators=(',', ':'))

with open('data/liens-tmdb-echecs.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'annee'])
    for e in echecs: w.writerow(e)
print("Ecrit : data/liens-refs.json + data/liens-tmdb-echecs.csv")
