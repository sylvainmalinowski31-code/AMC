# -*- coding: utf-8 -*-
# Extrait les titres originaux (romanises, source IMDb title.basics) pour les
# 711 corrections AM non-latines. Genere scripts/apps-script-titres-originaux-romanises.gs
import csv, gzip, json, re

ALLOWED = re.compile(r"^[A-Za-z\u00C0-\u024F0-9 ',.:;!\-–—&()«»\"/’°…\[\]]+$")

ids = json.load(open('data/imdb-ids-non-latins.json', encoding='utf-8'))
corr = {c['ligne']: c for c in csv.DictReader(open('data/corrections-am-non-latins.csv', encoding='utf-8'))}
wanted = {v for v in ids.values() if v}
print('tt recherches :', len(wanted))

trouves = {}
with gzip.open('data/title.basics.tsv.gz', 'rt', encoding='utf-8') as f:
    r = csv.DictReader(f, delimiter='\t')
    for row in r:
        t = row['tconst']
        if t in wanted:
            trouves[t] = row['originalTitle']
print('trouves dans basics :', len(trouves))

ok, echoues = [], []
for l, c in corr.items():
    tt = ids.get(l)
    if not tt or tt not in trouves:
        echoues.append((l, c['titre'], c['ancien'], tt or 'pas de id', ''))
        continue
    romanise = trouves[tt]
    if not ALLOWED.match(romanise):
        echoues.append((l, c['titre'], c['ancien'], tt + ' non latin: ' + romanise, ''))
        continue
    if romanise.strip() != c['ancien'].strip():
        ok.append((l, c['titre'], c['ancien'], romanise, tt))
    else:
        echoues.append((l, c['titre'], c['ancien'], tt + ' identique a AM', ''))

print(f'propositions romanisees : {len(ok)} ; echecs/identiques : {len(echoues)}')
for l, t, a, x, tt in echoues[:15]:
    print(f'  L{l} {t} ({tt}) : {x[:70]}')
for l, t, a, x, tt in ok[:10]:
    print(f'  OK L{l} {t} : "{a}" -> "{x}"')

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Colonne AM (39, Titre original) : titres ROMANISES source IMDb (title.basics)",
       "// pour les 711 cas ou TMDB donne une ecriture native (cyrillique, chinois...).",
       "function corrigerTitresOriginauxRomanises() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for l, t, a, x, tt in ok:
    out.append(f"    [{l},'{js(t)}','{js(a)}','{js(x)}'],")
out += [
    "  ];",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], ancien = e[2], nouveau = e[3];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, 39);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (cur !== ancien && cur !== '') { Logger.log('Ligne ' + ligne + ' AM inattendu : ' + cur); return; }",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : ' + cur + ' -> ' + nouveau);",
    "      cell.setValue(nouveau);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee : ' + nouveau);",
    "    }",
    "  });",
    "  Logger.log(nb + ' titres romanises appliques.');",
    "}",
]
with open('scripts/apps-script-titres-originaux-romanises.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
with open('data/corrections-am-romanises.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['ligne', 'titre', 'ancien', 'romanise', 'imdb_id'])
    for row in ok:
        w.writerow(row[:5])
print('ecrit : scripts/apps-script-titres-originaux-romanises.gs')
