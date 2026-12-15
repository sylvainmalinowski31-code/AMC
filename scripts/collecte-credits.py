# -*- coding: utf-8 -*-
# Collecte des credits TMDB (realisateur, casting 5, compositeur) pour toutes
# les lignes avec id TMDB. Checkpoint : data/credits-ckpt.json
# {ligne: {real, acteurs, compositeur, annee_tmdb}}
import csv, json, os, time
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
CKPT = 'data/credits-ckpt.json'

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-credits/1.0"})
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
    d = appel(f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&language=fr-FR&append_to_response=credits")
    time.sleep(0.12)
    if not d:
        ckpt[l] = {'erreur': True}
    else:
        cr = d.get('credits') or {}
        real = ', '.join(c['name'] for c in cr.get('crew', []) if c.get('job') == 'Director')
        acteurs = ', '.join(c['name'] for c in (cr.get('cast') or [])[:5])
        comp = [c['name'] for c in cr.get('crew', []) if c.get('job') in ('Original Music Composer', 'Music')]
        # dedoublonne en gardant l'ordre
        vu = set(); comp = [x for x in comp if not (x in vu or vu.add(x))]
        ckpt[l] = {'real': real, 'acteurs': acteurs, 'compositeur': ', '.join(comp[:2]),
                   'annee': (d.get('release_date') or '')[:4]}
    n += 1
    if n % 200 == 0:
        json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'), ensure_ascii=False)
        print(f'  {len(ckpt)}/{len(tmdb)}...')

json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'), ensure_ascii=False)
print('termine :', len(ckpt), '->', CKPT)
