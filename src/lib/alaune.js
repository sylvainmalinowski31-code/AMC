// ——— « À la une » automatique ———
// Logique des sites éditoriaux : quand une sortie majeure approche, on met en
// avant les anciens opus de la même franchise (« Redécouvrez Dune 1 et 2 avant
// Dune 3 au cinéma »). Tiré uniquement des données du tableau, sans service externe.

import { parseDateFr, AUJOURDHUI, joursEntre, formateDateFr } from './dates.js';

const HORIZON_SORTIES_J = 90; // sorties cinéma prises en compte
const MAX_SORTIES = 3;        // nombre de sorties à traiter
const MAX_OPUS_PAR_SORTIE = 2;

export function genererAlauneAuto(films, statuts) {
  // 1. Prochaines sorties cinéma AVEC franchise (non vues), les plus proches d'abord
  const sorties = films
    .map((f) => ({ film: f, date: parseDateFr(f['Sortie ciné fr']) }))
    .filter(({ film, date }) => {
      if (!date || !film.reference || !film.Franchise) return false;
      const st = statuts[film.reference] || {};
      if (st.s || film['VU Sylvain']) return false;
      const ecart = joursEntre(date, AUJOURDHUI);
      return ecart >= 0 && ecart <= HORIZON_SORTIES_J;
    })
    .sort((a, b) => a.date - b.date)
    .slice(0, MAX_SORTIES);

  const resultat = [];
  const vus = new Set();

  for (const { film, date } of sorties) {
    // 2. Les autres opus de la même franchise, les plus récents d'abord
    const opus = films
      .filter(
        (f) =>
          f.reference &&
          f.reference !== film.reference &&
          f.Franchise === film.Franchise
      )
      .sort((a, b) => (b['Année'] || 0) - (a['Année'] || 0))
      .slice(0, MAX_OPUS_PAR_SORTIE);

    for (const op of opus) {
      if (vus.has(op.reference)) continue;
      vus.add(op.reference);
      resultat.push({
        ref: op.reference,
        commentaire: `Avant ${film.FILMS} au cinéma le ${formateDateFr(date)}`,
        origine: 'auto',
      });
    }
  }
  return resultat;
}
