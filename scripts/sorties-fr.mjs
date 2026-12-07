// Remplissage de la colonne T « Sortie ciné fr » :
// pour chaque film sans date, récupère la date de sortie France (salle) sur TMDB ;
// à défaut, la date de sortie du pays d'origine (à afficher en rouge).
// Sortie : corrections_sortie_fr.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/sorties-fr.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const items = Array.isArray(films) ? films : films.films;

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

function isoVersFr(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

const vides = items.filter((f) => !String(f['Sortie ciné fr'] || '').trim());
console.log(`Films sans « Sortie ciné fr » : ${vides.length}`);
const sansId = vides.filter((f) => !f.tmdb);
console.log(`Sans ID TMDB : ${sansId.length}`);

const lignes = [];
let frTrouvees = 0;
let paysOrigine = 0;
let echecs = 0;

for (const [i, f] of vides.entries()) {
  if (!f.tmdb) {
    lignes.push([f.reference, f.FILMS, f['Année'] || '', '', 'SANS ID TMDB', '']);
    echecs++;
    continue;
  }
  const d = await appelTMDB(`/movie/${f.tmdb}/release_dates`);
  const resultat = d?.results || [];
  const fr = resultat.find((r) => r.iso_3166_1 === 'FR');
  const dateTheatricale = (r) =>
    (r?.release_dates || [])
      .filter((x) => x.type === 3 && x.release_date)
      .map((x) => x.release_date.slice(0, 10))
      .sort()[0] || '';
  const premiereDate = (r) =>
    (r?.release_dates || [])
      .filter((x) => x.release_date)
      .map((x) => x.release_date.slice(0, 10))
      .sort()[0] || '';

  let date = dateTheatricale(fr);
  let source = 'FR salle';
  let paysMarqueur = '';

  if (date) {
    frTrouvees++;
  } else {
    // Pas de sortie France : date du pays d'origine (préférence salle)
    const detail = await appelTMDB(`/movie/${f.tmdb}`);
    const paysOrigineIso = detail?.production_countries?.[0]?.iso_3166_1 || '';
    const rOrigine =
      resultat.find((r) => r.iso_3166_1 === paysOrigineIso) ||
      resultat.find((r) => (r.release_dates || []).length);
    date = dateTheatricale(rOrigine) || premiereDate(rOrigine);
    if (date) {
      paysOrigine++;
      source = "Pays d'origine (ROUGE)";
      paysMarqueur = paysOrigineIso;
    } else {
      echecs++;
      source = 'INTROUVABLE';
    }
  }

  lignes.push([f.reference, f.FILMS, f['Année'] || '', isoVersFr(date), source, paysMarqueur]);
  if ((i + 1) % 50 === 0) console.log(`  ${i + 1}/${vides.length}…`);
  await pause(250);
}

const csv = [
  'reference;FILMS;Année;Sortie ciné fr;Source;Pays date',
  ...lignes.map((l) => l.map((c) => String(c ?? '').replace(/;/g, ',')).join(';')),
].join('\r\n');
writeFileSync('corrections_sortie_fr.csv', '\uFEFF' + csv);
console.log(
  `\nTerminé : ${frTrouvees} FR, ${paysOrigine} pays d'origine (rouge), ${echecs} échecs -> corrections_sortie_fr.csv`
);
