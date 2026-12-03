// ——— Lien NAS : modèle d'URL configurable ———
// Le navigateur bloque les liens SMB (\\192.168.1.XX\...), donc :
//  - si un modèle d'URL http(s) est configuré (Plex, Jellyfin, File Station…),
//    un clic ouvre la fiche sur le NAS ;
//  - sinon, on propose la copie du chemin du fichier.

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
