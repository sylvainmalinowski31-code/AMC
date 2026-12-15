# -*- coding: utf-8 -*-
# Affiches apres re-appariement :
#   1. pour les lignes re-appariees (data/rematch-suspects.json) : met a jour
#      tmdb-cache.json (tmdb, t, y, affiche, bande) et retelcharge l'affiche.
#   2. pour toute ligne avec id TMDB mais sans affiche en cache ou sans fichier :
#      idem. Couvre les nouvelles lignes 10608+ et les anciens echecs rattrapes.
import csv, json, os, time
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
TAILLE = "w500"

def appel(url, binaire=False):
    req = Request(url, headers={"User-Agent": "AMC-affiches/1.0"})
    for essai in range(4):
        try:
            r = urlopen(req, timeout=30)
            return r.read() if binaire else json.load(r)
        except Exception:
            time.sleep(2 + essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
i_ref, iB, iAn = ix['reference'], ix['FILMS'], ix['Année']

liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
cache = json.load(open('scripts/tmdb-cache.json', encoding='utf-8'))
remplace = json.load(open('data/rematch-suspects.json', encoding='utf-8'))['remplaces']

def details(tid):
    return appel(f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&language=fr-FR&append_to_response=images&include_image_language=fr,null,en")

# lignes a traiter : re-appariees d'abord, puis toutes sans affiche
cibles = []
for l in sorted(remplace, key=int):
    cibles.append((l, True))
for l in liens['tmdb']:
    if l in remplace:
        continue
    i = int(l) - 1
    if i >= len(rows):
        continue
    ref = (rows[i][i_ref] or '').strip()
    e = cache.get(ref) or {}
    if not e.get('affiche') or not os.path.exists(os.path.join('Affiches', ref + '.jpg')):
        cibles.append((l, False))
print('lignes a traiter :', len(cibles))

faits, echecs, maj_cache = 0, [], 0
for k, (l, force) in enumerate(cibles):
    i = int(l) - 1
    if i >= len(rows):
        continue
    ref = (rows[i][i_ref] or '').strip()
    tid = liens['tmdb'].get(l)
    if not ref or not ref.startswith('F') or not tid:
        continue
    d = details(tid)
    time.sleep(0.12)
    if not d:
        echecs.append((ref, tid, 'details'))
        continue
    aff = ((d.get('images') or {}).get('posters') or [{}])[0].get('file_path') or d.get('poster_path')
    bande = ''
    backs = (d.get('images') or {}).get('backdrops') or []
    if backs:
        bande = backs[0].get('file_path', '')
    if not aff:
        echecs.append((ref, tid, 'pas d affiche'))
        continue
    e = cache.setdefault(ref, {})
    e.update({'t': d.get('title'), 'y': int((d.get('release_date') or '0')[:4] or 0) or e.get('y'),
              'tmdb': int(tid), 'affiche': aff, 'bande': bande or e.get('bande', '')})
    maj_cache += 1
    dest = os.path.join('Affiches', ref + '.jpg')
    img = appel(f"https://image.tmdb.org/t/p/{TAILLE}{aff}", binaire=True)
    if img and len(img) > 1024:
        with open(dest, 'wb') as f:
            f.write(img)
        faits += 1
    else:
        echecs.append((ref, tid, 'telechargement'))
    if k % 50 == 0:
        json.dump(cache, open('scripts/tmdb-cache.json', 'w', encoding='utf-8'), ensure_ascii=False)
        print(f'  {k}/{len(cibles)}... ({faits} affiches)')

json.dump(cache, open('scripts/tmdb-cache.json', 'w', encoding='utf-8'), ensure_ascii=False)
with open('data/affiches-rattrapage-echecs.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ref', 'tmdb', 'probleme'])
    for e in echecs:
        w.writerow(e)
print(f'termine : {faits} affiches telechargees, {maj_cache} entrees cache mises a jour, {len(echecs)} echecs')
