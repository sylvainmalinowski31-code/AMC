# -*- coding: utf-8 -*-
# Filtre les corrections AM : garde uniquement les titres 100% latins.
# Genere :
#   - scripts/apps-script-restore-am.gs      : restaure les AM non-latins ecrits
#     par le run interrompu (valeur = ancien)
#   - scripts/apps-script-titres-originaux-fond.gs    (latin uniquement)
#   - scripts/apps-script-titres-originaux-article.gs (latin uniquement)
#   - data/corrections-am-non-latins.csv     : liste des 711 a traiter a part
import csv, re

ALLOWED = re.compile(r"^[A-Za-z\u00C0-\u024F0-9 ',.:;!\-–—&()«»\"/’°…\[\]]+$")

corr = list(csv.DictReader(open('data/corrections-titres-originaux.csv', encoding='utf-8')))
latin = [c for c in corr if ALLOWED.match(c['nouveau'] or '')]
nonlatin = [c for c in corr if not ALLOWED.match(c['nouveau'] or '')]
print('latin :', len(latin), '| non latins :', len(nonlatin))

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

# 1. restauration des cellules deja ecrites en non-latin
out = ["// Restaure la colonne AM (39) : remet l'ancien titre la ou le run",
       "// interrompu a ecrit un titre avec caracteres non latins (cyrillique,",
       "// chinois...). Ne touche qu'aux lignes de la liste.",
       "function restaurerAM() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var NON_LATIN = /[^\\u0000-\\u024F\\u2013\\u2014\\u2018\\u2019\\u00AB\\u00BB]/;",
       "  var DATA = ["]
for c in nonlatin:
    out.append(f"    [{c['ligne']},'{js(c['titre'])}','{js(c['ancien'])}'],")
out += [
    "  ];",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], ancien = e[2];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, 39);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (!NON_LATIN.test(cur)) { return; } // deja correct, rien a faire",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : \"' + cur + '\" restaure en \"' + ancien + '\"');",
    "      cell.setValue(ancien);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee');",
    "    }",
    "  });",
    "  Logger.log(nb + ' AM restaures.');",
    "}",
]
with open('scripts/apps-script-restore-am.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))

# 2. scripts filtres (fond / article), avec garde anti non-latin en plus
for cat in ('fond', 'article'):
    liste = [c for c in latin if c['categorie'] == cat]
    nom_f = 'corrigerTitresOriginauxFond' if cat == 'fond' else 'corrigerTitresOriginauxArticle'
    out = [f"// Colonne AM (39, Titre original) : corrections TMDB - {cat} (latin uniquement).",
           f"function {nom_f}() {{",
           "  var sh = SpreadsheetApp.getActiveSheet();",
           "  var NON_LATIN = /[^\\u0000-\\u024F\\u2013\\u2014\\u2018\\u2019\\u00AB\\u00BB]/;",
           "  var DATA = ["]
    for c in liste:
        out.append(f"    [{c['ligne']},'{js(c['titre'])}','{js(c['ancien'])}','{js(c['nouveau'])}'],")
    out += [
        "  ];",
        "  var nb = 0;",
        "  DATA.forEach(function (e) {",
        "    var ligne = e[0], titre = e[1], ancien = e[2], nouveau = e[3];",
        "    if (NON_LATIN.test(nouveau)) { Logger.log('Ligne ' + ligne + ' : titre non latin, ignore'); return; }",
        "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
        "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
        "    var cell = sh.getRange(ligne, 39);",
        "    var cur = String(cell.getValue()).trim();",
        "    if (cur !== ancien && !NON_LATIN.test(cur)) { Logger.log('Ligne ' + ligne + ' AM inattendu : ' + cur); return; }",
        "    try {",
        "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : ' + cur + ' -> ' + nouveau);",
        "      cell.setValue(nouveau);",
        "      nb++;",
        "    } catch (err) {",
        "      Logger.log('Ligne ' + ligne + ' refusee : ' + nouveau);",
        "    }",
        "  });",
        "  Logger.log(nb + ' corrections AM appliquees.');",
        "}",
    ]
    with open(f'scripts/apps-script-titres-originaux-{cat}.gs', 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))
    print('ecrit :', f'scripts/apps-script-titres-originaux-{cat}.gs', f'({len(liste)})')

with open('data/corrections-am-non-latins.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f)
    w.writerow(['ligne', 'titre', 'ancien', 'proposition_tmdb_non_latin'])
    for c in nonlatin:
        w.writerow([c['ligne'], c['titre'], c['ancien'], c['nouveau']])
print('ecrit : data/corrections-am-non-latins.csv')
