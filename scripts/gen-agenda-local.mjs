// Régénère UNIQUEMENT public/data/agenda.json à partir des films/series
// locaux (public/data/*.json) et des onglets Vu F / Vu S du classeur du site.
// Évite de resynchroniser films.json / series.json depuis le miroir,
// qui peut être en retard sur le classeur AMC.
// Usage : node scripts/gen-agenda-local.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { construireAgenda } from './sync-sheet.mjs';

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const series = JSON.parse(readFileSync('public/data/series.json', 'utf-8'));

const agenda = await construireAgenda(films, series);
const cible = 'public/data/agenda.json';
const avant = readFileSync(cible, 'utf-8');
const apres = JSON.stringify(agenda);
if (avant === apres) {
  console.log(`agenda : inchangé (${agenda.filmsVu.length} films, ${agenda.seriesVu.length} séries, ${agenda.enCours.length} en cours, ${agenda.filmsRecents.length} films récents, ${agenda.finisAnnee.length} finis cette année)`);
} else {
  writeFileSync(cible, apres);
  console.log(`agenda : mis à jour (${agenda.filmsVu.length} films vus, ${agenda.seriesVu.length} séries, ${agenda.enCours.length} en cours, ${agenda.filmsRecents.length} films récents, ${agenda.finisAnnee.length} finis cette année)`);
}
