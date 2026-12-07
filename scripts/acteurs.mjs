// Remplissage de la colonne H « Acteurs » :
// pour chaque film sans acteurs, récupère les 4 premiers du générique TMDB.
// Les films du genre « Animation » sont ignorés (pas d'acteurs de doublage),
// SAUF ceux marqués « live action and animation » sur TMDB (vrais acteurs +
// animation) : ils sont listés séparément pour décision manuelle.
// Sortie : corrections_acteurs.csv et corrections_acteurs_animation.csv
// Usage : TMDB_API_KEY=... node scripts/acteurs.mjs

import { readFileSync, writeFileSync } from 'node:fs';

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

const vides = items.filter((f) => !String(f['Acteur'] || '').trim());
console.log(`Films sans « Acteurs » : ${vides.length}`);
const sansId = vides.filter((f) => !f.tmdb);
console.log(`Sans ID TMDB : ${sansId.length}`);

const ligne = (f, acteurs, source) =>
  [f.reference, f.FILMS, f['Année'] || '', acteurs, source].map((c) =>
    String(c ?? '').replace(/;/g, ',')
  );

const entete = 'reference;FILMS;Année;Acteurs;Source';
const lignes = [];
const lignesAnimation = [];
let ok = 0;
let echecs = 0;

for (const [i, f] of vides.entries()) {
  const estAnimation = String(f['Genre'] || '').includes('Animation');
  if (estAnimation) {
    // Seuls les hybrides « live action et animation » nous intéressent
    if (!f.tmdb) continue; // sans ID TMDB : vide par défaut
    const k = await appelTMDB(`/movie/${f.tmdb}/keywords`);
    const mots = (k?.keywords || []).map((x) => String(x.name || '').toLowerCase());
    if (mots.some((m) => m.includes('live action and animation'))) {
      const c = await appelTMDB(`/movie/${f.tmdb}/credits`);
      const noms = (c?.cast || [])
        .slice(0, 4)
        .map((x) => x.name)
        .join(', ');
      lignesAnimation.push(ligne(f, noms, 'Hybride live action/animation'));
    }
    await pause(250);
    continue;
  }

  if (!f.tmdb) {
    lignes.push(ligne(f, '', 'SANS ID TMDB'));
    echecs++;
    continue;
  }
  const c = await appelTMDB(`/movie/${f.tmdb}/credits`);
  const noms = (c?.cast || [])
    .slice(0, 4)
    .map((x) => x.name)
    .join(', ');
  if (noms) {
    ok++;
    lignes.push(ligne(f, noms, 'TMDB'));
  } else {
    echecs++;
    lignes.push(ligne(f, '', 'INTROUVABLE'));
  }
  if ((i + 1) % 50 === 0) console.log(`  ${i + 1}/${vides.length}…`);
  await pause(250);
}

writeFileSync(
  'corrections_acteurs.csv',
  '\uFEFF' + [entete, ...lignes.map((l) => l.join(';'))].join('\r\n')
);
writeFileSync(
  'corrections_acteurs_animation.csv',
  '\uFEFF' + [entete, ...lignesAnimation.map((l) => l.join(';'))].join('\r\n')
);
console.log(
  `\nTerminé : ${ok} remplis, ${echecs} échecs, ${lignesAnimation.length} animations hybrides à décider.`
);
