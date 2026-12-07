// Remplissage de 3 colonnes en une passe TMDB :
//   - Durée (colonne D) : runtime TMDB -> format « HH:MM »
//   - Compositeur (colonne Q) : crew TMDB (musique) -> noms à virgules
//   - Box office (colonne E) : revenue TMDB -> millions de $
// Sorties : corrections_duree.csv, corrections_compositeur.csv,
//           corrections_boxoffice.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/complements.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const items = Array.isArray(films) ? films : films.films;

// Films où au moins une des 3 colonnes est vide
const cibles = items.filter(
  (f) =>
    !String(f['Durée'] || '').trim() ||
    !String(f['Compositeur'] || '').trim() ||
    f['Box Office'] === null || f['Box Office'] === undefined || f['Box Office'] === '' || f['Box Office'] === 0
);
console.log(`Films à traiter (au moins une colonne vide) : ${cibles.length}`);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function appelTMDB(chemin) {
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(`https://api.themoviedb.org/3${chemin}?api_key=${KEY}&language=fr-FR`);
    if (res.status === 429) {
      await pause((parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

const dureeFr = (min) => {
  if (!min) return '';
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
};
const enMillions = (usd) => {
  const m = usd / 1e6;
  if (m >= 100) return String(Math.round(m));
  if (m >= 10) return String(Math.round(m * 10) / 10).replace('.', ',');
  return String(Math.round(m * 100) / 100).replace('.', ',');
};

const checkpoint = 'scripts/complements-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités (checkpoint) : ${Object.keys(faits).length}`);

const res = { duree: [], compositeur: [], boxoffice: [] };

function traiter(f) {
  const ref = f.reference;
  if (faits[ref]) {
    const { d, c, b } = faits[ref];
    if (d !== null) res.duree.push(d);
    if (c !== null) res.compositeur.push(c);
    if (b !== null) res.boxoffice.push(b);
    return Promise.resolve();
  }
  return (async () => {
    const dureeVide = !String(f['Durée'] || '').trim();
    const compoVide = !String(f['Compositeur'] || '').trim();
    const boVide =
      f['Box Office'] === null || f['Box Office'] === undefined || f['Box Office'] === '' || f['Box Office'] === 0;

    if (!f.tmdb) {
      const ligne = (champ) => [ref, f.FILMS, f['Année'] || '', '', 'SANS ID TMDB'];
      if (dureeVide) res.duree.push(ligne());
      if (compoVide) res.compositeur.push(ligne());
      if (boVide) res.boxoffice.push(ligne());
      faits[ref] = { d: dureeVide ? ligne() : null, c: compoVide ? ligne() : null, b: boVide ? ligne() : null };
      return;
    }

    const besoinDetails = dureeVide || boVide;
    const [details, credits] = await Promise.all([
      besoinDetails ? appelTMDB(`/movie/${f.tmdb}`) : Promise.resolve(null),
      compoVide ? appelTMDB(`/movie/${f.tmdb}/credits`) : Promise.resolve(null),
    ]);

    const d = dureeVide
      ? details?.runtime
        ? [ref, f.FILMS, f['Année'] || '', dureeFr(details.runtime), 'TMDB']
        : [ref, f.FILMS, f['Année'] || '', '', 'PAS DE DURÉE TMDB']
      : null;
    const c = compoVide
      ? (() => {
          const noms = (credits?.crew || [])
            .filter((x) => ['Original Music Composer', 'Music', 'Music Director'].includes(x.job))
            .map((x) => x.name);
          const uniques = [...new Set(noms)].slice(0, 3).join(', ');
          return uniques
            ? [ref, f.FILMS, f['Année'] || '', uniques, 'TMDB']
            : [ref, f.FILMS, f['Année'] || '', '', 'PAS DE COMPOSITEUR TMDB'];
        })()
      : null;
    const b = boVide
      ? details?.revenue
        ? [ref, f.FILMS, f['Année'] || '', enMillions(details.revenue), 'TMDB']
        : [ref, f.FILMS, f['Année'] || '', '', 'PAS DE BOX OFFICE TMDB']
      : null;

    if (d) res.duree.push(d);
    if (c) res.compositeur.push(c);
    if (b) res.boxoffice.push(b);
    faits[ref] = { d, c, b };
    if (Object.keys(faits).length % 200 === 0) writeFileSync(checkpoint, JSON.stringify(faits));
  })();
}

const TAILLE_LOT = 6;
for (let i = 0; i < cibles.length; i += TAILLE_LOT) {
  await Promise.all(cibles.slice(i, i + TAILLE_LOT).map(traiter));
  if ((i + TAILLE_LOT) % 300 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, cibles.length)}/${cibles.length}…`);
}
writeFileSync(checkpoint, JSON.stringify(faits));

const ecrire = (fichier, entete, lignes) => {
  writeFileSync(
    fichier,
    '\uFEFF' + [entete, ...lignes.map((l) => l.map((x) => String(x ?? '').replace(/;/g, ',')).join(';'))].join('\r\n')
  );
};
ecrire('corrections_duree.csv', 'reference;FILMS;Année;Durée;Source', res.duree);
ecrire('corrections_compositeur.csv', 'reference;FILMS;Année;Compositeur;Source', res.compositeur);
ecrire('corrections_boxoffice.csv', 'reference;FILMS;Année;Box office (millions $);Source', res.boxoffice);
console.log(
  `Terminé : durée ${res.duree.length}, compositeur ${res.compositeur.length}, box office ${res.boxoffice.length}.`
);
