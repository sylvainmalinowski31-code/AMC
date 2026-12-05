// Audit des appariements TMDB : compare l'année de l'œuvre trouvée sur TMDB
// avec l'année du tableau. Sortie : matchs_a_revoir.csv (écart > 2 ans).
// Usage : TMDB_API_KEY=... node scripts/tmdb-audit-match.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(0);
}
const BASE = 'https://api.themoviedb.org/3';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(chemin) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(`${BASE}${chemin}?api_key=${KEY}`);
    if (res.status === 429) {
      await pause((parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

const cache = JSON.parse(readFileSync('scripts/tmdb-cache.json', 'utf-8'));
const entrees = Object.entries(cache).filter(([k, v]) => v.tmdb);
console.log(`entrées à auditer : ${entrees.length}`);

const lignes = ['reference;titre_tableau;annee_tableau;titre_tmdb;annee_tmdb;id_tmdb;ecart'];
let fait = 0;
let ecartes = 0;

for (const [ref, v] of entrees) {
  const type = ref.startsWith('S') ? 'tv' : 'movie';
  const d = await get(`/${type}/${v.tmdb}`);
  await pause(110);
  fait++;
  if (!d) continue;
  const date = type === 'movie' ? d.release_date : d.first_air_date;
  const annee = date ? parseInt(String(date).slice(0, 4), 10) : null;
  if (!annee) continue;
  const ecart = Math.abs(annee - v.y);
  if (ecart > 2) {
    ecartes++;
    const e = (s) => String(s ?? '').replaceAll(';', ',').replaceAll('\n', ' ');
    lignes.push([ref, e(v.t), v.y, e(d.title || d.name), annee, v.tmdb, ecart].join(';'));
  }
  if (fait % 1000 === 0) console.log(`${fait}/${entrees.length} (${ecartes} écarts)`);
}

writeFileSync('matchs_a_revoir.csv', '\uFEFF' + lignes.join('\r\n'), 'utf-8');
console.log(`Terminé : ${ecartes} appariements à revoir (sur ${entrees.length})`);
