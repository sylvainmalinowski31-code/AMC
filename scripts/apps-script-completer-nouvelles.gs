// Complete les nouvelles lignes (films vus IMDb) : ne remplit QUE les cellules vides.
// Colonne T : date du pays d'origine en rouge si pas de sortie France ; U jamais en rouge.
function completerLignesNouvelles() {
  var sh = SpreadsheetApp.getActiveSheet();
  var DATA = [
    [10608,'From Paris with Love',{D:'01:32',F:'Action, Aventure',H:'John Travolta, Jonathan Rhys Meyers, Kasia Smutniak',J:'13',E:'52.8',Q:'David Buckley',R:'52.0',S:'Royaume Uni',T:'17/02/2010',U:'',AM:'From Paris with Love',rouge:false}],
    [10609,'Brave',{D:'02:03',F:'Western',H:'Johnny Depp, Frederic Forrest, Marlon Brando',J:'12',E:'',Q:'Iggy Pop',R:'',S:'États-Unis',T:'30/07/1997',U:'',AM:'The Brave',rouge:false}],
    [10610,'Homme sans visage',{D:'01:55',F:'Drame',H:'Mel Gibson, Nick Stahl, Margaret Whitton',J:'14',E:'36.56',Q:'James Horner',R:'20.0',S:'États-Unis',T:'26/01/1994',U:'15/04/2021',AM:'The Man Without a Face',rouge:false}],
    [10611,'Amour extra large',{D:'01:53',F:'Comédie',H:'Jack Black, Gwyneth Paltrow, Jason Alexander, Joe Viterelli, Rene Kirby',J:'12',E:'141.07',Q:'Adam Schlesinger, William Goodrum',R:'40.0',S:'États-Unis',T:'06/03/2002',U:'23/02/2021',AM:'Shallow Hal',rouge:false}],
    [10612,'Obsession fatale',{D:'01:47',F:'Horreur, Thriller',H:'Kurt Russell, Ray Liotta, Madeleine Stowe, Roger E. Mosley, Ken Lerner',J:'13',E:'57.14',Q:'James Horner',R:'23.0',S:'États-Unis',T:'23/09/1992',U:'',AM:'Unlawful Entry',rouge:false}],
    [10613,'Pour le meilleur et pour le rire',{D:'01:35',F:'Comédie',H:'Ashton Kutcher, Brittany Murphy, Christian Kane, David Moscow, Monet Mazur',J:'11',E:'101.56',Q:'Christophe Beck',R:'18.0',S:'États-Unis',T:'09/07/2003',U:'23/02/2021',AM:'Just Married',rouge:false}],
    [10614,'Comme Cendrillon',{D:'01:35',F:'Comédie',H:'Hilary Duff, Chad Michael Murray, Jennifer Coolidge, Dan Byrd, Regina King',J:'12',E:'70.07',Q:'Christophe Beck',R:'19.0',S:'États-Unis',T:'16/07/2004',U:'30/11/2011',AM:'A Cinderella Story',rouge:true}],
    [10615,'Méchant menteur',{D:'01:28',F:'Comédie',H:'Frankie Muniz, Paul Giamatti, Amanda Bynes, Amanda Detmer, Sandra Oh',J:'11',E:'52.97',Q:'Christophe Beck',R:'15.0',S:'États-Unis',T:'08/02/2002',U:'',AM:'Big Fat Liar',rouge:true}],
    [10616,'Voyages de Gulliver 2010',{D:'01:25',F:'Comédie',H:'Jack Black, Jason Segel, Emily Blunt',J:'10',E:'237',Q:'Henry Jackman',R:'112',S:'États-Unis',T:'23/02/2011',U:'03/02/2009',AM:'Gulliver\'s Travels',rouge:false}],
    [10617,'A la recherche de l\'homme parfait',{D:'01:42',F:'Comédie',H:'Diane Keaton, Mandy Moore, Gabriel Macht, Tom Everett Scott, Lauren Graham',J:'11',E:'69.49',Q:'David Kitay',R:'',S:'États-Unis',T:'02/02/2007',U:'02/11/2011',AM:'Because I Said So',rouge:true}],
    [10618,'Tonnerre de feu',{D:'01:50',F:'Horreur, Thriller',H:'Roy Scheider, Warren Oates, Candy Clark, Daniel Stern, Paul Roebling',J:'13',E:'42.31',Q:'Arthur B. Rubinstein',R:'22.0',S:'États-Unis',T:'17/08/1983',U:'01/04/2019',AM:'Blue Thunder',rouge:false}],
    [10619,'La Maison de l\'horreur',{D:'01:33',F:'Horreur, Thriller',H:'Geoffrey Rush, Famke Janssen, Ali Larter, Taye Diggs, Chris Kattan',J:'11',E:'40.85',Q:'Don Davis',R:'37.0',S:'États-Unis',T:'26/01/2000',U:'',AM:'House on Haunted Hill',rouge:false}],
    [10620,'Allô maman, c\'est Noël',{D:'01:38',F:'Comédie',H:'John Travolta, Kirstie Alley, Olympia Dukakis, Lysette Anthony, David Gallagher',J:'9',E:'10.34',Q:'William Ross',R:'22.0',S:'États-Unis',T:'08/12/1993',U:'',AM:'Look Who\'s Talking Now',rouge:false}],
    [10621,'Love Song',{D:'01:59',F:'Drame',H:'John Travolta, Scarlett Johansson, Gabriel Macht, Deborah Kara Unger, Dane Rhodes',J:'14',E:'1.84',Q:'Nathan Larson',R:'',S:'États-Unis',T:'13/09/2006',U:'',AM:'A Love Song for Bobby Long',rouge:false}],
    [10622,'Hellraiser Revelations',{D:'01:15',F:'Horreur, Thriller',H:'Steven Brand, Nick Eversman, Tracey Fairaway, Devon Sorvari, Stephan Smith Collins',J:'5',E:'',Q:'Frederik Wiedmann',R:'0.35',S:'États-Unis',T:'18/10/2011',U:'',AM:'Hellraiser: Revelations',rouge:true}],
    [10623,'Femmes du 6e étage',{D:'01:46',F:'Comédie',H:'Fabrice Luchini, Sandrine Kiberlain, Natalia Verbeke, Carmen Maura, Lola Dueñas',J:'14',E:'',Q:'',R:'',S:'France',T:'16/02/2011',U:'05/01/2026',AM:'Les femmes du 6e étage',rouge:false}],
    [10624,'Tideland',{D:'02:00',F:'Fantastique, Fiction',H:'Jodelle Ferland, Janet McTeer, Brendan Fletcher, Jennifer Tilly, Jeff Bridges',J:'13',E:'0.57',Q:'Jeff Danna, Mychael Danna',R:'12.0',S:'Canada',T:'',U:'',AM:'Tideland',rouge:false}],
    [10625,'Monty Python à Hollywood',{D:'01:20',F:'Comédie',H:'Terry Gilliam, John Cleese, Graham Chapman, Eric Idle, Terry Jones',J:'16',E:'0.33',Q:'',R:'',S:'États-Unis',T:'23/11/1983',U:'',AM:'Monty Python Live at the Hollywood Bowl',rouge:false}],
    [10626,'Cobaye 2, Cyberspace',{D:'01:33',F:'Fantastique, Fiction',H:'Patrick Bergin, Matt Frewer, Austin O\'Brien',J:'5',E:'2',Q:'Robert Folk',R:'15',S:'Royaume Uni',T:'26/06/1996',U:'',AM:'Lawnmower Man 2: Beyond Cyberspace',rouge:false}],
    [10627,'Halloween 2',{D:'01:45',F:'Horreur, Thriller',H:'Tyler Mane, Scout Taylor-Compton, Malcolm McDowell, Brad Dourif',J:'10',E:'39',Q:'Tyler Bates',R:'15',S:'États-Unis',T:'28/08/2009',U:'30/09/2011',AM:'Halloween II',rouge:false}],
    [10628,'Détour mortel',{D:'01:24',F:'Horreur, Thriller',H:'Eliza Dushku, Desmond Harrington, Emmanuelle Chriqui, Jeremy Sisto, Kevin Zegers',J:'12',E:'28.65',Q:'Elia Cmiral',R:'12.6',S:'États-Unis',T:'30/07/2003',U:'',AM:'Wrong Turn',rouge:false}],
    [10629,'Fantôme avec chauffeur',{D:'01:18',F:'Comédie',H:'Philippe Noiret, Gérard Jugnot, Jean-Luc Bideau',J:'10',E:'2',Q:'Wojciech Kilar',R:'',S:'France',T:'20/03/1996',U:'',AM:'Fantôme avec chauffeur',rouge:false}],
    [10630,'Hommes sans loi',{D:'01:07',F:'Drame',H:'Humphrey Bogart, Kay Francis',J:'13',E:'0',Q:'Heinz Roemheld',R:'',S:'États-Unis',T:'07/06/1939',U:'',AM:'King of the Underworld',rouge:true}],
    [10631,'Odette Toulemonde',{D:'01:40',F:'Comédie',H:'Catherine Frot, Albert Dupontel, Jacques Weber, Fabrice Murgia, Nina Drecq',J:'13',E:'',Q:'Nicola Piovani',R:'',S:'France',T:'07/02/2007',U:'',AM:'Odette Toulemonde',rouge:false}],
    [10632,'Horns',{D:'02:03',F:'Horreur, Thriller',H:'Daniel Radcliffe, Juno Temple, Max Minghella, Joe Anderson, Kelli Garner',J:'13',E:'3.9',Q:'Robin Coudert',R:'',S:'États-Unis',T:'01/10/2014',U:'06/05/2021',AM:'Horns',rouge:false}],
    [10633,'Ne te retourne pas',{D:'01:46',F:'Horreur, Thriller',H:'Sophie Marceau, Monica Bellucci, Brigitte Catillon, Andrea Di Stefano, Thierry Neuvic',J:'12',E:'2.65',Q:'Luc Rollinger',R:'13.0',S:'France',T:'03/06/2009',U:'04/11/2009',AM:'Ne te retourne pas',rouge:false}],
    [10634,'France Boutique',{D:'01:35',F:'Comédie',H:'Karin Viard, François Cluzet, Judith Godrèche, Bernard Ménez, Micheline Presle',J:'10',E:'',Q:'Pierre Aviat',R:'',S:'France',T:'29/10/2003',U:'',AM:'France Boutique',rouge:false}],
    [10635,'Le fou de guerre',{D:'01:40',F:'Comédie',H:'Coluche, Beppe Grillo, Bernard Blier, Fabio Testi, Claudio Bisio',J:'11',E:'',Q:'Guido De Angelis, Maurizio De Angelis',R:'',S:'Italie',T:'22/05/1985',U:'',AM:'Scemo di guerra',rouge:false}],
    [10636,'Sauvez Willy 3',{D:'01:26',F:'Action, Aventure',H:'Jason James Richter, August Schellenberg, Annie Corley, Vincent Berry, Patrick Kilpatrick',J:'10',E:'3.45',Q:'Cliff Eidelman',R:'35.0',S:'États-Unis',T:'08/08/1997',U:'',AM:'Free Willy 3: The Rescue',rouge:true}],
    [10637,'Bye Bye Love',{D:'01:46',F:'Comédie',H:'Matthew Modine, Randy Quaid, Paul Reiser, Janeane Garofalo, Amy Brenneman',J:'12',E:'',Q:'J.A.C. Redford',R:'',S:'États-Unis',T:'16/03/1995',U:'',AM:'Bye Bye Love',rouge:true}],
    [10638,'LOL USA',{D:'01:37',F:'Comédie',H:'Miley Cyrus, Demi Moore, Ashley Greene Khoury',J:'9',E:'11',Q:'Rob Simonsen',R:'11',S:'États-Unis',T:'12/09/2012',U:'16/01/2013',AM:'LOL',rouge:false}],
    [10639,'Mon idole',{D:'01:50',F:'Comédie dramatique',H:'Guillaume Canet, François Berléand, Diane Kruger, Philippe Lefebvre, Daniel Prévost',J:'12',E:'',Q:'Sinclair',R:'',S:'France',T:'17/12/2002',U:'',AM:'Mon idole',rouge:false}],
    [10640,'The Insurgents',{D:'01:22',F:'Horreur, Thriller',H:'John Shea, Mary Stuart Masterson, Henry Simmons, Michael Mosley, Juliette Marquis',J:'10',E:'',Q:'',R:'0.2',S:'',T:'',U:'',AM:'The Insurgents',rouge:false}],
    [10641,'Amityville II : Le Possédé',{D:'01:44',F:'Horreur, Thriller',H:'James Olson, Burt Young, Rutanya Alda, Jack Magner, Andrew Prine',J:'11',E:'12.53',Q:'Lalo Schifrin',R:'5.0',S:'États-Unis',T:'05/01/1983',U:'',AM:'Amityville II: The Possession',rouge:false}],
    [10642,'Le collectionneur',{D:'02:05',F:'Horreur, Thriller',H:'Luc Picard, Maude Guérin, Lawrence Arcouette, Charles-André Bourassa, Yves Jacques',J:'12',E:'',Q:'',R:'',S:'Canada',T:'22/02/2002',U:'',AM:'Le collectionneur',rouge:true}],
    [10643,'3 hommes et un couffin',{D:'01:46',F:'Comédie',H:'Roland Giraud, Michel Boujenah, André Dussollier, Philippine Leroy-Beaulieu, Dominique Lavanant',J:'13',E:'2.05',Q:'',R:'',S:'France',T:'18/09/1985',U:'28/01/2003',AM:'3 hommes et un couffin',rouge:false}],
    [10644,'The Voices',{D:'01:41',F:'Horreur, Thriller',H:'Ryan Reynolds, Gemma Arterton, Anna Kendrick, Jacki Weaver, Ella Smith',J:'13',E:'2.24',Q:'Olivier Bernet',R:'11.0',S:'États-Unis',T:'11/03/2015',U:'',AM:'The Voices',rouge:false}],
    [10645,'Incontrôlable',{D:'01:28',F:'Comédie',H:'Michaël Youn, Hélène de Fougerolles, Thierry Lhermitte, Hippolyte Girardot, Patrick Timsit',J:'6',E:'',Q:'',R:'',S:'France',T:'08/02/2006',U:'01/07/2022',AM:'Incontrôlable',rouge:false}],
    [10646,'Un ticket pour l\'espace',{D:'01:30',F:'Comédie',H:'Kad Merad, Olivier Baroux, Marina Foïs, Guillaume Canet, André Dussollier',J:'11',E:'0.0',Q:'Erwann Kermorvant',R:'',S:'France',T:'16/01/2006',U:'14/04/2009',AM:'Un ticket pour l\'espace',rouge:false}],
    [10647,'Le rôle de ma vie',{D:'01:47',F:'Comédie dramatique',H:'Zach Braff, Kate Hudson, Joey King, Mandy Patinkin, Ashley Greene',J:'13',E:'5.48',Q:'Rob Simonsen',R:'5.5',S:'États-Unis',T:'13/08/2014',U:'28/12/2014',AM:'Wish I Was Here',rouge:false}],
    [10648,'Cendrillon',{D:'01:45',F:'Fantastique, Fiction',H:'Lily James, Cate Blanchett, Richard Madden, Stellan Skarsgård, Holliday Grainger',J:'14',E:'543.51',Q:'Patrick Doyle',R:'95.0',S:'États-Unis',T:'25/03/2015',U:'26/12/2025',AM:'Cinderella',rouge:false}],
    [10649,'À vif!',{D:'01:40',F:'Drame',H:'Bradley Cooper, Sienna Miller, Omar Sy, Daniel Brühl, Riccardo Scamarcio',J:'13',E:'36.61',Q:'Rob Simonsen',R:'20.0',S:'États-Unis',T:'04/11/2015',U:'',AM:'Burnt',rouge:false}],
    [10650,'Little New York',{D:'01:32',F:'Horreur, Thriller',H:'Ethan Hawke, Vincent D\'Onofrio, Seymour Cassel, Julianne Nicholson, Ian Brennan',J:'12',E:'',Q:'Frédéric Verrières',R:'',S:'États-Unis',T:'05/08/2009',U:'',AM:'Staten Island',rouge:false}],
    [10651,'Time Lapse',{D:'01:44',F:'Horreur, Thriller',H:'Danielle Panabaker, Matt O\'Leary, George Finn, John Rhys-Davies, Amin Joseph',J:'13',E:'0.02',Q:'Andrew Kaiser',R:'',S:'États-Unis',T:'24/05/2014',U:'20/07/2016',AM:'Time Lapse',rouge:true}],
    [10652,'Happy Tree Friends',{D:'01:14',F:'Animation',H:'',J:'15',E:'',Q:'',R:'',S:'États-Unis',T:'03/05/2006',U:'',AM:'Happy Tree Friends',rouge:false}],
    [10653,'Marauders',{D:'01:51',F:'Horreur, Thriller',H:'Bruce Willis, Dave Bautista, Christopher Meloni, Danny A. Abeckaser, Lydia Hull',J:'11',E:'1.62',Q:'Ryan Dodson',R:'15.0',S:'États-Unis',T:'',U:'23/08/2026',AM:'Marauders',rouge:false}],
    [10654,'Merci patron !',{D:'01:23',F:'Documentaire',H:'Catherine Thierry, Marie-Hélène Bourlard, Jocelyne Klur, Serge Klur, François Ruffin',J:'14',E:'3.8',Q:'',R:'0.16',S:'France',T:'24/02/2016',U:'04/10/2016',AM:'Merci patron !',rouge:false}],
    [10655,'Bogus',{D:'01:50',F:'Comédie',H:'Whoopi Goldberg, Gérard Depardieu, Haley Joel Osment, Denis Mercier, Andrea Martin',J:'11',E:'',Q:'Marc Shaiman',R:'32.0',S:'États-Unis',T:'22/09/1996',U:'',AM:'Bogus',rouge:false}],
    [10656,'Iznogoud',{D:'01:35',F:'Comédie',H:'Michaël Youn, Jacques Villeret, Fred Jaspart, Franck Dubosc, Arno Chevrier',J:'8',E:'',Q:'Jacques Davidovici',R:'30.46',S:'France',T:'19/01/2005',U:'',AM:'Iznogoud',rouge:false}],
    [10657,'La Beuze',{D:'01:33',F:'Comédie',H:'Michaël Youn, Vincent Desagnat, Zoé Félix, Kad Merad, Alex Descas',J:'9',E:'',Q:'Alexandre Azaria',R:'',S:'France',T:'05/02/2003',U:'01/06/2022',AM:'La beuze',rouge:false}],
    [10658,'Les Dalton',{D:'01:25',F:'Western',H:'Éric Judor, Ramzy Bedia, Saïd Serrari, Til Schweiger, Jean Dujardin',J:'7',E:'',Q:'Alexandre Azaria',R:'',S:'France',T:'08/12/2004',U:'',AM:'Les Dalton',rouge:false}],
    [10659,'Le Cerveau',{D:'01:55',F:'Horreur, Thriller',H:'Jean-Paul Belmondo, Bourvil, David Niven, Eli Wallach, Silvia Monti',J:'14',E:'',Q:'Georges Delerue',R:'',S:'France',T:'07/03/1969',U:'04/11/2025',AM:'Le cerveau',rouge:false}],
    [10660,'Batman: The Killing Joke',{D:'01:17',F:'Animation',H:'',J:'13',E:'3.77',Q:'Michael McCuistion, Kristopher Carter, Lolita Ritmanis',R:'3.5',S:'États-Unis',T:'03/08/2016',U:'',AM:'Batman: The Killing Joke',rouge:false}],
    [10661,'The Code',{D:'01:44',F:'Horreur, Thriller',H:'Morgan Freeman, Antonio Banderas, Robert Forster, Radha Mitchell, Tom Hardy',J:'12',E:'',Q:'Atli Örvarsson',R:'25.0',S:'États-Unis',T:'09/01/2009',U:'12/01/2010',AM:'Thick as Thieves',rouge:true}],
    [10662,'Le Cercle : Rings',{D:'01:42',F:'Horreur, Thriller',H:'Matilda Lutz, Alex Roe, Johnny Galecki, Vincent D\'Onofrio, Aimee Teegarden',J:'9',E:'83.08',Q:'Matthew Margeson',R:'25.0',S:'États-Unis',T:'01/02/2017',U:'',AM:'Rings',rouge:false}],
    [10663,'Brice 3',{D:'01:34',F:'Comédie',H:'Jean Dujardin, Clovis Cornillac, Bruno Salomone, Alban Lenoir, Noëlle Perna',J:'9',E:'',Q:'Bruno Coulais',R:'',S:'France',T:'19/10/2016',U:'01/01/2026',AM:'Brice 3',rouge:false}],
    [10664,'Ghost in the Shell 2.0',{D:'01:23',F:'Animation',H:'',J:'16',E:'',Q:'Kenji Kawai',R:'',S:'Japon',T:'12/07/2008',U:'29/09/2017',AM:'Kôkaku kidôtai 2.0',rouge:true}],
    [10665,'Quand tombe la nuit',{D:'01:30',F:'Horreur, Thriller',H:'Alice Eve, Bryan Cranston, Logan Marshall-Green, Ursula Parker, Leo Fitzpatrick',J:'11',E:'0.02',Q:'Jeff Grace',R:'',S:'États-Unis',T:'10/01/2014',U:'31/12/2014',AM:'Cold Comes the Night',rouge:true}],
    [10666,'Les Cerveaux',{D:'01:34',F:'Horreur, Thriller',H:'Zach Galifianakis, Owen Wilson, Kristen Wiig, Kate McKinnon, Leslie Jones',J:'12',E:'29.2',Q:'Geoff Zanelli',R:'25.0',S:'États-Unis',T:'23/11/2016',U:'',AM:'Masterminds',rouge:false}],
    [10667,'Les Aventures de Winnie l\'ourson',{D:'01:14',F:'Animation',H:'',J:'15',E:'0.0',Q:'Buddy Baker',R:'',S:'États-Unis',T:'10/09/1977',U:'',AM:'The Many Adventures of Winnie the Pooh',rouge:false}],
    [10668,'Winnie l\'Ourson',{D:'01:00',F:'Animation',H:'',J:'14',E:'49.87',Q:'Henry Jackman',R:'30.0',S:'États-Unis',T:'13/04/2011',U:'',AM:'Winnie the Pooh',rouge:false}],
    [10669,'Mon poussin',{D:'01:37',F:'Comédie',H:'Isabelle Nanty, Pierre-François Martin-Laval, Thomas Solivérès, Manon Valentin, Leslie Medina',J:'10',E:'',Q:'Matthieu Gonet',R:'',S:'France',T:'28/06/2017',U:'',AM:'Mon poussin',rouge:false}],
    [10670,'The Circle',{D:'01:49',F:'Horreur, Thriller',H:'Emma Watson, Tom Hanks, John Boyega, Karen Gillan, Ellar Coltrane',J:'11',E:'40.65',Q:'Danny Elfman',R:'18.0',S:'États-Unis',T:'12/07/2017',U:'13/11/2025',AM:'The Circle',rouge:false}],
    [10671,'Jodorowsky\'s Dune',{D:'01:27',F:'Documentaire',H:'Alejandro Jodorowsky, Michel Seydoux, Chris Foss, H. R. Giger, Jean-Paul Gibon',J:'16',E:'0.66',Q:'Kurt Stenzel',R:'',S:'États-Unis',T:'16/03/2016',U:'',AM:'Jodorowsky\'s Dune',rouge:false}],
    [10672,'Twin Peaks : Les Pièces manquantes du dossier',{D:'01:30',F:'Horreur, Thriller',H:'Chris Isaak, C.H. Evans, Sandra Kinder, Rick Aiello, Elizabeth McCarthy',J:'15',E:'',Q:'Angelo Badalamenti',R:'',S:'États-Unis',T:'16/07/2014',U:'24/10/2022',AM:'Twin Peaks: The Missing Pieces',rouge:true}],
    [10673,'Imperial Dreams',{D:'01:26',F:'Drame',H:'John Boyega, Glenn Plummer, De\'Aundre Bonds, Keke Palmer, Sufe Bradshaw',J:'13',E:'',Q:'Flying Lotus',R:'',S:'États-Unis',T:'',U:'03/02/2017',AM:'Imperial Dreams',rouge:false}],
    [10674,'Le Grinch',{D:'01:45',F:'Animation',H:'',J:'13',E:'552.98',Q:'Danny Elfman',R:'75.0',S:'États-Unis',T:'28/11/2018',U:'27/03/2019',AM:'The Grinch',rouge:false}],
    [10675,'Exam',{D:'01:41',F:'Horreur, Thriller',H:'Luke Mably, Chukwudi Iwuji, Adar Beck, Jimi Mistry, Nathalie Cox',J:'13',E:'0.39',Q:'Stephen Barton',R:'0.6',S:'Royaume Uni',T:'03/10/2012',U:'',AM:'Exam',rouge:false}],
    [10676,'Nymphomaniac : Volume 2',{D:'01:59',F:'Horreur, Thriller',H:'Charlotte Gainsbourg, Stellan Skarsgård, Stacy Martin, Shia LaBeouf, Willem Dafoe',J:'13',E:'4.93',Q:'',R:'2.35',S:'Danemark',T:'29/01/2014',U:'',AM:'Nymphomaniac: Vol. II',rouge:false}],
    [10677,'Nymphomaniac : Volume 1',{D:'01:58',F:'Drame',H:'Charlotte Gainsbourg, Stellan Skarsgård, Stacy Martin, Shia LaBeouf, Christian Slater',J:'14',E:'13.55',Q:'',R:'2.35',S:'Allemagne',T:'01/01/2014',U:'',AM:'Nymphomaniac: Vol. I',rouge:false}],
    [10678,'L\'empire des loups',{D:'02:08',F:'Horreur, Thriller',H:'Jean Reno, Arly Jover, Jocelyn Quivrin, Laura Morante, Philippe du Janerand',J:'12',E:'11.88',Q:'Grégory Fougères, Samuel Narboni, Luca De\' Medici, Dan Levy, Pascal Morel, Olivia Merilahti',R:'24.0',S:'France',T:'20/04/2005',U:'',AM:'L\'empire des loups',rouge:false}],
    [10679,'The Descent 2',{D:'01:33',F:'Horreur, Thriller',H:'Shauna Macdonald, Natalie Mendoza, Gavan O\'Herlihy, Josh Dallas, Anna Skellern',J:'11',E:'7.05',Q:'David Julyan',R:'6.0',S:'Royaume Uni',T:'14/10/2009',U:'01/10/2022',AM:'The Descent: Part 2',rouge:false}],
    [10680,'Black Mirror: Bandersnatch',{D:'01:30',F:'Horreur, Thriller',H:'Fionn Whitehead, Craig Parkinson, Alice Lowe, Asim Chaudhry, Will Poulter',J:'14',E:'',Q:'Brian Reitzell',R:'',S:'Royaume Uni',T:'',U:'28/12/2018',AM:'Black Mirror: Bandersnatch',rouge:false}],
    [10681,'The Man from Earth: Holocene',{D:'01:38',F:'Fantastique, Fiction',H:'David Lee Smith, Vanessa Williams, Michael Dorn, William Katt, Sterling Knight',J:'10',E:'',Q:'Mark Hinton Stewart',R:'',S:'États-Unis',T:'',U:'',AM:'The Man from Earth: Holocene',rouge:false}],
    [10682,'RRRrrrr!!!',{D:'01:38',F:'Horreur, Thriller',H:'Maurice Barthélemy, Marina Foïs, Elise Larnicol, Pierre-François Martin-Laval, Jean-Paul Rouve',J:'12',E:'14.05',Q:'Frédéric Talgorn',R:'17.82',S:'France',T:'28/01/2004',U:'01/07/2022',AM:'RRRrrrr!!!',rouge:false}],
    [10683,'Repas de famille',{D:'01:30',F:'Comédie',H:'Éric Carrière, Francis Ginibre, Noëlle Perna, Lorella Cravotta, Ludivine Manca',J:'7',E:'',Q:'',R:'',S:'France',T:'03/12/2014',U:'',AM:'Repas de famille',rouge:false}],
    [10684,'Peter et Elliott le dragon',{D:'02:08',F:'Animation',H:'',J:'13',E:'',Q:'Joel Hirschhorn, Al Kasha, Irwin Kostal',R:'10.0',S:'États-Unis',T:'01/10/1978',U:'',AM:'Pete\'s Dragon',rouge:false}],
    [10685,'Metropolis',{D:'01:53',F:'Animation',H:'',J:'14',E:'4.04',Q:'本多俊之',R:'15.0',S:'Japon',T:'05/06/2002',U:'',AM:'Metoroporisu',rouge:false}],
    [10686,'Scooby-Doo 2 : Les monstres se déchaînent',{D:'01:33',F:'Horreur, Thriller',H:'Freddie Prinze Jr., Sarah Michelle Gellar, Matthew Lillard, Linda Cardellini, Neil Fanning',J:'11',E:'181.47',Q:'David Newman',R:'80.0',S:'États-Unis',T:'07/04/2004',U:'',AM:'Scooby-Doo 2: Monsters Unleashed',rouge:false}],
    [10687,'Un safari pour Noël',{D:'01:25',F:'Comédie',H:'Kristin Davis, Rob Lowe, Fezile Mpela, John Owen Lowe, Colin Moss',J:'12',E:'',Q:'',R:'',S:'États-Unis',T:'',U:'01/11/2019',AM:'Holiday in the Wild',rouge:false}],
    [10688,'Flocons d\'amour',{D:'01:33',F:'Comédie',H:'Isabela Merced, Shameik Moore, Odeya Rush, Liv Hewson, Mitchell Hope',J:'12',E:'',Q:'',R:'',S:'États-Unis',T:'',U:'08/11/2019',AM:'Let It Snow',rouge:false}],
    [10689,'Coco',{D:'01:35',F:'Comédie',H:'Gad Elmaleh, Pascale Arbillot, Manu Payet, Jean Benguigui, Ary Abittan',J:'7',E:'',Q:'López',R:'',S:'France',T:'21/07/2009',U:'',AM:'Coco',rouge:false}],
    [10690,'L\'impossible Monsieur Bébé',{D:'01:42',F:'Comédie',H:'Katharine Hepburn, Cary Grant, Charles Ruggles, Walter Catlett, Barry Fitzgerald',J:'16',E:'',Q:'Roy Webb',R:'1.07',S:'États-Unis',T:'01/01/1941',U:'',AM:'Bringing Up Baby',rouge:false}],
    [10691,'Basketball Diaries',{D:'01:40',F:'Horreur, Thriller',H:'Leonardo DiCaprio, Bruno Kirby, Lorraine Bracco, Ernie Hudson, Patrick McGaw',J:'15',E:'2.38',Q:'Graeme Revell',R:'2.0',S:'États-Unis',T:'06/05/1998',U:'',AM:'The Basketball Diaries',rouge:false}],
    [10692,'Commando',{D:'01:28',F:'Horreur, Thriller',H:'Arnold Schwarzenegger, Rae Dawn Chong, Dan Hedaya, Vernon Wells, James Olson',J:'14',E:'57.5',Q:'James Horner',R:'10.0',S:'États-Unis',T:'05/02/1986',U:'30/05/2026',AM:'Commando',rouge:false}],
    [10693,'Getting Gilliam',{D:'00:45',F:'Documentaire',H:'Terry Gilliam, Brendan Fletcher, Jeremy Thomas, Mitch Cullin, Gabriella Martinelli',J:'13',E:'',Q:'Kurt Swinghammer',R:'',S:'Canada',T:'',U:'',AM:'Getting Gilliam',rouge:false}],
    [10694,'Cube Zero',{D:'01:37',F:'Horreur, Thriller',H:'Zachary Bennett, David Huband, Stephanie Moore, Martin Roach, Terri Hawkes',J:'11',E:'',Q:'Norman Orenstein',R:'0.82',S:'Canada',T:'06/04/2006',U:'',AM:'Cube Zero',rouge:false}],
    [10695,'Bob l\'éponge, Éponge en eaux troubles',{D:'01:31',F:'Animation',H:'',J:'12',E:'5',Q:'Steve Mazzaro, Hans Zimmer',R:'60',S:'États-Unis',T:'05/11/2020',U:'03/09/2021',AM:'The SpongeBob Movie: Sponge on the Run',rouge:false}],
    [10696,'Kickboxer Vengeance',{D:'01:30',F:'Action, Aventure',H:'Dave Bautista, Alain Moussi, Gina Carano, Gina Carano, Jean-Claude Van Damme',J:'10',E:'0',Q:'Adam Dorn',R:'10',S:'États-Unis',T:'01/09/2016',U:'',AM:'Kickboxer: Vengeance',rouge:true}],
    [10697,'Old Boy',{D:'01:44',F:'Action, Aventure',H:'Josh Brolin, Elizabeth Olsen, Samuel L. Jackson',J:'12',E:'17.62',Q:'Choi Seung-hyun, 심현정, Lee Ji-soo',R:'3.0',S:'Corée du Sud',T:'28/09/2004',U:'22/10/2021',AM:'Oldboy',rouge:false}],
    [10698,'The in Between',{D:'01:55',F:'Fantastique, Fiction',H:'Joey King, Kyle Allen, Kim Dickens, John Ortiz, Celeste O\'Connor',J:'12',E:'',Q:'J.J. Pfeifer',R:'',S:'États-Unis',T:'',U:'08/04/2022',AM:'The In Between',rouge:false}],
    [10699,'Dans la peau de John Malkovich',{D:'01:52',F:'Comédie dramatique',H:'John Cusack, Cameron Diaz, John Malkovich, Catherine Keener, Orson Bean',J:'15',E:'22.86',Q:'Carter Burwell',R:'13.0',S:'États-Unis',T:'08/12/1999',U:'',AM:'Being John Malkovich',rouge:false}],
    [10700,'Jeepers Creepers Le Chant du diable',{D:'01:31',F:'Horreur, Thriller',H:'Gina Philips, Justin Long, Jonathan Breck, Patricia Belcher, Eileen Brennan',J:'13',E:'59.22',Q:'Bennett Salvay',R:'10.0',S:'États-Unis',T:'03/07/2002',U:'',AM:'Jeepers Creepers',rouge:false}],
    [10701,'Loin du périph',{D:'02:01',F:'Comédie',H:'Omar Sy, Laurent Lafitte, Izïa Higelin, Dimitri Storoge, Stéphane Pezerat',J:'12',E:'',Q:'',R:'',S:'France',T:'',U:'06/05/2022',AM:'Loin du périph',rouge:false}],
    [10702,'Ma belle-famille, Noël, et moi',{D:'01:42',F:'Comédie',H:'Kristen Stewart, Mackenzie Davis, Mary Steenburgen, Victor Garber, Alison Brie',J:'13',E:'1.4',Q:'Amie Doherty',R:'',S:'États-Unis',T:'',U:'29/11/2021',AM:'Happiest Season',rouge:false}],
  ];
  var COL = {D: 4, E: 5, F: 6, H: 8, J: 10, Q: 17, R: 18, S: 19, T: 20, U: 21, AM: 39};
  var nb = 0;
  DATA.forEach(function (e) {
    var ligne = e[0], titre = e[1], d = e[2];
    var t = sh.getRange(ligne, 2).getValue();
    if (String(t).trim() !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }
    Object.keys(COL).forEach(function (k) {
      var c = COL[k], v = d[k];
      if (v === '' || v == null) return;
      var cell = sh.getRange(ligne, c);
      if (String(cell.getValue()).trim() !== '') return; // deja rempli : on ne touche pas
      try {
        cell.setValue(k === 'J' || k === 'E' || k === 'R' ? Number(String(v).replace(',', '.')) || v : v);
        nb++;
      } catch (err) {
        Logger.log('Ligne ' + ligne + ' colonne ' + k + ' refusee : ' + v);
      }
    });
    if (d.rouge) {
      sh.getRange(ligne, 20).setFontColor('#ff0000');
    }
    sh.getRange(ligne, 21).setFontColor(null); // U jamais en rouge
  });
  Logger.log(nb + ' cellules remplies.');
}