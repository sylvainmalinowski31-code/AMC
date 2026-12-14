# Compare les corrections proposees dans apps-script-corriger-nouvelles.gs
# aux valeurs actuelles du sheet (amc-films-tmp.csv).
import csv, re

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
hdr = rows[0]
col = {c: hdr.index(c) for c in ('FILMS', 'Durée', 'Box office', 'Réalisateur', 'Acteurs',
                                 'Pays', 'Sortie ciné fr', 'Sortie dvd / blu ray / streaming')}
txt = open('scripts/apps-script-corriger-nouvelles.gs', encoding='utf-8').read()
lines = re.findall(r"    \[(\d+),'(.*)',\{(.*)\}\],", txt)
NAMES = {'D': 'Durée', 'E': 'Box office', 'T': 'Sortie ciné fr', 'U': 'Sortie dvd / blu ray / streaming',
         'S': 'Pays', 'H': 'Acteurs'}
for ln, titre, changes in lines:
    i = int(ln) - 1
    r = rows[i]
    print(f"Ligne {ln} — {r[col['FILMS']]} ({r[2]})")
    for m in re.finditer(r"([A-Z]+):'((?:[^'\\]|\\.)*)'", changes):
        key, new = m.group(1), m.group(2).replace("\\'", "'")
        name = NAMES[key]
        cur = r[col[name]]
        print(f"   {name}: actuel='{cur}'  ->  proposé='{new}'")
    print()
