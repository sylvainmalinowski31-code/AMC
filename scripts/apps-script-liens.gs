// Remplit les colonnes AP (Lien TMDB), AQ (Lien IMDb) et AR (Lien Allocine)
// a partir du JSON publie dans le repo GitHub. Ne touche qu'aux cellules vides.
// URL du JSON : data/liens-refs.json (branche main).
function ajouterLiens() {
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
  var nbT = 0, nbI = 0, nbA = 0;

  var t = liens.tmdb || {}, i = liens.imdb || {}, a = liens.allocine || {};
  Object.keys(t).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx >= 0 && idx < last && String(vals[idx][0]).trim() === '') {
      vals[idx][0] = 'https://www.themoviedb.org/movie/' + t[l];
      nbT++;
    }
  });
  Object.keys(i).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx >= 0 && idx < last && String(vals[idx][1]).trim() === '') {
      vals[idx][1] = 'https://www.imdb.com/title/' + i[l] + '/';
      nbI++;
    }
  });
  Object.keys(a).forEach(function (l) {
    var idx = Number(l) - 1;
    if (idx >= 0 && idx < last && String(vals[idx][2]).trim() === '') {
      vals[idx][2] = 'https://www.allocine.fr/film/fichefilm_gen_cfilm=' + a[l] + '.html';
      nbA++;
    }
  });

  if (String(vals[0][0]).trim() === '') vals[0][0] = 'Lien TMDB';
  if (String(vals[0][1]).trim() === '') vals[0][1] = 'Lien IMDb';
  if (String(vals[0][2]).trim() === '') vals[0][2] = 'Lien Allociné';

  // ecriture par tranches de 2000 lignes
  var PAS = 2000;
  for (var debut = 0; debut < last; debut += PAS) {
    var n = Math.min(PAS, last - debut);
    sh.getRange(debut + 1, 42, n, 3).setValues(vals.slice(debut, debut + n));
  }
  Logger.log(nbT + ' liens TMDB, ' + nbI + ' liens IMDb et ' + nbA + ' liens Allociné ajoutes (sur ' + last + ' lignes).');
}
