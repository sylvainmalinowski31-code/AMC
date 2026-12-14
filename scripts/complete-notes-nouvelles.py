# -*- coding: utf-8 -*-
# Complete la colonne Note_IMDB (I, col 9) des lignes 10608-10702 a partir de
# l'export IMDb : note sheet = arrondi(note IMDb x 2). Ne touche qu'aux cellules
# vides. Appariement titre+annee exact, puis fuzzy (tokens) en secours.
# Sortie : scripts/apps-script-notes-nouvelles.gs
import csv, re, unicodedata

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

notes = []   # (norm_title, norm_orig, year, note)
for r in csv.DictReader(open('imdb_films_vus.csv', encoding='utf-8-sig')):
    try:
        note = round(float(r.get('IMDb Rating')) * 2)
    except (TypeError, ValueError):
        continue
    notes.append((norm(r.get('Title')), norm(r.get('Original Title')),
                  (r.get('Year') or '').strip(), note))

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
i_note, i_titre, i_an = ix['Note_IMDB'], ix['FILMS'], ix['Année']

# Cas manuels (titre FR trop different de l'export IMDb)
OVERRIDES = {('Amour extra large', '2001'): 12}  # Shallow Hal (tt0256380), 6.0 x 2

def lookup(titre, annee):
    nt = norm(titre)
    if (titre, annee) in OVERRIDES:
        return OVERRIDES[(titre, annee)]
    for ntt, nto, y, note in notes:
        if (ntt == nt or nto == nt) and (not y or y == annee):
            return note
    ta = set(nt.split())
    best, best_s = None, 0
    for ntt, nto, y, note in notes:
        tb = set(ntt.split()) | set(nto.split())
        if not ta or not tb:
            continue
        j = len(ta & tb) / len(ta | tb)
        if j > best_s and (not y or abs(int(y or 0) - int(annee or 0)) <= 1):
            best, best_s = (y, note), j
    return best[1] if best and best_s >= 0.6 else None

corrections = []
absents = []
for n in range(10608, min(10703, len(rows)) + 1):
    r = rows[n - 1]
    titre = (r[i_titre] or '').strip()
    if not titre:
        continue
    if (r[i_note] or '').strip():
        continue
    note = lookup(titre, (r[i_an] or '').strip())
    if note is None:
        absents.append((n, titre))
    else:
        corrections.append((n, titre, note))

print(f"{len(corrections)} notes a completer, {len(absents)} introuvables : {absents}")

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Complete la colonne I (Note_IMDB = arrondi(note IMDb x 2)) des nouvelles",
       "// lignes 10608-10702, uniquement les cellules vides. Source : export IMDb.",
       "function completerNotesNouvelles() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for n, titre, note in corrections:
    out.append(f"    [{n},'{js(titre)}',{note}],")
out += [
    "  ];",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], note = e[2];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, 9);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (cur !== '') { return; }",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') Note_IMDB : vide -> ' + note);",
    "      cell.setValue(note);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee : ' + note);",
    "    }",
    "  });",
    "  Logger.log(nb + ' notes completees.');",
    "}",
]
with open('scripts/apps-script-notes-nouvelles.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('Apps Script ecrit : scripts/apps-script-notes-nouvelles.gs')
