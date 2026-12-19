// ——— Lien NAS : modèle d'URL configurable ———
// Le navigateur bloque les liens SMB (\\192.168.1.XX\...), donc :
//  - lien direct par œuvre si la colonne « Lien NAS » du tableau est remplie ;
//  - sinon lien du DOSSIER du genre principal (partages UGREEN, voir DOSSIERS_GENRE) ;
//  - sinon modèle d'URL http(s) configurable (Réglages) ;
//  - sinon, copie du chemin du fichier.

// Partages UGREEN des 11 dossiers de genre (adresse distante UGREENlink,
// fonctionne sur le réseau local comme à l'extérieur ; mot de passe du
// partage demandé par le NAS à l'ouverture).
const NAS_PARTAGE = 'https://192-168-1-57.dh2300-b20b-jokk.lan.ug.link:9443/filemgr/share-download/?id=';

// Portail global : gestionnaire de fichiers du NAS en accès distant.
// Repli quand aucun lien direct ni partage de dossier n'est disponible.
export const NAS_PORTAIL = 'https://192-168-1-57.dh2300-b20b-jokk.lan.ug.link:9443/desktop/?os=ugospro';

export const DOSSIERS_GENRE = {
  'Action, Aventure': NAS_PARTAGE + '936c29e53a9541f1950773d8a9adccb8',
  'Animation': NAS_PARTAGE + 'c0912e1338584b008c2a7660fee760e4',
  'Comédie': NAS_PARTAGE + '84dcfce7413748ab8ed05216fb962df3',
  'Comédie dramatique': NAS_PARTAGE + 'fee0be93616143b18ce7c9ce0bbfe6f3',
  'Documentaire': NAS_PARTAGE + '8a0077a18cb0414088508788598790d3',
  'Drame': NAS_PARTAGE + '22b81b49729e4bc6a045f74ccc3cd67d',
  'Fantastique, Fiction': NAS_PARTAGE + '8c5501f4a9e749a292f1fcf7cf3c7d3a',
  'Guerre': NAS_PARTAGE + 'ef7409ce154447d99e3c631180cea83c',
  'Horreur, Thriller': NAS_PARTAGE + '18246bc53c5c4c3d8b497a368a5d870b',
  'Musical': NAS_PARTAGE + '8d15fba57b034309b2139ce26680aee4',
  'Western': NAS_PARTAGE + '0cb98387b5fb4dcb9c2b892a13d02079',
};

export function urlNasPour(film, reglages) {
  const direct = String(film['Lien NAS'] || '').trim();
  if (direct) return direct;
  const genre = String(film.Genre || '').trim();
  if (DOSSIERS_GENRE[genre]) return DOSSIERS_GENRE[genre];
  if (urlNasValide(reglages.nasModele)) return appliquerModele(reglages.nasModele, film);
  return '';
}

export function appliquerModele(modele, film) {
  if (!modele) return '';
  return modele
    .replaceAll('{Titre}', film.FILMS || '')
    .replaceAll('{TitreOriginal}', film['Titre original'] || '')
    .replaceAll('{Genre}', film.Genre || '')
    .replaceAll('{Annee}', film['Année'] || '')
    .replaceAll('{Reference}', film.reference || '');
}

export function cheminNas(modeleChemin, film) {
  return appliquerModele(modeleChemin, film);
}

export function urlNasValide(modele) {
  return /^https?:\/\//.test(modele || '');
}
