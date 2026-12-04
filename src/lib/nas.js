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

export const DOSSIERS_GENRE = {
  'Action, Aventure': NAS_PARTAGE + '3bdb229b6d0c4673be15de75b19fc11b',
  'Animation': NAS_PARTAGE + '40842ecd5be1449fba41eef4e980c5ed',
  'Comédie': NAS_PARTAGE + '6bf4b67f175946b08ef687b224e8db80',
  'Comédie dramatique': NAS_PARTAGE + '260204b0fd534e44a1fe3e6a278dfb10',
  'Documentaire': NAS_PARTAGE + 'fffcb5ffac264051ae3b89d3f28048da',
  'Drame': NAS_PARTAGE + '0099a5f8d8db4280ac19574881a0ff47',
  'Fantastique, Fiction': NAS_PARTAGE + '0b39e4cf9df14a058b6199b0eab37e35',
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
