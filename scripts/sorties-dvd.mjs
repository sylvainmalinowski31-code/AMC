// Remplissage de la colonne U « Sortie dvd / blu ray / streaming » :
// pour chaque film sans date, récupère sur TMDB la sortie France :
//   1. physique (DVD/Blu-ray, type 5), 2. numérique (VOD/streaming, type 4) ;
// à défaut, la même chose dans le pays d'origine (à afficher en rouge).
// Sortie : corrections_sortie_dvd.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/sorties-dvd.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const items = Array.isArray(films) ? films : films.films;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function appelTMDB(chemin, langue = 'fr-FR') {
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(`https://api.themoviedb.org/3${chemin}?api_key=${KEY}&language=${langue}`);
    if (res.status === 429) {
      await pause((parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

function isoVersFr(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

// Date la plus ancienne d'un type donné (5 = physique, 4 = numérique)
function dateType(resultat, types) {
  const dates = (resultat?.release_dates || [])
    .filter((x) => types.includes(x.type) && x.release_date)
    .map((x) => x.release_date.slice(0, 10))
    .sort();
  return dates[0] || '';
}

const vides = items.filter((f) => !String(f['Sortie dvd / blu ray / streaming'] || '').trim());
console.log(`Films sans « Sortie dvd/blu ray/streaming » : ${vides.length}`);
const sansId = vides.filter((f) => !f.tmdb);
console.log(`Sans ID TMDB : ${sansId.length}`);

const lignes = [];
let fr = 0;
let origine = 0;
let echecs = 0;

// Point de reprise : les résultats déjà obtenus sont mémorisés par référence.
const checkpoint = 'scripts/sorties-dvd-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités (checkpoint) : ${Object.keys(faits).length}`);
let aEcrire = false;

function traiter(f) {
  if (faits[f.reference]) {
    const l = faits[f.reference];
    lignes.push(l);
    if (l[4].startsWith('FR')) fr++;
    else if (l[4].includes('ROUGE')) origine++;
    else echecs++;
    return Promise.resolve();
  }
  if (!f.tmdb) {
    const l = [f.reference, f.FILMS, f['Année'] || '', '', 'SANS ID TMDB', ''];
    faits[f.reference] = l;
    lignes.push(l);
    echecs++;
    aEcrire = true;
    return Promise.resolve();
  }
  return (async () => {
    const d = await appelTMDB(`/movie/${f.tmdb}/release_dates`);
    const resultat = d?.results || [];
    const frRes = resultat.find((r) => r.iso_3166_1 === 'FR');

    let date = dateType(frRes, [5]); // physique FR
    let source = 'FR dvd/bluray';
    let pays = '';
    if (!date) {
      date = dateType(frRes, [4]); // numérique FR
      if (date) source = 'FR streaming/VOD';
    }
    if (date) {
      fr++;
    } else {
      const detail = await appelTMDB(`/movie/${f.tmdb}`);
      const iso = detail?.production_countries?.[0]?.iso_3166_1 || '';
      const rOrigine =
        resultat.find((r) => r.iso_3166_1 === iso) ||
        resultat.find((r) => (r.release_dates || []).length);
      date = dateType(rOrigine, [5]) || dateType(rOrigine, [4]);
      if (date) {
        origine++;
        source = "Pays d'origine (ROUGE)";
        pays = iso;
      } else {
        echecs++;
        source = 'INTROUVABLE';
      }
    }

    lignes.push([f.reference, f.FILMS, f['Année'] || '', isoVersFr(date), source, pays]);
    faits[f.reference] = lignes[lignes.length - 1];
    aEcrire = true;
  })();
}

const TAILLE_LOT = 6;
for (let i = 0; i < vides.length; i += TAILLE_LOT) {
  await Promise.all(vides.slice(i, i + TAILLE_LOT).map(traiter));
  if (aEcrire) {
    writeFileSync(checkpoint, JSON.stringify(faits));
    aEcrire = false;
  }
  if ((i + TAILLE_LOT) % 300 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, vides.length)}/${vides.length}…`);
}
writeFileSync(checkpoint, JSON.stringify(faits));

const csv = [
  'reference;FILMS;Année;Sortie dvd / blu ray / streaming;Source;Pays date',
  ...lignes.map((l) => l.map((c) => String(c ?? '').replace(/;/g, ',')).join(';')),
].join('\r\n');
writeFileSync('corrections_sortie_dvd.csv', '\uFEFF' + csv);
console.log(`\nTerminé : ${fr} FR, ${origine} pays d'origine (rouge), ${echecs} échecs -> corrections_sortie_dvd.csv`);
