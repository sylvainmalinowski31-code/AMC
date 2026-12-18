// Synchronisation Google Sheet -> public/data/*.json
// Exécuté localement (node scripts/sync-sheet.mjs) ou par GitHub Actions chaque jour.
// Le Sheet doit être partagé « Toute personne disposant du lien — Lecteur ».

const SHEET_ID = '1YjAVLGEABMhjCfOwl0T6JLF5hfDfPDWSPoncqz337UM';
const GID_FILMS = '0';
const GID_SERIES = '1273259431';

import { writeFileSync, readFileSync, existsSync } from 'node:fs';

// ——— CSV (gestion des guillemets et retours à la ligne embarqués) ———
function parseCSV(texte) {
  const lignes = [];
  let ligne = [], champ = '', entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') { champ += '"'; i++; }
        else entreGuillemets = false;
      } else champ += c;
    } else if (c === '"') entreGuillemets = true;
    else if (c === ',') { ligne.push(champ); champ = ''; }
    else if (c === '\n') { ligne.push(champ); lignes.push(ligne); ligne = []; champ = ''; }
    else if (c === '\r') { /* ignoré */ }
    else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}

function conv(v) {
  if (v == null) return null;
  v = v.trim();
  if (v === '' || v === '/') return null;
  if (/^-?\d+$/.test(v)) return parseInt(v, 10);
  if (/^-?\d+,\d+$/.test(v)) return parseFloat(v.replace(',', '.'));
  return v;
}

async function fetchCSV(gid) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Export CSV gid=${gid} : HTTP ${res.status}`);
  return res.text();
}

// ——— FILMS ———
const REMAP_FILMS = { 'Box office': 'Box Office', Acteurs: 'Acteur', Critique: 'Ma critique' };

function convertirFilms(csv) {
  const lignes = parseCSV(csv);
  const entetes = lignes[0].map((e) => REMAP_FILMS[e.trim()] || e.trim());
  const films = [];
  for (let i = 1; i < lignes.length; i++) {
    const row = lignes[i];
    if (!row || !row.some((c) => c.trim())) continue;
    const d = {};
    entetes.forEach((e, j) => { if (j < row.length) d[e] = conv(row[j]); });
    if (d.FILMS) films.push(d);
  }
  return films;
}

// ——— SÉRIES ———
const REMAP_SERIES = {
  Ref: 'reference',
  'SÉRIES': 'FILMS',
  'Années': 'Année',
  'Note IMDB': 'Note_IMDB',
  'Ma Note': 'Ma note',
  'Taille Disque': 'Go',
  'Genre2': 'Genre 2nd',
  'Critique': 'Ma critique',
  'Prod / Diffusion': 'Prod',
  'Visionage': 'Visionnage',
  'LIEN DISQUE': 'Lien disque',
};

function convertirSeries(csv) {
  const lignes = parseCSV(csv);
  const entetes = lignes[0].map((e) => REMAP_SERIES[e.replace(/\s+/g, ' ').trim()] || e.replace(/\s+/g, ' ').trim());
  const series = [];
  for (let i = 1; i < lignes.length; i++) {
    const row = lignes[i];
    if (!row || !row.some((c) => c.trim())) continue;
    let d = {};
    entetes.forEach((e, j) => { if (j < row.length && e) d[e] = conv(row[j]); });
    const titre = d.FILMS;
    if (!titre) continue;
    d = Object.fromEntries(Object.entries(d).filter(([k]) => k));
    d.FILMS = titre;
    const vu = d.Vu;
    d['Vu saisons'] = vu;
    d['VU Sylvain'] = (typeof vu === 'number' && vu > 0) || vu === 'Oui' ? 1 : 0;
    d.type = 'serie';
    series.push(d);
  }
  return series;
}

// ——— Agenda : onglets Vu F (journal films) et Vu S (saisons de séries) ———
async function fetchSheet(nom) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(nom)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Onglet ${nom} : HTTP ${res.status}`);
  return res.text();
}

