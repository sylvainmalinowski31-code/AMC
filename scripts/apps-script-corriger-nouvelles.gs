// Corrige les nouvelles lignes (10608-10702) : remplace UNIQUEMENT les valeurs
// qui different de TMDB/IMDb. Chaque remplacement est journalise.
function corrigerLignesNouvelles() {
  var sh = SpreadsheetApp.getActiveSheet();
  var DATA = [
    [10612,'Obsession fatale',{S:'États-Unis'}],
    [10613,'Pour le meilleur et pour le rire',{S:'États-Unis'}],
    [10616,'Voyages de Gulliver 2010',{D:'01:21',U:'18/09/2016'}],
    [10624,'Tideland',{E:'0.57'}],
    [10626,'Cobaye 2, Cyberspace',{E:'2.41',T:'19/06/1996',S:'États-Unis'}],
    [10628,'Détour mortel',{S:'États-Unis'}],
    [10629,'Fantôme avec chauffeur',{D:'01:30'}],
    [10633,'Ne te retourne pas',{E:'2.65'}],
    [10636,'Sauvez Willy 3',{E:'3.45'}],
    [10641,'Amityville II : Le Possédé',{S:'États-Unis'}],
    [10644,'The Voices',{E:'2.24',S:'États-Unis'}],
    [10648,'Cendrillon',{S:'États-Unis'}],
    [10653,'Marauders',{E:'1.62',S:'États-Unis'}],
    [10656,'Iznogoud',{S:'France'}],
    [10658,'Les Dalton',{S:'France'}],
    [10671,'Jodorowsky\'s Dune',{E:'0.66'}],
    [10691,'Basketball Diaries',{E:'2.38'}],
    [10695,'Bob l\'éponge, Éponge en eaux troubles',{U:'05/11/2020'}],
    [10696,'Kickboxer Vengeance',{T:'02/09/2016'}],
    [10702,'Ma belle-famille, Noël, et moi',{E:'1.4'}],
  ];
  var COL = {D: 4, E: 5, H: 8, J: 10, S: 19, T: 20, U: 21};
  var nb = 0;
  DATA.forEach(function (e) {
    var ligne = e[0], titre = e[1], d = e[2];
    var t = sh.getRange(ligne, 2).getValue();
    if (String(t).trim() !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }
    Object.keys(COL).forEach(function (k) {
      var v = d[k];
      if (v === '' || v == null) return;
      var cell = sh.getRange(ligne, COL[k]);
      try {
        Logger.log('Ligne ' + ligne + ' (' + titre + ') ' + k + ' : ' + cell.getValue() + ' -> ' + v);
        cell.setValue(k === 'E' ? Number(String(v).replace(',', '.')) : v);
        if (k === 'U') cell.setFontColor(null); // U jamais en rouge
        nb++;
      } catch (err) {
        Logger.log('Ligne ' + ligne + ' colonne ' + k + ' refusee : ' + v);
      }
    });
  });
  Logger.log(nb + ' corrections appliquees.');
}