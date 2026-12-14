# -*- coding: utf-8 -*-
# Analyse data/titres-originaux.json vs colonne AM (Titre original) du sheet.
# Regles de conformite :
#   - AM vide                     -> completer avec le titre original TMDB
#   - AM == TMDB orig (a l'annee en suffixe pres, ex "Oliver Twist 1948") -> OK
#   - AM different                -> proposition de remplacement
# Sortie : data/corrections-titres-originaux.csv + apps-script-titres-originaux.gs
import csv, json, re, unicodedata

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']

ref = json.load(open('data/titres-originaux.json', encoding='utf-8'))

def conforme(am, orig, annee):
    na, no = norm(am), norm(orig)
    if na == no:
        return True
    # suffixe d'annee ajoute par Sylvain pour les homonymes
    if annee and na == (no + ' ' + annee).strip():
        return True
    return False

fills, remplace, ok = [], [], 0
for l, d in ref.items():
    if d.get('erreur') or not d.get('orig'):
        continue
    i = int(l) - 1
    if i >= len(rows):
        continue
    r = rows[i]
    b = (r[iB] or '').strip()
    am = (r[iAM] or '').strip()
    annee = (r[iAn] or '').strip()
    orig = d['orig']
    if not b:
        continue
    if not am:
        if norm(orig) != norm(b):
            fills.append((l, b, '', orig))
        # si orig == titre fr, AM vide reste volontairement vide (redondant)
    elif not conforme(am, orig, annee):
        remplace.append((l, b, am, orig))
    else:
        ok += 1

print(f'conformes : {ok} ; AM a completer : {len(fills)} ; AM a remplacer : {len(remplace)}')
print('-- exemples remplacements --')
for l, b, am, orig in remplace[:15]:
    print(f'  L{l} {b} : "{am}" -> "{orig}"')
print('-- exemples completements --')
for l, b, am, orig in fills[:15]:
    print(f'  L{l} {b} : (vide) -> "{orig}"')

with open('data/corrections-titres-originaux.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'ancien', 'nouveau', 'type'])
    for l, b, am, orig in fills:
        w.writerow([l, b, am, orig, 'completer'])
    for l, b, am, orig in remplace:
        w.writerow([l, b, am, orig, 'remplacer'])

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Complete/corrige la colonne AM (39, Titre original) d'apres TMDB.",
       "// Remplacer : AM different du titre original TMDB (suffixes d'annee respectes).",
       "// Completer : AM vide.",
       "function corrigerTitresOriginaux() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for l, b, am, orig in fills:
    out.append(f"    [{l},'{js(b)}','', '{js(orig)}'],")
for l, b, am, orig in remplace:
    out.append(f"    [{l},'{js(b)}','{js(am)}', '{js(orig)}'],")
out += [
    "  ];",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], ancien = e[2], nouveau = e[3];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, 39);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (cur !== ancien) { Logger.log('Ligne ' + ligne + ' (' + titre + ') AM inattendu : \"' + cur + '\" (attendu \"' + ancien + '\")'); return; }",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : \"' + ancien + '\" -> \"' + nouveau + '\"');",
    "      cell.setValue(nouveau);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee : ' + nouveau);",
    "    }",
    "  });",
    "  Logger.log(nb + ' titres originaux corriges/completes.');",
    "}",
]
with open('scripts/apps-script-titres-originaux.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('Ecrit : data/corrections-titres-originaux.csv + scripts/apps-script-titres-originaux.gs')
