// Synchronisation Google Sheet -> public/data/*.json
// Exécuté localement (node scripts/sync-sheet.mjs) ou par GitHub Actions chaque jour.
// Le Sheet doit être partagé « Toute personne disposant du lien — Lecteur ».

const SHEET_ID = '1YjAVLGEABMhjCfOwl0T6JLF5hfDfPDWSPoncqz337UM';
const GID_FILMS = '0';
const GID_SERIES = '1273259431';

import { writeFileSync, readFileSync } from 'node:fs';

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

// ——— Exécution ———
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
