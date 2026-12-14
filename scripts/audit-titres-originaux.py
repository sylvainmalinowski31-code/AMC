# -*- coding: utf-8 -*-
# Audit des titres originaux (colonne AM) contre TMDB pour tous les films
# apparies. Checkpoint JSON pour reprise. Sortie : data/titres-originaux.json
# {ligne: {tmdb_title, tmdb_orig}}
import csv, json, os, time
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
CKPT = 'data/titres-originaux-ckpt.json'
OUT = 'data/titres-originaux.json'

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-audit-titres/1.0"})
    for essai in range(4):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(2 + essai)
    return None

liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
tmdb = liens['tmdb']
ckpt = json.load(open(CKPT, encoding='utf-8')) if os.path.exists(CKPT) else {}
print('deja faits :', len(ckpt))

n = 0
for l, tid in sorted(tmdb.items(), key=lambda x: int(x[0])):
    if l in ckpt:
        continue
    d = appel(f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&language=fr-FR")
    time.sleep(0.12)
    if d:
        ckpt[l] = {'title': d.get('title'), 'orig': d.get('original_title')}
    else:
        ckpt[l] = {'erreur': True}
    n += 1
    if n % 200 == 0:
        json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'), ensure_ascii=False)
        print(f'  {len(ckpt)}/{len(tmdb)}...')

json.dump(ckpt, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('termine :', len(ckpt), '->', OUT)
