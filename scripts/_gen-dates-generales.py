# Génère le Apps Script de remplissage général des colonnes T et U du sheet AMC
# (cases vides uniquement, dates non-françaises en rouge).
import csv

rows = list(csv.reader(open('amc3-films-tmp.csv', encoding='utf-8-sig')))
hdr = rows[0]
idx = {h.strip(): i for i, h in enumerate(hdr)}
iT, iU = idx['Sortie ciné fr'], idx['Sortie dvd / blu ray / streaming']
videsT = {r[0] for r in rows[1:] if len(r) > iU and r[1].strip() and not r[iT].strip()}
videsU = {r[0] for r in rows[1:] if len(r) > iU and r[1].strip() and not r[iU].strip()}

def charge(f):
    d = {}
    for r in csv.reader(open(f, encoding='utf-8-sig'), delimiter=';'):
        if r and r[0] != 'reference':
            d[r[0]] = r
    return d

fr = charge('corrections_sortie_fr.csv')
dvd = charge('corrections_sortie_dvd.csv')
for r in csv.reader(open('corrections_sortie_dvd_complement.csv', encoding='utf-8-sig'), delimiter=';'):
    if r and r[0] != 'reference':
        dvd[r[0]] = r

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

dt, du = [], []
rouges = set()
for ref in sorted(videsT):
    c = fr.get(ref)
    if c and c[3]:
        rouge = '1' if 'ROUGE' in c[4] else '0'
        if rouge == '1':
            rouges.add(ref)
        dt.append(ref + '|' + js(c[3]) + '|' + rouge)
for ref in sorted(videsU):
    c = dvd.get(ref)
    if c and c[3]:
        rouge = '1' if 'ROUGE' in c[4] else '0'
        if rouge == '1':
            rouges.add(ref)
        du.append(ref + '|' + js(c[3]) + '|' + rouge)

print('entrées T :', len(dt), '| entrées U :', len(du), '| dates rouges :', len(rouges))

tpl = """// === Remplissage général des dates de sortie (sheet AMC, Décembre 2026) ===
// À coller dans Extensions → Apps Script (remplacer tout), Enregistrer, puis
// exécuter appliquerDatesGenerales().
//
// Remplit la colonne T « Sortie ciné fr » et la colonne U « Sortie dvd / blu
// ray / streaming » POUR LES CASES ENCORE VIDES uniquement (jamais d'écrasement).
// Les dates qui ne sont pas une sortie française (pays d'origine ou sortie
// vidéo à l'étranger) sont mises en ROUGE (police), conformément à la règle.

var DATES_T = '%%DT%%';

var DATES_U = '%%DU%%';

function appliquerDatesGenerales() {
  var sh = SpreadsheetApp.getActive().getSheetByName('FILMS');
  var valeurs = sh.getDataRange().getValues();
  var index = {};
  for (var i = 1; i < valeurs.length; i++) {
    index[String(valeurs[i][0]).trim()] = i + 1;
  }
  function appliquer(donnees, colonne) {
    var ok = 0, rouges = 0, introuvables = [];
    donnees.split(';').forEach(function (p) {
      var parts = p.split('|');
      var ref = parts[0], date = parts[1], rouge = parts[2];
      var ligne = index[ref];
      if (!ligne) { introuvables.push(ref); return; }
      var cellule = sh.getRange(ligne, colonne);
      if (String(cellule.getValue()).trim() !== '') return;
      cellule.setValue(date);
      if (rouge === '1') { cellule.setFontColor('#cc0000'); rouges++; }
      ok++;
    });
    return { ok: ok, rouges: rouges, introuvables: introuvables };
  }
  var rT = appliquer(DATES_T, 20); // colonne T
  var rU = appliquer(DATES_U, 21); // colonne U
  var msg = 'Dates T : ' + rT.ok + ' remplies (' + rT.rouges + ' en rouge) — ' +
    'Dates U : ' + rU.ok + ' remplies (' + rU.rouges + ' en rouge)' +
    ((rT.introuvables.length || rU.introuvables.length)
      ? ' — introuvables : ' + rT.introuvables.concat(rU.introuvables).join(', ')
      : '');
  SpreadsheetApp.getActive().toast(msg, 'AMC', 15);
  Logger.log(msg);
}
"""

out = tpl.replace('%%DT%%', ';'.join(dt)).replace('%%DU%%', ';'.join(du))
open('scripts/apps-script-dates-generales.gs', 'w', encoding='utf-8').write(out)

# Vérification
import re
t = open('scripts/apps-script-dates-generales.gs', encoding='utf-8').read()
def extrait(t, var):
    m = re.search(r"var " + var + r" = '((?:[^']|\\')*)';", t)
    return m.group(1) if m else None
for var, n in [('DATES_T', len(dt)), ('DATES_U', len(du))]:
    bloc = extrait(t, var)
    nb = len([p for p in bloc.replace("\\'", "'").split(';') if p]) if bloc else -1
    print(var, ':', nb, 'entrées (attendu', str(n) + ')', 'OK' if nb == n else 'ECART')
