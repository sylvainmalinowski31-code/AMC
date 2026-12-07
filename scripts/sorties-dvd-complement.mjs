// Complément sorties dvd : pour les films restés INTROUVABLE dans
// corrections_sortie_dvd.csv (aucune sortie vidéo FR ni pays d'origine),
// cherche la première sortie physique (type 5) puis numérique (type 4)
// dans n'importe quel pays (remasters, Blu-ray, 4K étrangers).
// Sortie : corrections_sortie_dvd_complement.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/sorties-dvd-complement.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const items = Array.isArray(films) ? films : films.films;
const parRef = new Map(items.map((f) => [f.reference, f]));

const prec = readFileSync('corrections_sortie_dvd.csv', 'utf-8').replace(/^\uFEFF/, '');
const precRows = prec.split('\r\n').filter(Boolean).slice(1).map((l) => l.split(';'));
const cibles = precRows.filter((r) => r[4] === 'INTROUVABLE' && parRef.get(r[0])?.tmdb);
console.log(`Films INTROUVABLE à retenter : ${cibles.length}`);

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

function premiereDateType(resultat, types) {
  const dates = (resultat?.release_dates || [])
    .filter((x) => types.includes(x.type) && x.release_date)
    .map((x) => ({ d: x.release_date.slice(0, 10), pays: resultat.iso_3166_1 }))
    .sort((a, b) => a.d.localeCompare(b.d));
  return dates[0] || null;
}

const checkpoint = 'scripts/sorties-dvd2-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités : ${Object.keys(faits).length}`);

const lignes = [];
let trouves = 0;
let echecs = 0;

function traiter(r) {
  const ref = r[0];
  if (faits[ref]) {
    lignes.push(faits[ref]);
    if (faits[ref][3]) trouves++;
    else echecs++;
    return Promise.resolve();
  }
  return (async () => {
    const f = parRef.get(ref);
    const d = await appelTMDB(`/movie/${f.tmdb}/release_dates`);
    const resultat = d?.results || [];
    const candidates = resultat
      .map((res) => premiereDateType(res, [5]) || premiereDateType(res, [4]))
      .filter(Boolean)
      .sort((a, b) => a.d.localeCompare(b.d));
    const c = candidates[0];
    let ligne;
    if (c) {
      ligne = [ref, r[1], r[2], isoVersFr(c.d), `Sortie vidéo à l'étranger ${c.pays} (ROUGE)`, c.pays];
      trouves++;
    } else {
      ligne = [ref, r[1], r[2], '', 'INTROUVABLE', ''];
      echecs++;
    }
    lignes.push(ligne);
    faits[ref] = ligne;
    writeFileSync(checkpoint, JSON.stringify(faits));
  })();
}

const TAILLE_LOT = 6;
for (let i = 0; i < cibles.length; i += TAILLE_LOT) {
  await Promise.all(cibles.slice(i, i + TAILLE_LOT).map(traiter));
  if ((i + TAILLE_LOT) % 300 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, cibles.length)}/${cibles.length}…`);
}

const csv = [
  'reference;FILMS;Année;Sortie dvd / blu ray / streaming;Source;Pays date',
  ...lignes.map((l) => l.map((x) => String(x ?? '').replace(/;/g, ',')).join(';')),
].join('\r\n');
writeFileSync('corrections_sortie_dvd_complement.csv', '\uFEFF' + csv);
console.log(`\nTerminé : ${trouves} trouvés (vidéo étrangère), ${echecs} toujours introuvables.`);
