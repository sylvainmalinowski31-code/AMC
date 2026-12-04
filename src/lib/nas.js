// ——— Lien NAS : modèle d'URL configurable ———
// Le navigateur bloque les liens SMB (\\192.168.1.XX\...), donc :
//  - lien direct par œuvre si la colonne « Lien NAS » du tableau est remplie ;
//  - sinon lien du DOSSIER du genre principal (partages UGREEN, voir DOSSIERS_GENRE) ;
//  - sinon modèle d'URL http(s) configurable (Réglages) ;
//  - sinon, copie du chemin du fichier.

export const DOSSIERS_GENRE = {
  // 'Drame': 'https://…share-download/?id=…',
  // 'Comédie': '…',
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
