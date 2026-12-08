// AUDIT COMPLET du sheet AMC : compare chaque film avec TMDB
// (année, durée, réalisateur, acteurs, pays, titre original, genre, dates).
// Une seule requête par film : /movie/{id}?append_to_response=credits,release_dates
// Sortie : audit_complet.csv trié par nombre de drapeaux décroissant.
// Usage : TMDB_API_KEY=... node scripts/audit-complet.mjs <sheet.csv>

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const CHEMIN = process.argv[2] || 'amc3-films-tmp.csv';

function parseCsv(text) {
  const recs = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; recs.push(row); row = []; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); recs.push(row); }
  return recs;
}

const records = parseCsv(readFileSync(CHEMIN, 'utf-8').replace(/^\uFEFF/, ''));
const entete = records[0].map((h) => h.trim());
const idx = Object.fromEntries(entete.map((h, i) => [h, i]));
const data = records.slice(1).filter((r) => r[idx['FILMS']]?.trim() && r[idx['reference']]?.trim());
console.log(`Films à auditer : ${data.length}`);

// IDs TMDB connus (films.json)
import filmsJson from '../public/data/films.json' with { type: 'json' };
const fj = Array.isArray(filmsJson) ? filmsJson : filmsJson.films;
const idsParRef = new Map(fj.map((f) => [f.reference, f.tmdb]));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function appelTMDB(chemin) {
  for (let essai = 1; essai <= 4; essai++) {
    const res = await fetch(`https://api.themoviedb.org/3${chemin}&api_key=${KEY}`);
    if (res.status === 429) {
      await pause((parseInt(res.headers.get('retry-after') || '2', 10) + 1) * 1000);
      continue;
    }
    if (!res.ok) return null;
    return res.json();
  }
  return null;
}

// Noms français des pays (le endpoint TMDB renvoie l'anglais malgré language=fr)
const PAYS_FR_ISO = {
  US: 'États-Unis', GB: 'Royaume-Uni', FR: 'France', DE: 'Allemagne', IT: 'Italie',
  JP: 'Japon', ES: 'Espagne', CA: 'Canada', CN: 'Chine', KR: 'Corée du Sud',
  KP: 'Corée du Nord', IN: 'Inde', SE: 'Suède', DK: 'Danemark', NO: 'Norvège',
  FI: 'Finlande', RU: 'Russie', SU: 'URSS', AU: 'Australie', BE: 'Belgique',
  NL: 'Pays-Bas', CH: 'Suisse', AT: 'Autriche', PT: 'Portugal', PL: 'Pologne',
  CZ: 'Tchéquie', SK: 'Slovaquie', HU: 'Hongrie', GR: 'Grèce', TR: 'Turquie',
  MX: 'Mexique', BR: 'Brésil', AR: 'Argentine', IE: 'Irlande', IL: 'Israël',
  TW: 'Taïwan', HK: 'Hong Kong', TH: 'Thaïlande', ID: 'Indonésie',
  NZ: 'Nouvelle-Zélande', ZA: 'Afrique du Sud', LU: 'Luxembourg', IS: 'Islande',
  UA: 'Ukraine', BY: 'Biélorussie', RO: 'Roumanie', BG: 'Bulgarie', HR: 'Croatie',
  RS: 'Serbie', YU: 'Yougoslavie', CS: 'Tchécoslovaquie', DD: 'RDA', SI: 'Slovénie',
  AE: 'Émirats arabes unis', EG: 'Égypte', MA: 'Maroc', TN: 'Tunisie', DZ: 'Algérie',
  CL: 'Chili', CO: 'Colombie', PE: 'Pérou', VE: 'Venezuela', PH: 'Philippines',
  MY: 'Malaisie', SG: 'Singapour', VN: 'Viêt Nam', IR: 'Iran', IQ: 'Irak',
  LB: 'Liban', SY: 'Syrie', PK: 'Pakistan', BD: 'Bangladesh', LK: 'Sri Lanka',
  KZ: 'Kazakhstan', GE: 'Géorgie', AM: 'Arménie', CY: 'Chypre', MT: 'Malte',
  LI: 'Liechtenstein', MC: 'Monaco', SA: 'Arabie saoudite', NG: 'Nigéria',
  KE: 'Kenya', GH: 'Ghana', SN: 'Sénégal', CU: 'Cuba', DO: 'République dominicaine',
  PR: 'Porto Rico', PA: 'Panama', UY: 'Uruguay', EC: 'Équateur', BO: 'Bolivie',
  PY: 'Paraguay', CR: 'Costa Rica', JM: 'Jamaïque', TT: 'Trinidad-et-Tobago',
};
const paysFr = {};
{
  const res = await fetch(`https://api.themoviedb.org/3/configuration/countries?language=fr-FR&api_key=${KEY}`);
  if (res.ok) {
    for (const c of await res.json()) paysFr[c.iso_3166_1] = c.english_name;
  }
}
const normalisePays = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-\s]+/g, ' ').trim();
const normalise = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const GENRE_TMDB = {
  28: 'Action', 12: 'Aventure', 16: 'Animation', 35: 'Comédie', 80: 'Crime',
  99: 'Documentaire', 18: 'Drame', 10751: 'Familial', 14: 'Fantastique',
  36: 'Histoire', 27: 'Horreur', 10402: 'Musical', 9648: 'Mystère',
  10749: 'Romance', 878: 'Science-Fiction', 10770: 'Téléfilm', 53: 'Thriller',
  10752: 'Guerre', 37: 'Western',
};
function genreSuggere(genres) {
  const g = (genres || []).map((x) => x.id);
  if (g.includes(99)) return 'Documentaire';
  if (g.includes(16)) return 'Animation';
  if (g.includes(37)) return 'Western';
  if (g.includes(10752)) return 'Guerre';
  if (g.includes(10402)) return 'Musical';
  if (g.includes(27) || g.includes(53) || g.includes(80)) return 'Horreur, Thriller';
  if (g.includes(14) || g.includes(878)) return 'Fantastique, Fiction';
  if (g.includes(28) || g.includes(12)) return 'Action, Aventure';
  if (g.includes(35) && g.includes(18)) return 'Comédie dramatique';
  if (g.includes(35)) return 'Comédie';
  return 'Drame';
}

