# -*- coding: utf-8 -*-
# Re-apparie les suspects (correlation B/AM vs TMDB < 0.45) :
# recherche TMDB par AM (nettoyee) puis B, annee +-2.
#   - candidat strictement meilleur -> remplacement automatique
#   - doute                         -> liste a verifier manuellement
# Sorties : data/rematch-suspects.json + data/rematch-suspects-a-verifier.csv
# Merge automatique dans data/liens-refs.json (tmdb + imdb via external_ids).
import csv, json, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-rematch/1.0"})
    for essai in range(4):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(2 + essai)
    return None

def nettoie(t):
    t = re.sub(r'\(([^)]*)\)', ' ', t)
    t = re.sub(r'\b(19|20)\d{2}\b', ' ', t)
    return re.sub(r'\s+', ' ', t).strip(' -,:')

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']
ref = json.load(open('data/titres-originaux.json', encoding='utf-8'))
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))

suspects = []
for l, d in ref.items():
    if d.get('erreur'):
        continue
    i = int(l) - 1
    if i >= len(rows):
        continue
    b = (rows[i][iB] or '').strip()
    am = (rows[i][iAM] or '').strip()
    if not b:
        continue
    tb = {t for t in (norm(b) + ' ' + norm(am)).split() if len(t) > 1}
    tt = {t for t in (norm(d.get('title') or '') + ' ' + norm(d.get('orig') or '')).split() if len(t) > 1}
    corr = len(tb & tt) / max(1, len(tb | tt))
    if corr < 0.45:
        suspects.append((int(l), l, b, am, (rows[i][iAn] or '').strip(), d.get('title'), d.get('orig')))
suspects.sort()
print('suspects a re-verifier :', len(suspects))

def annee_ok(x, annee):
    an = int((x.get('release_date') or '0')[:4] or 0)
    return not (annee.isdigit() and an) or abs(an - int(annee)) <= 2

def matche_strict(am, b, annee):
    """retourne (id, titre, orig) si correspondance exacte/nette, sinon None"""
    cibles = []
    amc = nettoie(am)
    bc = nettoie(b)
    if amc:
        cibles.append(norm(amc))
    if bc:
        cibles.append(norm(bc))
    queries = []
    for base in (amc, bc):
        if not base:
            continue
        if annee.isdigit():
            queries.append({'query': base, 'year': annee})
        queries.append({'query': base})
        mots = base.split()
        if len(mots) > 3:
            q = ' '.join(mots[:3])
            queries.append({'query': q, 'year': annee} if annee.isdigit() else {'query': q})
    for kw in queries:
        p = urllib.parse.urlencode(kw)
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        time.sleep(0.12)
        for x in lst:
            nrx, nrvox = norm(x.get('title') or ''), norm(x.get('original_title') or '')
            for c in cibles:
                if nrx == c or nrvox == c:
                    if annee_ok(x, annee):
                        return x
    return None

remplaces, a_verifier = {}, []
for k, (n, l, b, am, annee, anc_titre, anc_orig) in enumerate(suspects):
    x = matche_strict(am, b, annee)
    ancien_id = liens['tmdb'].get(l)
    if x and str(x['id']) != str(ancien_id):
        remplaces[l] = {'old_id': ancien_id, 'new_id': x['id'],
                        'new_title': x.get('title'), 'new_orig': x.get('original_title'),
                        'sheet_b': b, 'sheet_am': am}
        d2 = appel(f"https://api.themoviedb.org/3/movie/{x['id']}?api_key={KEY}&append_to_response=external_ids")
        time.sleep(0.12)
        imdb_id = ((d2 or {}).get('external_ids') or {}).get('imdb_id')
        if imdb_id:
            remplaces[l]['imdb_id'] = imdb_id
        print(f"  REMPLACE L{l} {b} : {ancien_id} -> {x['id']} '{x.get('title')}' / '{x.get('original_title')}'")
    elif x:
        print(f"  CONFIRME L{l} {b} (id {ancien_id})")
    else:
        a_verifier.append([l, b, am, annee, anc_titre, anc_orig, ancien_id])
        print(f"  A VERIFIER L{l} {b} ({annee})")
    if k % 40 == 0:
        print(f'  ...{k}/{len(suspects)}')
        json.dump({'remplaces': remplaces}, open('data/rematch-suspects.json', 'w', encoding='utf-8'), ensure_ascii=False)

json.dump({'remplaces': remplaces}, open('data/rematch-suspects.json', 'w', encoding='utf-8'), ensure_ascii=False)
with open('data/rematch-suspects-a-verifier.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f)
    w.writerow(['ligne', 'titre_fr', 'titre_original', 'annee', 'tmdb_actuel_titre', 'tmdb_actuel_orig', 'id_actuel'])
    for r in a_verifier:
        w.writerow(r)
print(f'remplaces : {len(remplaces)} ; a verifier : {len(a_verifier)}')

# merge dans liens-refs.json
for l, d in remplaces.items():
    liens['tmdb'][l] = str(d['new_id'])
    if d.get('imdb_id'):
        liens.setdefault('imdb', {})[l] = d['imdb_id']
json.dump(liens, open('data/liens-refs.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('liens-refs.json mis a jour')
