# -*- coding: utf-8 -*-
# Détecte les confusions d'affiches : films différents partageant la même affiche
# ou le même ID TMDB. Interroge TMDB pour donner le titre réel de chaque ID.
# Sortie : affiches_confusions.csv
# Usage : PYTHONIOENCODING=utf-8 python scripts/verifie-affiches-confuses.py

import json, time, urllib.request
from collections import defaultdict

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
cache = json.load(open('scripts/tmdb-cache.json', encoding='utf-8'))
films = json.load(open('public/data/films.json', encoding='utf-8'))
refs_films = {f['reference'] for f in films if f.get('reference')}
titres = {f['reference']: (f.get('FILMS') or '', str(f.get('Année') or '')) for f in films}

par_affiche = defaultdict(list)
par_id = defaultdict(list)
for ref, c in cache.items():
    if ref not in refs_films or c.get('echec'):
        continue
    if c.get('affiche'):
        par_affiche[c['affiche']].append(ref)
    if c.get('tmdb'):
        par_id[c['tmdb']].append(ref)

groupes = {}
for aff, refs in par_affiche.items():
    if len(refs) > 1:
        groupes[frozenset(refs)] = {'affiche': aff, 'refs': refs}
for tid, refs in par_id.items():
    if len(refs) > 1:
        f = frozenset(refs)
        groupes.setdefault(f, {'affiche': None, 'refs': refs})

ids = sorted({c.get('tmdb') for g in groupes.values() for r in g['refs']
              if (c := cache.get(r)) and c.get('tmdb')})
titres_tmdb = {}
for tid in ids:
    try:
        d = json.load(urllib.request.urlopen(
            f"https://api.themoviedb.org/3/movie/{tid}?api_key={KEY}&language=fr-FR", timeout=15))
        titres_tmdb[tid] = f"{d.get('title')} ({(d.get('release_date') or '')[:4]})"
    except Exception:
        titres_tmdb[tid] = '?'
    time.sleep(0.15)

lignes = []
for g in sorted(groupes.values(), key=lambda g: g['refs'][0]):
    refs = sorted(g['refs'])
    tid = cache.get(refs[0], {}).get('tmdb')
    lignes.append({
        'refs': ' | '.join(f"{r} {titres.get(r, ('?',''))[0]} ({titres.get(r, ('','?'))[1]})" for r in refs),
        'tmdb_id': tid,
        'titre_tmdb_reel': titres_tmdb.get(tid, '?'),
        'affiche': g['affiche'] or '',
    })

with open('affiches_confusions.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = __import__('csv').DictWriter(f, fieldnames=['refs', 'tmdb_id', 'titre_tmdb_reel', 'affiche'], delimiter=';')
    w.writeheader()
    w.writerows(lignes)
print(f"{len(lignes)} groupes ecrits dans affiches_confusions.csv")
