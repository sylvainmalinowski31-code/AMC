# -*- coding: utf-8 -*-
# Affiche le film TMDB apparié par verifie-nouvelles-lignes.py pour les lignes
# douteuses, pour validation manuelle.
import csv, json, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
OVERRIDES = {(10616, 'Voyages de Gulliver 2010'): 38745,
             (10625, 'Monty Python à Hollywood'): 11949,
             (10630, 'Hommes sans loi'): 80196,
             (10671, "Jodorowsky's Dune"): 191720}

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-verif/1.0"})
    for essai in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}

def match(n):
    r = rows[n - 1]
    titre = (r[ix['FILMS']] or '').strip()
    annee = (r[ix['Année']] or '').strip()
    if (n, titre) in OVERRIDES:
        return OVERRIDES[(n, titre)]
    resultats, ids = [], set()
    for kw in ({'year': annee} if annee.isdigit() else {}) | {}:
        pass
    queries = []
    if annee.isdigit():
        queries.append({'query': titre, 'year': annee})
    queries.append({'query': titre})
    for kw in queries:
        p = urllib.parse.urlencode(kw)
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        for x in lst:
            if x['id'] not in ids:
                ids.add(x['id']); resultats.append(x)
        time.sleep(0.15)
    nt = norm(titre); ta = set(nt.split())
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

CIBLES = [10609, 10612, 10613, 10616, 10625, 10626, 10627, 10629, 10630, 10638,
          10645, 10648, 10695, 10696]
for n in CIBLES:
    r = rows[n - 1]
    titre = (r[ix['FILMS']] or '').strip()
    annee = (r[ix['Année']] or '').strip()
    tid = match(n)
    if not tid:
        print(f"L{n} {titre} ({annee}) : PAS DE MATCH")
        continue
    d = appel(f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&language=fr-FR&append_to_response=credits,release_dates")
    time.sleep(0.15)
    pays = '/'.join(c.get('iso_3166_1', '') for c in (d.get('production_countries') or []))
    print(f"L{n} sheet='{titre}' ({annee}, ref {r[0]})  ->  TMDB {tid} '{d.get('title')}' / '{d.get('original_title')}'"
          f" {d.get('release_date', '')[:4]} {d.get('runtime')}min [{pays}] lang={d.get('original_language')}")
    for rd in (d.get('release_dates') or {}).get('results', []):
        if rd['iso_3166_1'] in ('FR', 'US', pays.split('/')[0]):
            for x in rd.get('release_dates', []):
                print(f"      {rd['iso_3166_1']} type{x.get('type')} {(x.get('release_date') or '')[:10]}")
