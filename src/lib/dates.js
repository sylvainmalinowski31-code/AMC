// ——— Utilitaires de dates (format "jj/mm/aaaa" du tableau) ———

export function parseDateFr(valeur) {
  if (!valeur || typeof valeur !== 'string') return null;
  const m = valeur.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d.getTime()) ? null : d;
}

export const AUJOURDHUI = new Date();

export function joursEntre(a, b) {
  return Math.round((a - b) / 86400000);
}

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

export function formateDateFr(d) {
  if (!d) return '';
  return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

export function cleMois(d) {
  return d.getFullYear() * 100 + d.getMonth();
}

export function libelleMois(cle) {
  const annee = Math.floor(cle / 100);
  return `${MOIS[cle % 100]} ${annee}`;
}

/**
 * Construit l'agenda : films pas encore vus dont la date de sortie
 * (ciné ou dvd/streaming) est proche (passée ou à venir).
 * type: 'cine' | 'streaming'
 */
export function construireAgenda(films, statuts, { passeJours = 45, futurJours = 730 } = {}) {
  const champCine = 'Sortie ciné fr';
  const champDvd = 'Sortie dvd / blu ray / streaming';
  const agenda = { cine: [], streaming: [] };

  for (const f of films) {
    if (!f.reference) continue;
    const st = statuts[f.reference] || {};
    if (st.s || f['VU Sylvain']) continue; // déjà vu → pas dans l'agenda

    const dCine = parseDateFr(f[champCine]);
    const dDvd = parseDateFr(f[champDvd]);

    for (const [type, d] of [['cine', dCine], ['streaming', dDvd]]) {
      if (!d) continue;
      const ecart = joursEntre(d, AUJOURDHUI);
      if (ecart >= -passeJours && ecart <= futurJours) {
        agenda[type].push({ film: f, date: d, ecart });
      }
    }
  }
  agenda.cine.sort((a, b) => a.date - b.date);
  agenda.streaming.sort((a, b) => a.date - b.date);
  return agenda;
}
