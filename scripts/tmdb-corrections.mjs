// Propose des corrections TMDB pour le tableau v2 :
//  - Sortie dvd / blu ray / streaming (colonne U) : date de sortie physique/numérique FR (à défaut US)
//  - Acteurs (colonne H) : distribution principale TMDB (6 premiers au générique)
// Sortie : propositions_v2.csv (séparateur ;, importable dans Excel / Google Sheets)
// Usage : TMDB_API_KEY=... node scripts/tmdb-corrections.mjs [--limite N] [--tout]
//   --limite N  : limiter le nombre de films traités (test)
//   --tout      : proposer aussi les acteurs pour les films qui en ont déjà

import { writeFileSync, readFileSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(0);
}
// ID du tableau v2 (copie de travail de Sylvain) — peut être remplacé par --sheet <id>
const SHEET_ID_V2 = '1aAnqsz2k03iZSWf9Ge725rJqUZMGU5d7Olxp8OBayn4';
const GID_FILMS = '0';
const LIMITE = process.argv.includes('--limite')
  ? parseInt(process.argv[process.argv.indexOf('--limite') + 1], 10)
  : Infinity;
const TOUT = process.argv.includes('--tout');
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

function formatFr(dateIso) {
  if (!dateIso) return null;
  const iso = String(dateIso).slice(0, 10); // 2004-07-01
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function dateSortieVideo(data) {
  const parPays = {};
  for (const r of data?.results || []) parPays[r.iso_3166_1] = r.release_dates;
  const choisir = (pays, types) => {
    for (const t of types) {
      const found = (parPays[pays] || []).find((d) => d.type === t && d.release_date);
      if (found) return found.release_date;
    }
    return null;
  };
  // priorité : FR physique, FR numérique, US physique, US numérique
  const iso =
    choisir('FR', [5, 4]) ||
    choisir('US', [5, 4]) ||
    choisir('GB', [5, 4]) ||
    choisir('DE', [5, 4]);
  return iso ? formatFr(iso) : null;
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));

// ——— Lecture de l'état ACTUEL du tableau v2 (Google Sheet, onglet FILMS) ———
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

async function etatV2() {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID_V2}/export?format=csv&gid=${GID_FILMS}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Export CSV v2 : HTTP ${res.status}`);
  const lignes = parseCSV(await res.text());
  const entetes = lignes[0].map((e) => e.trim());
  const iRef = entetes.indexOf('reference');
  const iTitre = entetes.indexOf('FILMS');
  // en-tête parfois dégradé (« Sortie dvd  blu ray  streaming ») : détection souple
  const iDate = entetes.findIndex((e) => /^Sortie dvd/i.test(e));
  const iAct = entetes.indexOf('Acteurs');
  if (iRef < 0 || iDate < 0 || iAct < 0) throw new Error('Colonnes attendues introuvables dans la v2');
  const map = new Map();
  const norm = (s) => {
    s = (s == null ? '' : String(s)).trim();
    return !s || s === '/' || s === '-' ? '' : s;
  };
  for (let i = 1; i < lignes.length; i++) {
    const r = lignes[i];
    const ref = (r[iRef] || '').trim();
    if (!ref) continue;
    map.set(ref, {
      titre: (r[iTitre] || '').trim(),
      date: norm(r[iDate]),
      acteurs: norm(r[iAct]),
    });
  }
  return map;
}

const etat = await etatV2();
const lignes = [];
let traite = 0;
let refsAbsentes = 0;

for (const f of films) {
  if (traite >= LIMITE) break;
  if (!f.tmdb) continue;
  const v = etat.get(f.reference);
  if (!v) { refsAbsentes++; continue; }
  const sansDate = !v.date;
  const sansActeurs = !v.acteurs;
  if (!sansDate && !sansActeurs && !TOUT) continue;

  traite++;
  if (sansDate) {
    const rd = await get(`/movie/${f.tmdb}/release_dates`);
    await pause(120);
    const date = rd ? dateSortieVideo(rd) : null;
    if (date) {
      lignes.push({
        reference: f.reference,
        titre: v.titre || String(f.FILMS),
        colonne: 'Sortie dvd / blu ray / streaming (U)',
        valeur_actuelle: '',
        proposition: date,
        fiabilite: rd?.results?.some((r) => r.iso_3166_1 === 'FR') ? 'haute (FR)' : 'moyenne (autre pays)',
      });
    }
  }
  if (sansActeurs || TOUT) {
    const cr = await get(`/movie/${f.tmdb}/credits`);
    await pause(120);
    const cast = (cr?.cast || []).slice(0, 6).map((c) => c.name).filter(Boolean);
    if (cast.length) {
      lignes.push({
        reference: f.reference,
        titre: v.titre || String(f.FILMS),
        colonne: 'Acteurs (H)',
        valeur_actuelle: String(v.acteurs || '').slice(0, 60),
        proposition: cast.join(', '),
        fiabilite: 'haute (TMDB)',
      });
    }
  }
}

if (refsAbsentes) console.log(`refs absentes de la v2 (ignorées) : ${refsAbsentes}`);

const csv = ['reference;titre;colonne;valeur_actuelle;proposition;fiabilite'];
for (const l of lignes) {
  const e = (s) => String(s ?? '').replaceAll(';', ',');
  csv.push([l.reference, e(l.titre), e(l.colonne), e(l.valeur_actuelle), e(l.proposition), e(l.fiabilite)].join(';'));
}
writeFileSync('propositions_v2.csv', '\uFEFF' + csv.join('\r\n'), 'utf-8');
console.log(`propositions_v2.csv : ${lignes.length} propositions (sur ${traite} films examinés)`);
