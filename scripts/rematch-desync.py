# -*- coding: utf-8 -*-
# Re-apparie au cache TMDB toutes les references dont le (titre, année) du sheet
# ne correspond plus au cache (refs recalculées après insertions de lignes).
# Scoré prudent : titre exact/jaccard >= 0.55 + pénalité d'année. Sinon -> manuel.
# Met à jour scripts/tmdb-cache.json, public/data/films.json et Affiches/*.jpg.
# Sortie : rematch-desync-resultat.csv
# Usage : PYTHONIOENCODING=utf-8 python scripts/rematch-desync.py

import csv, json, os, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"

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

def chercher(q):
    d = appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&query=" + urllib.parse.quote(q))
    return (d or {}).get("results", [])

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: h.index(c) for c in ['reference', 'FILMS', 'Année', 'Titre original']}
cache = json.load(open('scripts/tmdb-cache.json', encoding='utf-8'))
films = json.load(open('public/data/films.json', encoding='utf-8'))
films_par_ref = {f['reference']: f for f in films if f.get('reference')}

vus = set()
cibles = []
for r in rows[1:]:
    ref = (r[ix['reference']] or '').strip()
    if not ref or ref in vus:
        continue
    vus.add(ref)
    c = cache.get(ref)
    if not c or c.get('echec'):
        continue
    if c.get('t') != (r[ix['FILMS']] or '').strip() or str(c.get('y')) != (r[ix['Année']] or '').strip():
        cibles.append(r)
print(f"{len(cibles)} refs desynchronisees", flush=True)

lignes, manuels = [], []
for r in cibles:
    ref = r[ix['reference']].strip()
    titre = (r[ix['FILMS']] or '').strip()
    annee = (r[ix['Année']] or '').strip()
    vo = (r[ix['Titre original']] or '').strip()
    ancien = cache[ref].get('tmdb')

    resultats, vus_id = [], set()
    for q in ([titre, vo] if vo and vo != titre else [titre]):
        for x in chercher(q):
            if x['id'] not in vus_id:
                vus_id.add(x['id'])
                resultats.append(x)
        time.sleep(0.15)

    n_t, n_v = normaliser(titre), normaliser(vo)
    best, best_s = None, 0.0
    for x in resultats:
        n_r = normaliser(x.get('title') or '')
        n_rvo = normaliser(x.get('original_title') or '')
        s = 0.0
        if n_r == n_t or (n_v and n_rvo == n_v):
            s = 100.0
        elif n_rvo == n_t or (n_v and n_r == n_v):
            s = 95.0
        else:
            ta, tb = set(n_t.split()), set(n_r.split()) | set(n_rvo.split())
            if ta and tb:
                j = len(ta & tb) / len(ta | tb)
                if j >= 0.55:
                    s = 40 + j * 30
        if s <= 0:
            continue
        an = int((x.get('release_date') or '0')[:4] or 0)
        if an and annee.isdigit():
            d = an - int(annee)
            if d > 1:
                s -= min(abs(d), 12) * 3
            elif d < -4:
                s -= min(abs(d), 12)
        if s > best_s:
            best, best_s = x, s

    if not best or best_s < 55:
        manuels.append((ref, titre, annee))
        lignes.append([ref, titre, annee, ancien, '', 'MANUEL', round(best_s)])
        print(f"MANUEL {ref} {titre}", flush=True)
        continue

    mid = best['id']
    if mid == ancien:
        lignes.append([ref, titre, annee, ancien, mid, 'INCHANGE', round(best_s)])
        continue
    det = appel(f"https://api.themoviedb.org/3/movie/{mid}?api_key={KEY}&language=fr-FR") or {}
    cache[ref] = {'t': titre, 'y': annee, 'tmdb': mid,
                  'affiche': best.get('poster_path'), 'bande': best.get('backdrop_path'),
                  'synopsis': (best.get('overview') or '').strip() or None,
                  'note_tmdb': best.get('vote_average') or None}
    # poster local
    dest = os.path.join('Affiches', ref + '.jpg')
    if cache[ref]['affiche']:
        try: os.remove(dest)
        except FileNotFoundError: pass
        data = urlopen(Request(f"https://image.tmdb.org/t/p/w500{cache[ref]['affiche']}",
                               headers={"User-Agent": "AMC-rematch/1.0"}), timeout=30).read()
        with open(dest + '.tmp', 'wb') as fh: fh.write(data)
        os.replace(dest + '.tmp', dest)
    else:
        try: os.remove(dest)
        except FileNotFoundError: pass
    lignes.append([ref, titre, annee, ancien, mid, 'CHANGE', round(best_s)])
    print(f"CHANGE {ref} {titre} -> {mid} {best.get('title')}", flush=True)
    time.sleep(0.15)

json.dump(cache, open('scripts/tmdb-cache.json', 'w', encoding='utf-8'), ensure_ascii=False)

# propage vers films.json
n = 0
for f in films:
    c = cache.get(f.get('reference'))
    if not c or c.get('echec'):
        continue
    nouv = {'tmdb': c.get('tmdb'),
            'affiche': f"https://image.tmdb.org/t/p/w500{c['affiche']}" if c.get('affiche') else None,
            'bande': f"https://image.tmdb.org/t/p/w780{c['bande']}" if c.get('bande') else None,
            'synopsis': c.get('synopsis'), 'note_tmdb': c.get('note_tmdb')}
    if any(f.get(k) != v for k, v in nouv.items()):
        f.update(nouv); n += 1
json.dump(films, open('public/data/films.json', 'w', encoding='utf-8'), ensure_ascii=False)

with open('rematch-desync-resultat.csv', 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.writer(fh, delimiter=';')
    w.writerow(['reference', 'FILMS', 'Annee', 'tmdb_avant', 'tmdb_apres', 'verdict', 'score'])
    w.writerows(lignes)
print(f"\n{len(lignes)} traites, {sum(1 for l in lignes if l[5]=='CHANGE')} changes, {len(manuels)} manuels", flush=True)
print('Manuels:', manuels, flush=True)
