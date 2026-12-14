# -*- coding: utf-8 -*-
# 2e tour des liens IMDb : pour chaque ligne sans id IMDb, recupere l'id via
# TMDB external_ids. Priorite aux lignes avec K ("J'ai") = 1.
# Checkpoint : data/imdb-ids-tour2.json. Merge final dans data/liens-refs.json.
import csv, json, os, time
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
CKPT = 'data/imdb-ids-tour2.json'

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-imdb-tour2/1.0"})
    for essai in range(4):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(2 + essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
tmdb = liens['tmdb']; imdb = liens.setdefault('imdb', {})
iK, iB = ix.get("J'ai"), ix['FILMS']

manquants = []
for i in range(1, len(rows)):
    l = str(i + 1)
    if l in imdb or l not in tmdb:
        continue
    if not (rows[i][iB] or '').strip():
        continue
    k1 = iK is not None and len(rows[i]) > iK and str(rows[i][iK]).strip() == '1'
    manquants.append((0 if k1 else 1, int(l), l))
manquants.sort()
print('a traiter :', len(manquants), '(K=1 d abord)')

ckpt = json.load(open(CKPT, encoding='utf-8')) if os.path.exists(CKPT) else {}
n = 0
for _, _, l in manquants:
    if l in ckpt:
        continue
    d = appel(f"https://api.themoviedb.org/3/movie/{tmdb[l]}?api_key={KEY}&append_to_response=external_ids")
    time.sleep(0.12)
    ckpt[l] = ((d or {}).get('external_ids') or {}).get('imdb_id')
    n += 1
    if n % 200 == 0:
        json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'))
        print(f'  {len(ckpt)}/{len(manquants)}...')

json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'))
nouv = {l: v for l, v in ckpt.items() if v}
imdb.update(nouv)
json.dump(liens, open('data/liens-refs.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('termine :', len(nouv), 'ids IMDb ajoutes ->', len(imdb), 'au total')
