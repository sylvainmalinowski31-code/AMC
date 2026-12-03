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
 * Construit les sections « En ce moment » et « Prochainement » à partir des
 * dates de sortie cinéma ET streaming/DVD du tableau.
 *  - En ce moment : sorties des 15 derniers jours et des 30 prochains jours
 *  - Prochainement : au-delà de 30 jours
 * Chaque entrée : { film, date, ecart, type: 'cine'|'streaming' }
 */
export function construireAgenda(films, statuts) {
  const J = 86400000;
  const PASSE = 15 * J;
  const SEUIL = 30 * J;
  const FUTUR = 730 * J;

  const champCine = 'Sortie ciné fr';
  const champDvd = 'Sortie dvd / blu ray / streaming';
  const parRef = new Map();

  for (const f of films) {
    if (!f.reference) continue;
    const st = statuts[f.reference] || {};
    if (st.s || f['VU Sylvain']) continue; // déjà vu → pas dans l'agenda

    for (const [type, champ] of [['cine', champCine], ['streaming', champDvd]]) {
      const d = parseDateFr(f[champ]);
      if (!d) continue;
      const ecart = joursEntre(d, AUJOURDHUI);
      if (ecart < -PASSE / J || ecart > FUTUR / J) continue;
      const zone = ecart <= SEUIL / J ? 'moment' : 'prochainement';
      const precedent = parRef.get(f.reference);
      // Priorité : zone « moment » puis cinéma puis date la plus proche
      const mieux =
        !precedent ||
        (precedent.zone !== 'moment' && zone === 'moment') ||
        (precedent.zone === zone && precedent.type !== 'cine' && type === 'cine');
      if (mieux) parRef.set(f.reference, { film: f, date: d, ecart, type, zone });
    }
  }

  const agenda = { moment: [], prochainement: [] };
  for (const it of parRef.values()) agenda[it.zone].push(it);
  agenda.moment.sort((a, b) => a.date - b.date);
  agenda.prochainement.sort((a, b) => a.date - b.date);
  return agenda;
}
