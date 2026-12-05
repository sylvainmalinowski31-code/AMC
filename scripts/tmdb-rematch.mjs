// Ré-appariement TMDB des œuvres mal appariées (lues dans matchs_a_revoir.csv).
// Recherche contrainte par l'année du tableau : on n'accepte qu'un résultat
// dont l'année est à ±1 de l'année du tableau. Sinon, l'œuvre est marquée
// sans correspondance (echec) — le site affichera alors un fallback neutre.
// Met à jour scripts/tmdb-cache.json. Puis relancer tmdb-enrich.mjs pour
// régénérer les données du site.
// Usage : TMDB_API_KEY=... node scripts/tmdb-rematch.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(0);
}
const BASE = 'https://api.themoviedb.org/3';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function appelTMDB(chemin, params) {
  const url = `${BASE}${chemin}?api_key=${KEY}&language=fr-FR&${new URLSearchParams(params)}`;
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(url);
    if (res.status === 429) {
      await pause((parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

function normaliser(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// « Jeanne d'Arc 1900 » -> « Jeanne d'Arc » (l'année en fin de titre fait
// partie de la convention de nommage du tableau, pas du titre TMDB)
function titreNettoye(t) {
  return String(t || '')
    .replace(/\s+\d{4}\s*$/, '')
    .trim();
}

const cache = JSON.parse(readFileSync('scripts/tmdb-cache.json', 'utf-8'));
const csv = readFileSync('matchs_a_revoir.csv', 'utf-8').replace(/^\uFEFF/, '');
const lignes = csv.split('\r\n').filter(Boolean).slice(1);
console.log(`œuvres à ré-apparier : ${lignes.length}`);

let corrige = 0, sansCorrespondance = 0, echecsReq = 0;

for (const ligne of lignes) {
  const [ref, , anneeStr] = ligne.split(';');
  const v = cache[ref];
  if (!v) continue;
  const annee = parseInt(anneeStr, 10);
  const type = ref.startsWith('S') ? 'tv' : 'movie';

  const titre = titreNettoye(v.t);
  const tentatives = [
    type === 'movie'
      ? { chemin: '/search/movie', params: { query: titre, year: annee } }
      : { chemin: '/search/tv', params: { query: titre, first_air_date_year: annee } },
    type === 'movie'
      ? { chemin: '/search/movie', params: { query: titre } }
      : { chemin: '/search/tv', params: { query: titre } },
  ];

  let choisi = null;
  for (const t of tentatives) {
    const data = await appelTMDB(t.chemin, t.params);
    await pause(120);
    const resultats = (data && data.results) || [];
    const dansLaPlage = resultats.filter((r) => {
      const date = type === 'movie' ? r.release_date : r.first_air_date;
      const a = date ? parseInt(String(date).slice(0, 4), 10) : null;
      return a && Math.abs(a - annee) <= 1;
    });
    if (dansLaPlage.length) {
      const nTitre = normaliser(titre);
      choisi =
        dansLaPlage.find((r) => normaliser(r.title || r.name || '') === nTitre) ||
        dansLaPlage.sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0];
      break;
    }
  }

  if (choisi) {
    cache[ref] = {
      t: v.t,
      y: v.y,
      tmdb: choisi.id,
      affiche: choisi.poster_path || null,
      bande: choisi.backdrop_path || null,
      synopsis: (choisi.overview || '').trim() || null,
      note_tmdb: choisi.vote_average ? Math.round(choisi.vote_average * 10) / 10 : null,
    };
    corrige++;
  } else {
    cache[ref] = { t: v.t, y: v.y, echec: true };
    sansCorrespondance++;
  }
  if ((corrige + sansCorrespondance + echecsReq) % 100 === 0) {
    console.log(`${corrige + sansCorrespondance}/${lignes.length} (corrigés: ${corrige}, sans match: ${sansCorrespondance})`);
  }
}

writeFileSync('scripts/tmdb-cache.json', JSON.stringify(cache));
console.log(`Ré-appariement terminé : ${corrige} corrigés, ${sansCorrespondance} sans correspondance fiable, ${echecsReq} échecs réseau`);
