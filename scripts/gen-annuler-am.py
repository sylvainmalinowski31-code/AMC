# -*- coding: utf-8 -*-
# Genere scripts/apps-script-annuler-am.gs : annule TOUTES les corrections AM
# (fond + article + romanises) en remettant l'ancienne valeur la ou la cellule
# contient exactement la valeur posee par le script.
import csv

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

entrees = {}   # ligne -> (titre, ancien, [valeurs possibles ecrites])
for c in csv.DictReader(open('data/corrections-titres-originaux.csv', encoding='utf-8')):
    entrees[c['ligne']] = (c['titre'], c['ancien'], [c['nouveau']])
for c in csv.DictReader(open('data/corrections-am-romanises.csv', encoding='utf-8')):
    if c['ligne'] in entrees:
        t, a, vals = entrees[c['ligne']]
        if c['romanise'] not in vals:
            vals.append(c['romanise'])
    else:
        entrees[c['ligne']] = (c['titre'], c['ancien'], [c['romanise']])
print('entrees de retour arriere :', len(entrees))

out = ["// Annule les corrections de la colonne AM (39, Titre original) : remet",
       "// l'ancien titre partout ou la cellule contient encore la valeur posee",
       "// par corrigerTitresOriginauxFond/Article/Romanises.",
       "function annulerCorrectionsAM() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for l, (titre, ancien, vals) in sorted(entrees.items(), key=lambda x: int(x[0])):
    out.append(f"    [{l},'{js(titre)}','{js(ancien)}',[{','.join(chr(39)+js(v)+chr(39) for v in vals)}]],")
out += [
    "  ];",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], ancien = e[2], possibles = e[3];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, 39);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (possibles.indexOf(cur) < 0) { return; } // deja annule ou jamais applique",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') AM : \"' + cur + '\" -> \"' + ancien + '\"');",
    "      cell.setValue(ancien);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee');",
    "    }",
    "  });",
    "  Logger.log(nb + ' corrections AM annulees.');",
    "}",
]
with open('scripts/apps-script-annuler-am.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('ecrit : scripts/apps-script-annuler-am.gs')
