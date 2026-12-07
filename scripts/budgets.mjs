// Remplissage de la colonne R « Budget » (en millions de $) :
// pour chaque film sans budget, récupère le budget TMDB et le convertit
// en dollars US lorsque la valeur saisie sur TMDB est visiblement dans une
// monnaie locale (yen, roupies, won, yuan…) : taux historique approximatif
// par décennie, à partir du pays de production.
// Sortie : corrections_budget.csv (séparateur ;)
// Usage : TMDB_API_KEY=... node scripts/budgets.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.log('TMDB_API_KEY absente.');
  process.exit(1);
}

const films = JSON.parse(readFileSync('public/data/films.json', 'utf-8'));
const items = Array.isArray(films) ? films : films.films;

const vides = items.filter((f) => f.Budget === null || f.Budget === undefined || f.Budget === '');
console.log(`Films sans budget : ${vides.length}`);
const sansId = vides.filter((f) => !f.tmdb);
console.log(`Sans ID TMDB : ${sansId.length}`);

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

// Taux historiques approximatifs (unités de monnaie locale pour 1 USD)
const TAUX = {
  JPY: { 1950: 360, 1960: 360, 1970: 300, 1980: 227, 1990: 145, 2000: 108, 2010: 88, 2020: 110, 2030: 145 },
  INR: { 1980: 8, 1990: 17, 2000: 45, 2010: 46, 2020: 74, 2030: 83 },
  KRW: { 1990: 716, 2000: 1131, 2010: 1155, 2020: 1180, 2030: 1300 },
  CNY: { 1990: 4.8, 2000: 8.3, 2010: 6.8, 2020: 6.9, 2030: 7.1 },
  TWD: { 1990: 26, 2000: 31, 2010: 31, 2020: 30, 2030: 31 },
  HKD: { 1990: 7.8, 2000: 7.8, 2010: 7.8, 2020: 7.8, 2030: 7.8 },
  THB: { 1990: 25, 2000: 40, 2010: 32, 2020: 31, 2030: 34 },
  IDR: { 2000: 8400, 2010: 9100, 2020: 14500, 2030: 15500 },
  BRL: { 2000: 1.83, 2010: 1.76, 2020: 5.16, 2030: 5.0 },
  MXN: { 2000: 9.5, 2010: 12.6, 2020: 21.5, 2030: 18 },
  RUB: { 2000: 28, 2010: 30, 2020: 72, 2030: 90 },
  PLN: { 2000: 4, 2010: 3, 2020: 3.9, 2030: 4 },
  CZK: { 2000: 38, 2010: 19, 2020: 23, 2030: 23 },
  HUF: { 2000: 282, 2010: 207, 2020: 297, 2030: 350 },
};
// Seuil (en unités locales) au-delà duquel la valeur TMDB est considérée
// comme saisie dans la monnaie locale plutôt qu'en dollars
const SEUIL = {
  JPY: 5e8, INR: 2e9, KRW: 5e10, CNY: 5e8, TWD: 5e8, HKD: 5e8,
  THB: 5e9, IDR: 5e12, BRL: 1e9, MXN: 1e9, RUB: 1e9, PLN: 1e9,
  CZK: 1e9, HUF: 1e9,
};
const NOM = {
  JPY: 'yen', INR: 'roupies', KRW: 'wons', CNY: 'yuans', TWD: 'dollars taïwanais',
  HKD: 'dollars HK', THB: 'bahts', IDR: 'rupiahs', BRL: 'réais', MXN: 'pesos',
  RUB: 'roubles', PLN: 'zlotys', CZK: 'couronnes', HUF: 'forints',
};

function tauxPour(devise, annee) {
  const table = TAUX[devise];
  const cles = Object.keys(table).map(Number).sort((a, b) => a - b);
  let meilleure = cles[0];
  for (const c of cles) if (Math.abs(c - annee) < Math.abs(meilleure - annee)) meilleure = c;
  return table[meilleure];
}

function enMillions(usd) {
  const m = usd / 1e6;
  if (m >= 100) return String(Math.round(m));
  if (m >= 10) return String(Math.round(m * 10) / 10).replace('.', ',');
  return String(Math.round(m * 100) / 100).replace('.', ',');
}

const checkpoint = 'scripts/budgets-checkpoint.json';
const faits = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, 'utf-8')) : {};
console.log(`Déjà traités (checkpoint) : ${Object.keys(faits).length}`);

const lignes = [];
let ok = 0;
let convertis = 0;
let aVerifier = [];
let echecs = 0;

function traiter(f) {
  const ref = f.reference;
  if (faits[ref]) {
    lignes.push(faits[ref]);
    const l = faits[ref];
    if (l[3]) ok++;
    else echecs++;
    return Promise.resolve();
  }
  return (async () => {
    let ligne;
    if (!f.tmdb) {
      ligne = [ref, f.FILMS, f['Année'] || '', '', 'SANS ID TMDB', ''];
      echecs++;
    } else {
      const d = await appelTMDB(`/movie/${f.tmdb}`);
      const budget = d?.budget || 0;
      if (!budget) {
        ligne = [ref, f.FILMS, f['Année'] || '', '', 'PAS DE BUDGET TMDB', ''];
        echecs++;
      } else {
        const annee = f['Année'] || 0;
        const paysIso = d.production_countries?.[0]?.iso_3166_1 || '';
        const devise =
          { JP: 'JPY', IN: 'INR', KR: 'KRW', CN: 'CNY', TW: 'TWD', HK: 'HKD', TH: 'THB', ID: 'IDR', BR: 'BRL', MX: 'MXN', RU: 'RUB', PL: 'PLN', CZ: 'CZK', HU: 'HUF' }[paysIso] || null;
        const seuil = devise ? SEUIL[devise] : Infinity;
        if (devise && budget >= seuil) {
          const usd = Math.round(budget / tauxPour(devise, annee));
          ligne = [ref, f.FILMS, annee, enMillions(usd), `Converti ${NOM[devise]}→$`, paysIso];
          convertis++;
          ok++;
        } else if (budget >= 5e8) {
          // valeur absurde en dollars : monnaie non identifiée
          ligne = [ref, f.FILMS, annee, '', `À VÉRIFIER (${budget})`, paysIso];
          aVerifier.push(ligne);
        } else {
          ligne = [ref, f.FILMS, annee, enMillions(budget), 'TMDB', ''];
          ok++;
        }
      }
    }
    lignes.push(ligne);
    faits[ref] = ligne;
    if (lignes.length % 200 === 0) writeFileSync(checkpoint, JSON.stringify(faits));
  })();
}

const TAILLE_LOT = 6;
for (let i = 0; i < vides.length; i += TAILLE_LOT) {
  await Promise.all(vides.slice(i, i + TAILLE_LOT).map(traiter));
  if ((i + TAILLE_LOT) % 300 === 0) console.log(`  ${Math.min(i + TAILLE_LOT, vides.length)}/${vides.length}…`);
}
writeFileSync(checkpoint, JSON.stringify(faits));

const csv = [
  'reference;FILMS;Année;Budget (millions $);Source;Pays',
  ...lignes.map((l) => l.map((x) => String(x ?? '').replace(/;/g, ',')).join(';')),
].join('\r\n');
writeFileSync('corrections_budget.csv', '\uFEFF' + csv);
console.log(`\nTerminé : ${ok} budgets (dont ${convertis} convertis), ${echecs} sans info, ${aVerifier.length} à vérifier.`);
if (aVerifier.length) console.log(aVerifier.slice(0, 10).map((l) => l.join(' | ')).join('\n'));
