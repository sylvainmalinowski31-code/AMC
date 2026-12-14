# -*- coding: utf-8 -*-
# Verifie la colonne Note_IMDB (I) des lignes 10608-10702 contre l'export IMDb
# (imdb_films_vus.csv). Regle : note sheet = arrondi(note IMDb x 2).
import csv, re, unicodedata

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

notes = {}
for r in csv.DictReader(open('imdb_films_vus.csv', encoding='utf-8-sig')):
    try:
        note = round(float(r.get('IMDb Rating')) * 2)
    except (TypeError, ValueError):
        continue
    y = (r.get('Year') or '').strip()
    notes.setdefault((norm(r.get('Title')), y), note)
    notes.setdefault((norm(r.get('Original Title')), y), note)

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
i_note, i_titre, i_an = ix['Note_IMDB'], ix['FILMS'], ix['Année']

ok = ecart = absent = 0
for n in range(10608, min(10703, len(rows)) + 1):
    r = rows[n - 1]
    titre = (r[i_titre] or '').strip()
    if not titre:
        continue
    annee = (r[i_an] or '').strip()
    ref = notes.get((norm(titre), annee))
    if ref is None:
        ref = notes.get((norm(titre), ''))
    if ref is None:
        absent += 1
        print(f"L{n} {titre} ({annee}) : pas de note dans l'export IMDb")
        continue
    try:
        tab = round(float(str(r[i_note]).replace(',', '.')))
    except (TypeError, ValueError):
        tab = None
    if tab == ref:
        ok += 1
    else:
        ecart += 1
        print(f"L{n} {titre} ({annee}) : sheet={tab} -> IMDb={ref}")

print(f"\nBilan : {ok} conformes, {ecart} ecarts, {absent} absentes de l'export")
