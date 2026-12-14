# -*- coding: utf-8 -*-
# Rattrapage v2 des echecs TMDB restants (data/liens-tmdb-echecs.csv).
# Nettoie les titres (annees en suffixe, alternatives entre parentheses),
# essaie plusieurs requetes (AM, alternative AM, B, AM tronque), seuil strict.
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

def nettoie(t):
    t = t.strip()
    t = re.sub(r'\(([^)]*)\)', ' ', t)          # retire les parentheses
    t = re.sub(r'\b(19|20)\d{2}\b', ' ', t)      # retire les annees isolees
    return re.sub(r'\s+', ' ', t).strip(' -,:')

def variantes(am, b):
    """couples (texte_recherche, reference_norm) essayes dans l'ordre."""
    v = []
    if am:
        alt = re.findall(r'\(([^)]*)\)', am)
        principal = nettoie(am)
        if principal:
            v.append((principal, norm(principal)))
        for a in alt:
            a = a.strip()
            if a and not re.match(r'^(19|20)\d{2}$', a):
                v.append((a, norm(a)))
                if len(a.split()) > 2:
                    v.append((nettoie(a), norm(nettoie(a))))
    if b:
        p = nettoie(b)
        if p:
            v.append((p, norm(p)))
    # troncatures (requetes trop longues -> vide)
    extra = []
    for q, ref in v:
        mots = q.split()
        for n in (3, 2):
            if len(mots) > n:
                extra.append((' '.join(mots[:n]), ref))
    return v + extra

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))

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

def annee_ok(x, annee):
    an = int((x.get('release_date') or '0')[:4] or 0)
    return not (annee.isdigit() and an) or abs(an - int(annee)) <= 2

def matche(queries, annee):
    for q, ref in queries:
        p = urllib.parse.urlencode({'query': q, **({'year': annee} if annee.isdigit() else {})})
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        time.sleep(0.13)
        for x in lst:
            if norm(x.get('title') or '') == ref or norm(x.get('original_title') or '') == ref:
                if annee_ok(x, annee):
                    return x
        # jaccard eleve en secours sur la meme requete
        best, best_j = None, 0.0
        for x in lst:
            ta = set(ref.split()); tb = set((norm(x.get('title') or '') + ' ' + norm(x.get('original_title') or '')).split())
            if ta and tb:
                j = len(ta & tb) / len(ta | tb)
                if j > best_j and j >= 0.6 and annee_ok(x, annee):
                    best, best_j = x, j
        if best:
            return best
    return None

trouves, echoues = {}, []
echecs = list(csv.DictReader(open('data/liens-tmdb-echecs.csv', encoding='utf-8')))
for k, e in enumerate(echecs):
    l = e['ligne']
    r = rows[int(l) - 1]
    b = (r[iB] or '').strip(); am = (r[iAM] or '').strip(); annee = (r[iAn] or '').strip()
    x = matche(variantes(am, b), annee)
    if x:
        trouves[l] = x['id']
        if str(x['id']) in m_alloc:
            liens.setdefault('allocine', {})[l] = m_alloc[str(x['id'])]
        print(f"  OK L{l} {b} ({annee}) -> {x['id']} '{x.get('title')}' / '{x.get('original_title')}'")
    else:
        echoues.append((l, b, annee))
    if k % 40 == 0:
        print(f'  ...{k}/{len(echecs)}')

print(f'rattrapes : {len(trouves)} / {len(echecs)} ; restants : {len(echoues)}')
for l, b, annee in echoues:
    print(f'  L{l} {b} ({annee})')

liens['tmdb'].update(trouves)
with open('data/liens-refs.json', 'w', encoding='utf-8') as f:
    json.dump(liens, f, ensure_ascii=False, separators=(',', ':'))
with open('data/liens-tmdb-echecs.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'annee'])
    for l, b, annee in echoues:
        w.writerow([l, b, annee])
print('Merge : data/liens-refs.json mis a jour')
