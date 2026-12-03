// Enrichissement TMDB : affiches, synopsis, notes -> intégré aux données du site.
// Nécessite la variable d'environnement TMDB_API_KEY (sinon, ne fait rien).
// Les résultats sont mis en cache dans scripts/tmdb-cache.json pour ne jamais
// re-questionner TMDB pour une œuvre déjà traitée.

import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
const LIMITE = process.argv.includes('--limite')
  ? parseInt(process.argv[process.argv.indexOf('--limite') + 1], 10)
  : Infinity;
const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';
const FICHIERS = [
  ['public/data/films.json', 'movie'],
  ['public/data/series.json', 'tv'],
];

if (!KEY) {
  console.log('TMDB_API_KEY absente — enrichissement ignoré.');
  process.exit(0);
}

const cacheFichier = 'scripts/tmdb-cache.json';
const cache = existsSync(cacheFichier) ? JSON.parse(readFileSync(cacheFichier, 'utf-8')) : {};

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let quota429 = 0;

async function appelTMDB(chemin, params) {
  const url = `${BASE}${chemin}?api_key=${KEY}&language=fr-FR&${new URLSearchParams(params)}`;
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(url);
    if (res.status === 429) {
      quota429++;
      const attente = (parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000;
      await pause(attente);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

async function chercher(item, type) {
  const titre = String(item.FILMS || '').trim();
  if (!titre) return null;
  const annee =
    type === 'movie'
      ? item['Année']
      : item['Année']; // série : année de début

  const tentatives = [];
  if (annee >= 1900 && annee <= 2100) {
    tentatives.push(
      type === 'movie'
        ? { chemin: '/search/movie', params: { query: titre, year: annee } }
        : { chemin: '/search/tv', params: { query: titre, first_air_date_year: annee } }
    );
  }
  tentatives.push(
    type === 'movie'
      ? { chemin: '/search/movie', params: { query: titre } }
      : { chemin: '/search/tv', params: { query: titre } }
  );
  const titreOriginal = item['Titre original'];
  if (titreOriginal && titreOriginal !== titre) {
    tentatives.push(
      type === 'movie'
        ? { chemin: '/search/movie', params: { query: titreOriginal } }
        : { chemin: '/search/tv', params: { query: titreOriginal } }
    );
  }

  for (const t of tentatives) {
    const data = await appelTMDB(t.chemin, t.params);
    await pause(120); // ~8 requêtes/s, débit raisonnable
    const resultats = (data && data.results) || [];
    if (resultats.length) {
      // préférer un résultat dont le titre ressemble, sinon le premier (le mieux classé)
      const nTitre = normaliser(titre);
      const bon =
        resultats.find((r) => normaliser(r.title || r.name || '') === nTitre) || resultats[0];
      return {
        tmdb: bon.id,
        affiche: bon.poster_path || null,
        bande: bon.backdrop_path || null,
        synopsis: (bon.overview || '').trim() || null,
        note_tmdb: bon.vote_average ? Math.round(bon.vote_average * 10) / 10 : null,
      };
    }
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

let traite = 0, nouveaux = 0, echecs = 0, ignores = 0;

for (const [fichier, type] of FICHIERS) {
  const items = JSON.parse(readFileSync(fichier, 'utf-8'));
  for (const item of items) {
    if (traite >= LIMITE) break;
    const ref = item.reference;
    if (!ref) continue;
    const memoire = cache[ref];
    // déjà enrichi et titre inchangé ?
    if (memoire && memoire.t === String(item.FILMS) && memoire.y === item['Année']) {
      ignores++;
      continue;
    }
    traite++;
    const resultat = await chercher(item, type);
    if (resultat) {
      cache[ref] = { t: String(item.FILMS), y: item['Année'], ...resultat };
      nouveaux++;
    } else {
      cache[ref] = { t: String(item.FILMS), y: item['Année'], echec: true };
      echecs++;
    }
  }
  // intégration dans les données du site
  for (const item of items) {
    const c = cache[item.reference];
    if (!c) continue;
    item.tmdb = c.echec ? null : c.tmdb;
    item.affiche = c.affiche ? `${IMG}/w500${c.affiche}` : null;
    item.bande = c.bande ? `${IMG}/w780${c.bande}` : null;
    item.synopsis = c.synopsis || null;
    item.note_tmdb = c.note_tmdb ?? null;
  }
  writeFileSync(fichier, JSON.stringify(items));
  console.log(`${fichier} : ${items.length} items intégrés`);
  if (traite >= LIMITE) break;
}

writeFileSync(cacheFichier, JSON.stringify(cache));
console.log(
  `TMDB : ${nouveaux} nouveaux, ${echecs} sans correspondance, ${ignores} déjà en cache` +
    (quota429 ? `, ${quota429} ralentissements (429)` : '')
);
