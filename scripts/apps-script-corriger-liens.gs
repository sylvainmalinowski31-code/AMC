# -*- coding: utf-8 -*-
# Corrige/complete les colonnes AP (42), AQ (43), AR (44) d'apres
# data/liens-refs.json verifie. Remplace aussi les valeurs fausses.
# URL du JSON : data/liens-refs.json (branche main).
function corrigerLiens() {
  var URL_JSON = 'https://raw.githubusercontent.com/sylvainmalinowski31-code/AMC/main/data/liens-refs.json';
  var sh = SpreadsheetApp.getActiveSheet();
  var rep = UrlFetchApp.fetch(URL_JSON, {muteHttpExceptions: true});
  if (rep.getResponseCode() !== 200) {
    Logger.log('JSON introuvable : code ' + rep.getResponseCode());
    return;
  }
  var liens = JSON.parse(rep.getContentText());

  var last = sh.getLastRow();
  if (last < 2) { Logger.log('Tableau vide.'); return; }
  var rng = sh.getRange(1, 42, last, 3); // AP=42, AQ=43, AR=44
  var vals = rng.getValues();
  var nbT = 0, nbI = 0, nbA = 0, nbF = 0;

  var t = liens.tmdb || {}, i = liens.imdb || {}, a = liens.allocine || {};
  Object.keys(t).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx < 1 || idx >= last) return;
    var attendu = 'https://www.themoviedb.org/movie/' + t[l];
    if (String(vals[idx][0]).trim() !== attendu) { vals[idx][0] = attendu; nbT++; }
  });
  Object.keys(i).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx < 1 || idx >= last) return;
    var attendu = 'https://www.imdb.com/title/' + i[l] + '/';
    if (String(vals[idx][1]).trim() !== attendu) { vals[idx][1] = attendu; nbI++; }
  });
  Object.keys(a).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx < 1 || idx >= last) return;
    var attendu = 'https://www.allocine.fr/film/fichefilm_gen_cfilm=' + a[l] + '.html';
    if (String(vals[idx][2]).trim() !== attendu) { vals[idx][2] = attendu; nbA++; }
  });

  if (String(vals[0][0]).trim() === '') vals[0][0] = 'Lien TMDB';
  if (String(vals[0][1]).trim() === '') vals[0][1] = 'Lien IMDb';
  if (String(vals[0][2]).trim() === '') vals[0][2] = 'Lien Allociné';

  // journal des remplacements de valeurs existantes
  var avant = rng.getValues();
  for (var r = 1; r < last; r++) {
    for (var c = 0; c < 3; c++) {
      var nv = String(vals[r][c]).trim(), an = String(avant[r][c]).trim();
      if (nv && an && nv !== an) {
        Logger.log('L' + (r + 1) + ' colonne ' + (c === 0 ? 'AP' : c === 1 ? 'AQ' : 'AR') + ' : ' + an + ' -> ' + nv);
        nbF++;
      }
    }
  }

  var PAS = 2000;
  for (var debut = 0; debut < last; debut += PAS) {
    var n = Math.min(PAS, last - debut);
    sh.getRange(debut + 1, 42, n, 3).setValues(vals.slice(debut, debut + n));
  }
  Logger.log(nbT + ' TMDB, ' + nbI + ' IMDb, ' + nbA + ' Allociné corrigés/complétés dont ' + nbF + ' remplacements de liens existants.');
}
