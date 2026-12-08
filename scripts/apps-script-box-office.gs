// À coller dans le sheet AMC : Extensions → Apps Script → remplacer le contenu → Enregistrer
// Puis sélectionner la fonction appliquerBoxOffice et Exécuter (autoriser une fois).
// Le script remplit la colonne E « Box office » (millions de dollars) pour
// chaque référence trouvée dans l'onglet FILMS, et affiche un rapport.

var DONNEES = 'F1975MUS0003|34.3;F1976COM0008|32.5;F1976WES0001|31.8;F1977COM0009|31.1;F1977COM0010|28;F1970C-D0004|24.9;F1975COM0015|24.4;F1978DRA0027|24;F1975A-A0013|20;F1965COM0010|18.8;F1970DRA0039|14;F1974DRA0025|12.8;F1964DRA0017|12;F1977A-A0007|12;F1963DRA0027|11.2;F1973WES0004|11;F1956A-A0004|10.4;F1954MUS0004|9.8;F1968DRA0021|9.6;F1977DRA0035|9.3;F1974COM0004|8.76;F1975DRA0025|8.7;F1961MUS0002|8.4;F1976DRA0035|7.65;F1963DRA0026|6.6;F1967DRA0030|6;F1961DRA0021|5.8;F1975DRA0019|5.13;F1976DRA0029|5.1;F1970WES0006|5.05;F1961C-D0005|5;F1969GUE0002|5;F1974DRA0028|5;F1975DRA0030|5;F1961DRA0025|4.3;F1974H-T0004|4;F1954WES0005|3.82;F1957C-D0003|3.8;F1961DRA0022|3.5;F1956DRA0027|3.45;F1975DRA0032|3.4;F1956DRA0026|3.36;F1968GUE0001|3.23;F1967DRA0025|3.2;F1968A-A0004|3.11;F1972H-T0002|3;F1976H-T0005|2.9;F1967DRA0026|2.6;F1957DRA0026|2.5;F1962DRA0036|2.5;F1967DRA0021|2.4;F1968A-A0005|2.4;F1958DRA0032|2.38;F1966WES0002|2.3;F1960WES0002|2;F1977GUE0004|1.51;F1968A-A0002|1.5;F1976DRA0036|1.39;F1971H-T0003|1.2;F1973DRA0028|1;F1973DRA0027|0.96;F1975DRA0020|0.77;F1977A-A0008|0.49;F1972COM0009|0.46;F1954DRA0020|0.21;F1973DRA0021|0.2;F1964DRA0015|0.18;F1958A-A0002|0.02;F1964DRA0016|0.02;F1964WES0002|0.01;F1977DRA0027|0.01';

function appliquerBoxOffice() {
  var sh = SpreadsheetApp.getActive().getSheetByName('FILMS');
  var valeurs = sh.getDataRange().getValues();
  var index = {};
  for (var i = 1; i < valeurs.length; i++) {
    index[String(valeurs[i][0]).trim()] = i + 1; // numéro de ligne
  }
  var appliques = 0, introuvables = [];
  DONNEES.split(';').forEach(function (p) {
    var parts = p.split('|');
    var ref = parts[0], val = parseFloat(parts[1].replace(',', '.'));
    var ligne = index[ref];
    if (ligne) {
      sh.getRange(ligne, 5).setValue(val); // colonne E
      appliques++;
    } else {
      introuvables.push(ref);
    }
  });
  var msg = appliques + ' box office appliqués.';
  if (introuvables.length) msg += ' Introuvables : ' + introuvables.join(', ');
  SpreadsheetApp.getActive().toast(msg, 'AMC', 10);
  Logger.log(msg);
}
