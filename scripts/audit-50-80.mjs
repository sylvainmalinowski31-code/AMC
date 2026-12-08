// Audit des films 1950-1989 sans date de sortie ciné fr NI dvd/bluray :
// pour chacun, compare le tableau (réalisateur, acteurs) avec TMDB et
// récupère les dates TMDB (sortie FR salle, vidéo FR — les dates futures
// sont marquées PARASITE), plus le box office si connu.
// Sortie : audit_films_50_80.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/audit-50-80.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const CHEMIN_SHEET = process.argv[2] || '/tmp/amc3-films.csv';
const csvText = readFileSync(CHEMIN_SHEET, 'utf-8');
// Parseur CSV complet (champs entre guillemets, virgules et retours à la
// ligne internes)
function parseCsv(text) {
  const recs = [];
  let row = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; recs.push(row); row = []; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); recs.push(row); }
  return recs;
}
const rows = parseCsv(csvText.replace(/^\uFEFF/, ''));
const entete = rows[0].map((h) => h.trim());
const data = rows.slice(1);
const idx = Object.fromEntries(entete.map((h, i) => [h.trim(), i]));

const cibles = data.filter((r) => {
  const annee = parseInt(r[idx['Année']], 10);
  return (
    r[idx['FILMS']]?.trim() &&
    annee >= 1950 && annee <= 1989 &&
    !r[idx['Sortie ciné fr']]?.trim() &&
    !r[idx['Sortie dvd / blu ray / streaming']]?.trim()
  );
});
console.log(`Films à auditer : ${cibles.length}`);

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

const isoFr = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

const ADELYS = '2026-12-07'; // date du jour : une date vidéo postérieure = parasite
const checkpoint = 'scripts/audit-50-80-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités : ${Object.keys(faits).length}`);

const lignes = [];
const ENTETE =
  'reference;FILMS;Année;Réal tableau;Réal TMDB;RÉAL DIFFÉRENT?;Acteurs tableau;Acteurs TMDB (top 5);Date ciné fr TMDB;Date vidéo FR TMDB;VIDÉO PARASITE (future)?;Box office TMDB (M$);tmdb id';

function traiter(r) {
  const ref = r[idx['reference']];
  if (faits[ref]) {
    lignes.push(faits[ref]);
    return Promise.resolve();
  }
  return (async () => {
    const titre = r[idx['FILMS']];
    const annee = parseInt(r[idx['Année']], 10);
    // retrouve l'ID TMDB via films.json (fiable) sinon recherche
    let tmdbId = ficheId(ref);
    if (!tmdbId) {
      const s = await appelTMDB('/search/movie', { query: titre, year: annee });
      tmdbId = s?.results?.[0]?.id || '';
    }
    let ligne;
    if (!tmdbId) {
      ligne = [ref, titre, annee, r[idx['Réalisateur']] || '', '', '', r[idx['Acteurs']] || '', '', '', '', '', '', ''];
    } else {
      const [details, rd, cr] = await Promise.all([
        appelTMDB(`/movie/${tmdbId}`),
        appelTMDB(`/movie/${tmdbId}/release_dates`),
        appelTMDB(`/movie/${tmdbId}/credits`),
      ]);
      const realTmdb = (cr?.crew || []).filter((x) => x.job === 'Director').map((x) => x.name).join(', ');
      const realTableau = (r[idx['Réalisateur']] || '').trim();
      const diffReal = realTmdb && normalise(realTableau) !== normalise(realTmdb) ? 'OUI' : '';
      const acteursTmdb = (cr?.cast || []).slice(0, 5).map((x) => x.name).join(', ');
      const fr = (rd?.results || []).find((x) => x.iso_3166_1 === 'FR');
      const salle = (fr?.release_dates || []).filter((x) => x.type === 3 && x.release_date).map((x) => x.release_date.slice(0, 10)).sort()[0] || '';
      const videos = (fr?.release_dates || [])
        .filter((x) => [4, 5].includes(x.type) && x.release_date)
        .map((x) => x.release_date.slice(0, 10))
        .sort();
      const video = videos[0] || '';
      const parasite = video && video > ADELYS ? 'OUI' : '';
      const bo = details?.revenue ? enMillions(details.revenue) : '';
      ligne = [
        ref, titre, annee,
        realTableau, realTmdb, diffReal,
        r[idx['Acteurs']] || '', acteursTmdb,
        isoFr(salle), isoFr(video), parasite, bo, tmdbId,
      ];
    }
    lignes.push(ligne);
    faits[ref] = ligne;
    if (Object.keys(faits).length % 100 === 0) writeFileSync(checkpoint, JSON.stringify(faits));
  })();
}

import filmsJson from '../public/data/films.json' with { type: 'json' };
const items = Array.isArray(filmsJson) ? filmsJson : filmsJson.films;
const idsParRef = new Map(items.map((f) => [f.reference, f.tmdb]));
function ficheId(ref) {
  return idsParRef.get(ref) || '';
}
function normalise(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
function enMillions(usd) {
  const m = usd / 1e6;
  if (m >= 100) return String(Math.round(m));
  if (m >= 10) return String(Math.round(m * 10) / 10).replace('.', ',');
  return String(Math.round(m * 100) / 100).replace('.', ',');
}

const TAILLE_LOT = 6;
for (let i = 0; i < cibles.length; i += TAILLE_LOT) {
  await Promise.all(cibles.slice(i, i + TAILLE_LOT).map(traiter));
  if ((i + TAILLE_LOT) % 120 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, cibles.length)}/${cibles.length}…`);
}
writeFileSync(checkpoint, JSON.stringify(faits));

writeFileSync(
  'audit_films_50_80.csv',
  '\uFEFF' + [ENTETE, ...lignes.map((l) => l.map((x) => String(x ?? '').replace(/;/g, ',')).join(';'))].join('\r\n')
);
const diffs = lignes.filter((l) => l[5] === 'OUI').length;
console.log(`\nTerminé : ${lignes.length} lignes, ${diffs} réalisateurs différents entre tableau et TMDB -> audit_films_50_80.csv`);
