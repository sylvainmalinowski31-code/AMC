# -*- coding: utf-8 -*-
# Recupere les ids IMDb (external_ids) des films des 711 corrections non-latines.
# Sortie : data/imdb-ids-non-latins.json {ligne: tt}
import csv, json, os, time
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
tmdb = liens['tmdb']
corr = list(csv.DictReader(open('data/corrections-am-non-latins.csv', encoding='utf-8')))

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-romanise/1.0"})
    for essai in range(4):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(2 + essai)
    return None

out = {}
if os.path.exists('data/imdb-ids-non-latins.json'):
    out = json.load(open('data/imdb-ids-non-latins.json', encoding='utf-8'))

for k, c in enumerate(corr):
    l = c['ligne']
    if l in out:
        continue
    tid = tmdb.get(l)
    if not tid:
        out[l] = None
        continue
    d = appel(f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&append_to_response=external_ids")
    time.sleep(0.12)
    out[l] = ((d or {}).get('external_ids') or {}).get('imdb_id')
    if k % 100 == 0:
        json.dump(out, open('data/imdb-ids-non-latins.json', 'w', encoding='utf-8'))
        print(f'  {k}/{len(corr)}...')

json.dump(out, open('data/imdb-ids-non-latins.json', 'w', encoding='utf-8'))
n_ok = sum(1 for v in out.values() if v)
print('termine :', n_ok, 'ids IMDb sur', len(corr))