const dureeEnMin = (s) => {
  const m = String(s || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
};
const dureeHHMM = (min) =>
  min ? `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` : '';
const enMillions = (usd) => {
  if (!usd) return '';
  const m = usd / 1e6;
  if (m >= 100) return String(Math.round(m));
  if (m >= 10) return String(Math.round(m * 10) / 10).replace('.', ',');
  return String(Math.round(m * 100) / 100).replace('.', ',');
};
const ADELYS = '2026-12-07';

const checkpoint = 'scripts/audit-complet-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités : ${Object.keys(faits).length}`);

const lignes = [];
const ENTETE =
  'reference;FILMS;Année tab;Année TMDB;ANNÉE DIFF?;Durée tab;Durée TMDB;DURÉE DIFF?;Réal tab;Réal TMDB;RÉAL DIFF?;Acteurs tab;Acteurs TMDB;ACTEURS AUCUN COMMUN?;Pays tab;Pays TMDB;PAYS DIFF?;Titre VO tab;Titre VO TMDB;TITRE VO DIFF?;Genre tab;Genre TMDB suggéré;Date ciné fr TMDB;Date vidéo FR TMDB;PARASITE?;Box office TMDB (M$);Budget TMDB (M$);NB DRAPEAUX';

function traiter(r) {
  const ref = r[idx['reference']];
  if (faits[ref]) {
    lignes.push(faits[ref]);
    return Promise.resolve();
  }
  return (async () => {
    const titre = r[idx['FILMS']];
    const anneeTab = parseInt(r[idx['Année']], 10) || null;
    let id = idsParRef.get(ref) || '';
    let details = null;
    if (id) {
      details = await appelTMDB(`/movie/${id}?append_to_response=credits,release_dates&language=fr-FR`);
    }
    if (!details) {
      const s = await appelTMDB(`/search/movie?query=${encodeURIComponent(titre)}&language=fr-FR${anneeTab ? `&year=${anneeTab}` : ''}`);
      const premier = s?.results?.[0];
      if (premier) {
        id = premier.id;
        details = await appelTMDB(`/movie/${id}?append_to_response=credits,release_dates&language=fr-FR`);
      }
    }

    const ligne = [ref, titre, anneeTab || '', '', '', r[idx['Durée']] || '', '', '', r[idx['Réalisateur']] || '', '', '', r[idx['Acteurs']] || '', '', '', r[idx['Pays']] || '', '', '', r[idx['Titre original']] || '', '', '', r[idx['Genre']] || '', '', '', '', '', '', '', 0];
    if (!details) {
      ligne[27] = 1;
      lignes.push(ligne);
      faits[ref] = ligne;
      return;
    }
    ligne[27] = 0; // trouvé
    // Année : première sortie toutes pays confondus
    const toutesDates = (details.release_dates?.results || [])
      .flatMap((x) => x.release_dates)
      .map((x) => x.release_date?.slice(0, 10))
      .filter(Boolean)
      .sort();
    const anneeTmdb = toutesDates[0] ? parseInt(toutesDates[0].slice(0, 4), 10) : (parseInt(details.release_date?.slice(0, 4), 10) || null);
    ligne[3] = anneeTmdb || '';
    if (anneeTab && anneeTmdb && anneeTab !== anneeTmdb) { ligne[4] = 'OUI'; ligne[27]++; }
    // Durée
    const runtime = details.runtime || null;
    ligne[6] = dureeHHMM(runtime);
    const dm = dureeEnMin(r[idx['Durée']]);
    if (dm && runtime && Math.abs(dm - runtime) >= 2) { ligne[7] = 'OUI'; ligne[27]++; }
    // Réalisateur
    const reals = (details.credits?.crew || []).filter((x) => x.job === 'Director').map((x) => x.name);
    const realTmdb = reals.join(', ');
    ligne[9] = realTmdb;
    if (realTmdb && normalise(r[idx['Réalisateur']]) !== normalise(realTmdb)) { ligne[10] = 'OUI'; ligne[27]++; }
    // Acteurs
    const cast = (details.credits?.cast || []).slice(0, 5).map((x) => x.name);
    ligne[12] = cast.join(', ');
    const tabSet = new Set((r[idx['Acteurs']] || '').split(',').map((x) => normalise(x)).filter(Boolean));
    const tmdbSet = new Set(cast.map((x) => normalise(x)));
    if (tabSet.size && tmdbSet.size && ![...tabSet].some((x) => tmdbSet.has(x))) { ligne[13] = 'OUI'; ligne[27]++; }
    // Pays
    const paysTmdb = (details.production_countries || []).map((c) => PAYS_FR_ISO[c.iso_3166_1] || paysFr[c.iso_3166_1] || c.iso_3166_1);
    ligne[15] = paysTmdb.join(', ');
    const paysTabSet = new Set((r[idx['Pays']] || '').split(',').map(normalisePays).filter(Boolean));
    const paysTmdbSet = new Set(paysTmdb.map(normalisePays));
    if (paysTabSet.size && paysTmdbSet.size && ![...paysTabSet].some((x) => paysTmdbSet.has(x))) { ligne[16] = 'OUI'; ligne[27]++; }
    // Titre original
    const voTmdb = details.original_title || '';
    ligne[18] = voTmdb;
    const voTab = (r[idx['Titre original']] || '').trim();
    if (voTab && voTmdb && normalise(voTab) !== normalise(voTmdb)) { ligne[19] = 'OUI'; ligne[27]++; }
    // Genre suggéré
    ligne[21] = genreSuggere(details.genres);
    // Dates FR
    const fr = (details.release_dates?.results || []).find((x) => x.iso_3166_1 === 'FR');
    const salle = (fr?.release_dates || []).filter((x) => x.type === 3 && x.release_date).map((x) => x.release_date.slice(0, 10)).sort()[0] || '';
    const videos = (fr?.release_dates || []).filter((x) => [4, 5].includes(x.type) && x.release_date).map((x) => x.release_date.slice(0, 10)).sort();
    const isoVersFr = (iso) => { const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
    ligne[22] = isoVersFr(salle);
    ligne[23] = isoVersFr(videos[0] || '');
    if (videos[0] && videos[0] > ADELYS) ligne[24] = 'OUI';
    // Box office / budget
    ligne[25] = enMillions(details.revenue);
    ligne[26] = enMillions(details.budget);

    lignes.push(ligne);
    faits[ref] = ligne;
    if (Object.keys(faits).length % 200 === 0) writeFileSync(checkpoint, JSON.stringify(faits));
  })();
}

const TAILLE_LOT = 6;
for (let i = 0; i < data.length; i += TAILLE_LOT) {
  await Promise.all(data.slice(i, i + TAILLE_LOT).map(traiter));
  if ((i + TAILLE_LOT) % 300 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, data.length)}/${data.length}…`);
}
writeFileSync(checkpoint, JSON.stringify(faits));

lignes.sort((a, b) => (b[27] - a[27]) || String(a[0]).localeCompare(String(b[0])));
writeFileSync(
  'audit_complet.csv',
  '\uFEFF' + [ENTETE, ...lignes.map((l) => l.map((x) => String(x ?? '').replace(/[\r\n]+/g, ' ').replace(/;/g, ',')).join(';'))].join('\r\n')
);
const avecDrapeaux = lignes.filter((l) => l[27] > 0).length;
console.log(`\nTerminé : ${lignes.length} films, ${avecDrapeaux} avec au moins un drapeau -> audit_complet.csv`);