function normaliserTitre(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function dateFrVersIso(d) {
  const m = String(d || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

async function construireAgenda(films, series) {
  const indexFilms = new Map();
  for (const f of films) indexFilms.set(normaliserTitre(f.FILMS) + '|' + (f['Année'] || ''), f);
  const indexFilmsTitre = new Map();
  for (const f of films) indexFilmsTitre.set(normaliserTitre(f.FILMS), f);
  const indexSeries = new Map();
  for (const s of series) indexSeries.set(normaliserTitre(s.FILMS), s);

  let filmsVu = [];
  try {
    const lignes = parseCSV(await fetchSheet('Vu F'));
    for (const r of lignes) {
      if (!/^\d{7,8}$/.test((r[0] || '').trim())) continue; // lignes de journal uniquement (année+numéro)
      const iso = dateFrVersIso(r[1]);
      if (!iso) continue;
      const annee = (r[6] || '').trim();
      const f = indexFilms.get(normaliserTitre(r[2]) + '|' + annee) || indexFilmsTitre.get(normaliserTitre(r[2]));
      filmsVu.push({
        date: iso,
        titre: String(f?.FILMS || r[2] || '').trim(),
        ref: f?.reference || null,
        affiche: f?.affiche || null,
        lieu: (r[3] || '').trim() || null,
        maNote: (r[5] || '').trim() || null,
        annee: annee || null,
      });
    }
    filmsVu.sort((a, b) => b.date.localeCompare(a.date));
  } catch (e) {
    console.log(`Onglet Vu F ignoré (${e.message})`);
  }

  // Vu S : une ligne par saison, regroupée par série (dernière saison vue d'abord)
  const seriesParTitre = new Map();
  const anneeCourante = new Date().getFullYear();
  try {
    const lignes = parseCSV(await fetchSheet('Vu S'));
    const entetes = lignes[0].map((e) => e.replace(/\s+/g, ' ').trim());
    const iT = entetes.indexOf('SÉRIES');
    const iAnneeFin = entetes.indexOf('Année fin de saison');
    const iSaison = entetes.indexOf('Saison');
    const iTotal = entetes.indexOf('Épisodes totaux'); // H : épisodes de la saison
    const iVu = entetes.indexOf('Vu'); // G : épisodes vus
    const iDate = entetes.indexOf('Dernier épisode');
    const iPct = entetes.indexOf('vu %'); // L
    for (const r of lignes.slice(1)) {
      const titre = (r[iT] || '').trim();
      const saison = parseInt(r[iSaison], 10);
      if (!titre || !saison) continue;
      const vu = parseInt(r[iVu], 10) || 0;
      const total = parseInt(r[iTotal], 10) || saison;
      const date = dateFrVersIso(r[iDate]);
      const anneeFin = parseInt((r[iAnneeFin] || '').trim(), 10) || (date ? parseInt(date.slice(0, 4), 10) : null);
      const pctBrut = parseFloat(String(r[iPct] || '').replace(',', '.'));
      const pct = isNaN(pctBrut) ? (total ? Math.round((vu / total) * 100) : 0) : pctBrut;
      const entree = {
        titre,
        ref: indexSeries.get(normaliserTitre(titre))?.reference || null,
        affiche: indexSeries.get(normaliserTitre(titre))?.affiche || null,
        saison,
        vu,
        total,
        date,
        anneeFin,
        pct,
      };
      const existante = seriesParTitre.get(normaliserTitre(titre));
      // on garde la saison la plus récemment regardée
      if (!existante || (date && existante.date && date > existante.date) || (date && !existante.date)) {
        seriesParTitre.set(normaliserTitre(titre), entree);
      }
    }
  } catch (e) {
    console.log(`Onglet Vu S ignoré (${e.message})`);
  }

  const seriesVu = [...seriesParTitre.values()].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  // En cours : épisodes vus (G) strictement inférieurs aux épisodes totaux (H)
  const enCours = seriesVu.filter((s) => s.vu > 0 && s.vu < s.total);
  // Saisons vues à 100 % dans l'année (colonne L = 100, fin de saison dans l'année)
  const finisAnnee = seriesVu.filter(
    (s) => s.vu > 0 && s.vu >= s.total && (s.pct >= 100 || s.vu >= s.total) && s.anneeFin === anneeCourante
  );

  // Les 20 derniers films vus (Vu F, colonne C), du plus récent au plus ancien
  const filmsRecents = filmsVu.slice(0, 20);

  return { filmsVu, seriesVu, enCours, finisAnnee, filmsRecents };
}

// ——— Exécution (uniquement en exécution directe : node scripts/sync-sheet.mjs) ———
export async function principal() {
const [csvFilms, csvSeries] = await Promise.all([fetchCSV(GID_FILMS), fetchCSV(GID_SERIES)]);
const films = convertirFilms(csvFilms);
const series = convertirSeries(csvSeries);

const cibleFilms = 'public/data/films.json';
const cibleSeries = 'public/data/series.json';

let changements = [];
for (const [donnees, cible, nom] of [[films, cibleFilms, 'films'], [series, cibleSeries, 'séries']]) {
  const avant = readFileSync(cible, 'utf-8');
  const apres = JSON.stringify(donnees);
  if (avant === apres) {
    console.log(`${nom} : inchangé (${donnees.length})`);
  } else {
    writeFileSync(cible, apres);
    changements.push(nom);
    console.log(`${nom} : mis à jour (${donnees.length} lignes)`);
  }
}
console.log(changements.length ? `CHANGEMENT: ${changements.join(', ')}` : 'AUCUN CHANGEMENT');

// Agenda (Vu F + Vu S) — un échec de ces onglets ne bloque pas la sync films/séries
try {
  const agenda = await construireAgenda(films, series);
  const cibleAgenda = 'public/data/agenda.json';
  const avant = existsSync(cibleAgenda) ? readFileSync(cibleAgenda, 'utf-8') : '';
  const apres = JSON.stringify(agenda);
  if (avant === apres) {
    console.log(`agenda : inchangé (${agenda.filmsVu.length} films, ${agenda.seriesVu.length} séries)`);
  } else {
    writeFileSync(cibleAgenda, apres);
    changements.push('agenda');
    console.log(`agenda : mis à jour (${agenda.filmsVu.length} films vus, ${agenda.seriesVu.length} séries, ${agenda.enCours.length} en cours)`);
  }
  console.log(changements.length ? `CHANGEMENT: ${changements.join(', ')}` : 'AUCUN CHANGEMENT');
} catch (e) {
  console.log(`Agenda ignoré : ${e.message}`);
}
}

// ——— Exports réutilisables (gen-agenda-local.mjs) ———
export { parseCSV, normaliserTitre, dateFrVersIso, fetchSheet, construireAgenda, SHEET_ID };

import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal();
}
