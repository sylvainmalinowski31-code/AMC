# -*- coding: utf-8 -*-
# Classe les corrections AM : "article" (difference d'article/ponctuation
# seulement) vs "fond" (vraie difference). Regetire data/corrections-titres-originaux.csv
# et genere deux Apps Scripts separes.
import csv, json, re, unicodedata

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def sans_article(s):
    return re.sub(r"^(the |le |la |les |l'|un |une |el |los |las |der |die |das |il |lo |i |o |a )", "", norm(s)).strip()

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']

corr = list(csv.DictReader(open('data/corrections-titres-originaux.csv', encoding='utf-8')))
fond, article = [], []
for c in corr:
    am, orig = c['ancien'], c['nouveau']
    if sans_article(am) == sans_article(orig) and len(norm(am).split()) >= 1:
        article.append(c)
    else:
        fond.append(c)

print(f'article seulement : {len(article)} ; differences de fond : {len(fond)}')
print('-- 20 differences de fond --')
for c in fond[:20]:
    print(f"  L{c['ligne']} {c['titre']} : \"{c['ancien']}\" -> \"{c['nouveau']}\"")

for nom, liste in (('titres-originaux-fond', fond), ('titres-originaux-article', article)):
    def js(s):
        return str(s).replace('\\', '\\\\').replace("'", "\\'")
    out = [f"// Colonne AM (39, Titre original) : corrections TMDB - categorie {nom}.",
           "function corriger" + ''.join(w.capitalize() for w in nom.split('-'))[10:] + "() {",
           "  var sh = SpreadsheetApp.getActiveSheet();",
           "  var DATA = ["]
    for c in liste:
        out.append(f"    [{c['ligne']},'{js(c['titre'])}','{js(c['ancien'])}','{js(c['nouveau'])}'],")
    out += [
        "  ];",
        "  var nb = 0;",
        "  DATA.forEach(function (e) {",
        "    var ligne = e[0], titre = e[1], ancien = e[2], nouveau = e[3];",
        "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
        "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
        "    var cell = sh.getRange(ligne, 39);",
        "    var cur = String(cell.getValue()).trim();",
        "    if (cur !== ancien) { Logger.log('Ligne ' + ligne + ' AM inattendu : ' + cur); return; }",
        "    try {",
        "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : ' + ancien + ' -> ' + nouveau);",
        "      cell.setValue(nouveau);",
        "      nb++;",
        "    } catch (err) {",
        "      Logger.log('Ligne ' + ligne + ' refusee : ' + nouveau);",
        "    }",
        "  });",
        "  Logger.log(nb + ' corrections AM appliquees.');",
        "}",
    ]
    with open(f'scripts/apps-script-{nom}.gs', 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))
    print('ecrit :', f'scripts/apps-script-{nom}.gs', f'({len(liste)} lignes)')

with open('data/corrections-titres-originaux.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f); w.writerow(['categorie', 'ligne', 'titre', 'ancien', 'nouveau'])
    for c in fond:
        w.writerow(['fond', c['ligne'], c['titre'], c['ancien'], c['nouveau']])
    for c in article:
        w.writerow(['article', c['ligne'], c['titre'], c['ancien'], c['nouveau']])
print('csv mis a jour')
