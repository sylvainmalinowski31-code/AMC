# Génère intégralement le fichier Apps Script d'audit (données échappées JS).
import csv, re, unicodedata

def js(s):
    s = str(s or '')
    s = s.replace('\\', '\\\\').replace("'", "\\'")
    return s

rows = list(csv.reader(open('audit_films_50_80.csv', encoding='utf-8-sig'), delimiter=';'))
reals, acteurs, dates = [], [], []
for r in rows[1:]:
    ref = r[0]
    if r[5] == 'OUI' and r[4].strip():
        reals.append(ref + '|' + js(r[4].strip()))
    if r[5] == 'OUI' and r[7].strip():
        acteurs.append(ref + '|' + js(r[7].strip()))
    cine = r[8].strip(); dvd = r[9].strip(); parasite = r[10] == 'OUI'
    if cine or (dvd and not parasite):
        dates.append(ref + '|' + cine + '|' + (dvd if not parasite else ''))

tpl = """// === Scripts de correction du sheet AMC (Décembre 2026) ===
// À coller dans Extensions → Apps Script (remplacer tout le contenu), Enregistrer,
// puis exécuter CHAQUE fonction une par une (sélection dans la barre → Exécuter → Autoriser).
//
// appliquerRealisateurs()   : remplace le réalisateur (colonne G) par TMDB pour
//                             les 187 films où il différait du tableau.
// appliquerActeursAudit()   : remplace les acteurs (colonne H) par le top TMDB
//                             pour ces mêmes films (casts décalés d'un autre film).
// appliquerDatesAudit5080() : remplit les dates cinéma FR (colonne T) et vidéo FR
//                             (colonne U) des films 1950-1989 de l'audit, UNIQUEMENT
//                             si la case est vide ; dates vidéo futures ignorées.

var REALISATEURS = '%%REALS%%';

var ACTEURS = '%%ACTEURS%%';

var DATES = '%%DATES%%';

function indexParReference(sh) {
  var valeurs = sh.getDataRange().getValues();
  var index = {};
  for (var i = 1; i < valeurs.length; i++) {
    index[String(valeurs[i][0]).trim()] = i + 1;
  }
  return index;
}

function ecrireColonne(nomFonction, donnees, colonne) {
  var sh = SpreadsheetApp.getActive().getSheetByName('FILMS');
  var index = indexParReference(sh);
  var appliques = 0, introuvables = [];
  donnees.split(';').forEach(function (p) {
    var parts = p.split('|');
    var ref = parts[0], val = parts[1];
    var ligne = index[ref];
    if (!ligne) { introuvables.push(ref); return; }
    sh.getRange(ligne, colonne).setValue(val);
    appliques++;
  });
  var msg = nomFonction + ' : ' + appliques + ' appliqués' +
    (introuvables.length ? ', introuvables : ' + introuvables.join(', ') : '');
  SpreadsheetApp.getActive().toast(msg, 'AMC', 15);
  Logger.log(msg);
}

function appliquerRealisateurs() {
  ecrireColonne('Réalisateurs', REALISATEURS, 7); // colonne G
}

function appliquerActeursAudit() {
  ecrireColonne('Acteurs (audit)', ACTEURS, 8); // colonne H
}

function appliquerDatesAudit5080() {
  var sh = SpreadsheetApp.getActive().getSheetByName('FILMS');
  var index = indexParReference(sh);
  var cineOK = 0, dvdOK = 0, deja = 0, introuvables = [];
  DATES.split(';').forEach(function (p) {
    var parts = p.split('|');
    var ref = parts[0], cine = parts[1], dvd = parts[2];
    var ligne = index[ref];
    if (!ligne) { introuvables.push(ref); return; }
    if (cine) {
      if (String(sh.getRange(ligne, 20).getValue()).trim() === '') {
        sh.getRange(ligne, 20).setValue(cine); cineOK++;
      } else deja++;
    }
    if (dvd && String(sh.getRange(ligne, 21).getValue()).trim() === '') {
      sh.getRange(ligne, 21).setValue(dvd); dvdOK++;
    }
  });
  var msg = 'Dates audit : ' + cineOK + ' dates cinéma, ' + dvdOK + ' dates vidéo' +
    (deja ? ', ' + deja + ' cinéma déjà remplies (ignorées)' : '') +
    (introuvables.length ? ', introuvables : ' + introuvables.join(', ') : '');
  SpreadsheetApp.getActive().toast(msg, 'AMC', 15);
  Logger.log(msg);
}
"""

out = (tpl.replace('%%REALS%%', ';'.join(reals))
          .replace('%%ACTEURS%%', ';'.join(acteurs))
          .replace('%%DATES%%', ';'.join(dates)))
open('scripts/apps-script-audit-50-80.gs', 'w', encoding='utf-8').write(out)

# --- Vérification : ré-extraction des blocs avec gestion des échappements ---
def extrait(t, var):
    m = re.search(r"var " + var + r" = '((?:[^']|\\')*)';", t)
    return m.group(1) if m else None

t = open('scripts/apps-script-audit-50-80.gs', encoding='utf-8').read()
ok = True
attendu = {'REALISATEURS': len(reals), 'ACTEURS': len(acteurs), 'DATES': len(dates)}
for var, n in attendu.items():
    bloc = extrait(t, var)
    if bloc is None:
        print(var, ': BLOC INTROUVABLE'); ok = False; continue
    nb = len([p for p in bloc.replace("\\'", "'").split(';') if p])
    print(f'{var} : {nb} entrées (attendu {n})', 'OK' if nb == n else 'ECART')
    if nb != n: ok = False
print('VERIFICATION GLOBALE :', 'OK' if ok else 'PROBLEME')
