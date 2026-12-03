// ——— Colonne « Liens » : films et séries reliés ———
// La colonne contient des noms libres, séparés par des virgules, parfois
// approximatifs. On construit un index des titres (films + séries) et on
// recherche chaque nom avec correspondance souple.

let INDEX = null;

export function normaliserTitre(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents
    .replace(/[''«»]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** À appeler une fois après le chargement des données. */
export function construireIndexLiens(films, series) {
  INDEX = new Map();
  const ajouter = (item) => {
    const cle = normaliserTitre(item.FILMS);
    if (!cle) return;
    if (!INDEX.has(cle)) INDEX.set(cle, []);
    INDEX.get(cle).push(item);
  };
  (films || []).forEach(ajouter);
  (series || []).forEach(ajouter);
  return INDEX;
}

/**
 * Retourne les liens d'un item : [{ nom, item | null }]
 * item = l'œuvre correspondante (film ou série), ou null si introuvable.
 */
export function liensDe(item) {
  if (!INDEX || !item || !item.Liens) return [];
  const noms = String(item.Liens)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const resultat = [];
  for (const nom of noms) {
    const cle = normaliserTitre(nom);
    if (!cle) continue;
    let matches = INDEX.get(cle);
    if (!matches) {
      // correspondance souple : l'un commence par l'autre
      for (const [k, v] of INDEX) {
        if (k.startsWith(cle) || cle.startsWith(k)) {
          matches = v;
          break;
        }
      }
    }
    if (matches && matches.length) {
      const tries = [...matches].sort((a, b) => (b['Ma note'] || 0) - (a['Ma note'] || 0));
      let cible = tries[0];
      if (cible.reference === item.reference && tries.length > 1) cible = tries[1];
      if (cible.reference !== item.reference) {
        resultat.push({ nom, item: cible, type: cible.type === 'serie' ? 'serie' : 'film' });
        continue;
      }
    }
    resultat.push({ nom, item: null });
  }
  return resultat;
}
