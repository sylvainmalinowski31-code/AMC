// Complete la colonne I (Note_IMDB = arrondi(note IMDb x 2)) des nouvelles
// lignes 10608-10702, uniquement les cellules vides. Source : export IMDb.
function completerNotesNouvelles() {
  var sh = SpreadsheetApp.getActiveSheet();
  var DATA = [
    [10611,'Amour extra large',12],
    [10612,'Obsession fatale',13],
    [10614,'Comme Cendrillon',12],
    [10615,'Méchant menteur',11],
    [10617,'A la recherche de l\'homme parfait',11],
    [10618,'Tonnerre de feu',13],
    [10619,'La Maison de l\'horreur',11],
    [10620,'Allô maman, c\'est Noël',9],
    [10621,'Love Song',14],
    [10622,'Hellraiser Revelations',5],
    [10623,'Femmes du 6e étage',14],
    [10624,'Tideland',13],
    [10625,'Monty Python à Hollywood',16],
    [10628,'Détour mortel',12],
    [10632,'Horns',13],
    [10633,'Ne te retourne pas',12],
    [10634,'France Boutique',10],
    [10635,'Le fou de guerre',11],
    [10636,'Sauvez Willy 3',10],
    [10637,'Bye Bye Love',12],
    [10639,'Mon idole',12],
    [10640,'The Insurgents',10],
    [10641,'Amityville II : Le Possédé',11],
    [10642,'Le collectionneur',12],
    [10643,'3 hommes et un couffin',13],
    [10644,'The Voices',13],
    [10645,'Incontrôlable',6],
    [10646,'Un ticket pour l\'espace',11],
    [10647,'Le rôle de ma vie',13],
    [10648,'Cendrillon',14],
    [10649,'À vif!',13],
    [10650,'Little New York',12],
    [10651,'Time Lapse',13],
    [10652,'Happy Tree Friends',15],
    [10653,'Marauders',11],
    [10654,'Merci patron !',14],
    [10655,'Bogus',11],
    [10656,'Iznogoud',8],
    [10657,'La Beuze',9],
    [10658,'Les Dalton',7],
    [10659,'Le Cerveau',14],
    [10660,'Batman: The Killing Joke',13],
    [10661,'The Code',12],
    [10662,'Le Cercle : Rings',9],
    [10663,'Brice 3',9],
    [10664,'Ghost in the Shell 2.0',16],
    [10665,'Quand tombe la nuit',11],
    [10666,'Les Cerveaux',12],
    [10667,'Les Aventures de Winnie l\'ourson',15],
    [10668,'Winnie l\'Ourson',14],
    [10669,'Mon poussin',10],
    [10670,'The Circle',11],
    [10671,'Jodorowsky\'s Dune',16],
    [10672,'Twin Peaks : Les Pièces manquantes du dossier',15],
    [10673,'Imperial Dreams',13],
    [10674,'Le Grinch',13],
    [10675,'Exam',13],
    [10676,'Nymphomaniac : Volume 2',13],
    [10677,'Nymphomaniac : Volume 1',14],
    [10678,'L\'empire des loups',12],
    [10679,'The Descent 2',11],
    [10680,'Black Mirror: Bandersnatch',14],
    [10681,'The Man from Earth: Holocene',10],
    [10682,'RRRrrrr!!!',12],
    [10683,'Repas de famille',7],
    [10684,'Peter et Elliott le dragon',13],
    [10685,'Metropolis',14],
    [10686,'Scooby-Doo 2 : Les monstres se déchaînent',11],
    [10687,'Un safari pour Noël',12],
    [10688,'Flocons d\'amour',12],
    [10689,'Coco',7],
    [10690,'L\'impossible Monsieur Bébé',16],
    [10691,'Basketball Diaries',15],
    [10692,'Commando',14],
    [10693,'Getting Gilliam',13],
    [10694,'Cube Zero',11],
    [10699,'Dans la peau de John Malkovich',15],
    [10700,'Jeepers Creepers Le Chant du diable',13],
    [10701,'Loin du périph',12],
    [10702,'Ma belle-famille, Noël, et moi',13],
  ];
  var nb = 0;
  DATA.forEach(function (e) {
    var ligne = e[0], titre = e[1], note = e[2];
    var t = String(sh.getRange(ligne, 2).getValue()).trim();
    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }
    var cell = sh.getRange(ligne, 9);
    var cur = String(cell.getValue()).trim();
    if (cur !== '') { return; }
    try {
      Logger.log('Ligne ' + ligne + ' (' + titre + ') Note_IMDB : vide -> ' + note);
      cell.setValue(note);
      nb++;
    } catch (err) {
      Logger.log('Ligne ' + ligne + ' refusee : ' + note);
    }
  });
  Logger.log(nb + ' notes completees.');
}