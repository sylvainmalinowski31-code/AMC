# -*- coding: utf-8 -*-
# Complete data/liens-refs.json avec les ids Allocine (colonne AR) :
# mapping Wikidata TMDB->Allocine (P4947/P1265) puis IMDb->Allocine (P345/P1265).
# Les fichiers wd_*.csv sont en realite du XML SPARQL (format=csv ignore) :
# on les parse en regex.
import csv, json, re

def parse_wd(fich, champ):
    m = {}
    d = open(fich, encoding='utf-8').read()
    for bloc in re.findall(r'<result>(.*?)</result>', d, re.S):
        b = re.search(rf"<binding name='{champ}'>\s*<literal>([^<]*)</literal>", bloc)
        a = re.search(r"<binding name='ac'>\s*<literal>([^<]*)</literal>", bloc)
        if b and a:
            m.setdefault(b.group(1).strip(), a.group(1).strip())
    return m

m_tmdb = parse_wd('data/wd_tmdb_allocine.csv', 'tmdb')
m_imdb = parse_wd('data/wd_imdb_allocine.csv', 'imdb')
print('mappings :', len(m_tmdb), 'tmdb,', len(m_imdb), 'imdb')

liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
tmdb = liens.get('tmdb', {})
imdb = liens.get('imdb', {})

allocine = {}
conflits = 0
lignes = sorted(set(list(tmdb.keys()) + list(imdb.keys())), key=lambda x: int(x))
for l in lignes:
    a = None
    t = tmdb.get(l)
    if t and str(t) in m_tmdb:
        a = m_tmdb[str(t)]
    i = imdb.get(l)
    if i and i in m_imdb:
        if a and m_imdb[i] != a:
            conflits += 1
        if not a:
            a = m_imdb[i]
    if a:
        allocine[l] = a

print(f'Allocine : {len(allocine)} liens sur {len(lignes)} lignes ({conflits} conflits tmdb/imdb)')
liens['allocine'] = allocine
with open('data/liens-refs.json', 'w', encoding='utf-8') as f:
    json.dump(liens, f, ensure_ascii=False, separators=(',', ':'))

# echecs pour info
with open('data/liens-allocine-echecs.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'annee'])
    rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
    h = rows[0]; ix = {c: n for n, c in enumerate(h)}
    for l in lignes:
        if l not in allocine:
            r = rows[int(l) - 1]
            w.writerow([l, r[ix['FILMS']], r[ix['Année']]])
print('Ecrit : data/liens-refs.json + data/liens-allocine-echecs.csv')
