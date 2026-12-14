# -*- coding: utf-8 -*-
# Rattrape les echecs TMDB (data/liens-tmdb-echecs.csv) :
#   1. id IMDb connu -> /find/{imdb}?external_source=imdb_id
#   2. titre original AM (colonne 39) -> recherche TMDB, score sur AM d'abord
# Merge dans data/liens-refs.json (+ Allocine via mapping Wikidata).
import csv, json, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-rattrapage/1.0"})
    for essai in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
imdb_ids = liens.get('imdb', {})

# mapping Wikidata TMDB -> Allocine (XML)
def parse_wd(fich, champ):
    m = {}
    d = open(fich, encoding='utf-8').read()
    for bloc in re.findall(r'<result>(.*?)</result>', d, re.S):
        b = re.search(rf"<binding name='{champ}'>\s*<literal>([^<]*)</literal>", bloc)
        a = re.search(r"<binding name='ac'>\s*<literal>([^<]*)</literal>", bloc)
        if b and a:
            m.setdefault(b.group(1).strip(), a.group(1).strip())
    return m

m_alloc = parse_wd('data/wd_tmdb_allocine.csv', 'tmdb')

def score(x, ref_norms, annee):
    nr = norm(x.get('title') or ''); nrvo = norm(x.get('original_title') or '')
    tb = set(nr.split()) | set(nrvo.split())
    s = 0.0
    for ref in ref_norms:
        if nr == ref or nrvo == ref:
            return 200.0, x
        ta = set(ref.split())
        if ta and tb and (ta <= tb or tb <= ta) and (ta & tb):
            s = max(s, 90.0)
        elif ta and tb:
            j = len(ta & tb) / len(ta | tb)
            if j >= 0.5:
                s = max(s, 55 + j * 20)
    an = int((x.get('release_date') or '0')[:4] or 0)
    if an and annee.isdigit():
        d0 = an - int(annee)
        if d0 > 1:
            s -= min(abs(d0), 12) * 3
        elif d0 < -4:
            s -= min(abs(d0), 12) * 2
    return s, x

def matche(queries, ref_norms, annee):
    resultats, ids = [], set()
    for kw in queries:
        p = urllib.parse.urlencode(kw)
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        for x in lst:
            if x['id'] not in ids:
                ids.add(x['id']); resultats.append(x)
        time.sleep(0.13)
    best, best_s = None, 0.0
    for x in resultats:
        s, _ = score(x, ref_norms, annee)
        if s > best_s:
            best, best_s = x, s
    return best if best_s >= 85 else None

trouves, echoues = {}, []
echecs = list(csv.DictReader(open('data/liens-tmdb-echecs.csv', encoding='utf-8')))
for k, e in enumerate(echecs):
    l = e['ligne']
    r = rows[int(l) - 1]
    b = (r[iB] or '').strip(); am = (r[iAM] or '').strip(); annee = (r[iAn] or '').strip()
    tid = None
    # 1. find par id IMDb
    tt = imdb_ids.get(l)
    if tt:
        d = appel(f"https://api.themoviedb.org/3/find/{tt}?api_key={KEY}&external_source=imdb_id&language=fr-FR")
        time.sleep(0.13)
        lm = (d or {}).get('movie_results') or []
        if lm:
            tid = lm[0]['id']
    # 2. recherche par titre original AM puis B
    if not tid and am:
        refs = [norm(am)] + ([norm(b)] if b else [])
        queries = ([{'query': am, 'year': annee}] if annee.isdigit() else []) + [{'query': am}]
        tid = (matche(queries, refs, annee) or {}).get('id') if True else None
    if tid:
        trouves[l] = tid
        if tid in m_alloc:
            liens.setdefault('allocine', {})[l] = m_alloc[tid]
    else:
        echoues.append((l, b, am, annee))
    if k % 50 == 0:
        print(f'  {k}/{len(echecs)}...')

print(f'rattrapes : {len(trouves)} / {len(echecs)} ; restants : {len(echoues)}')
for l, b, am, annee in echoues:
    print(f'  L{l} {b} ({annee}) | AM: {am}')

liens['tmdb'].update(trouves)
with open('data/liens-refs.json', 'w', encoding='utf-8') as f:
    json.dump(liens, f, ensure_ascii=False, separators=(',', ':'))
with open('data/liens-tmdb-echecs.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'annee'])
    for l, b, am, annee in echoues:
        w.writerow([l, b, annee])
print('Merge : data/liens-refs.json mis a jour')
