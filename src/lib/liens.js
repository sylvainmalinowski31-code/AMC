// ——— Colonne « Liens » : films et séries reliés ———
// Convention :
//   - un nom simple pointe vers une œuvre (film OU série), résolue par le titre ;
//   - préfixe optionnel #FILMS ou #SÉRIES pour lever une ambiguïté quand un
//     film et une série portent le même titre ;
//   - les liens vers soi-même et les noms de franchises (héritage de l'ancienne
//     organisation) sont ignorés automatiquement.

let INDEX = null;
let FRANCHISES = null;
let PAR_REFERENCE = null;

export function normaliserTitre(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[''«»]/g, ' ')
    .replace(/[^a-z0-9#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** À appeler une fois après le chargement des données. */
export function construireIndexLiens(films, series) {
  INDEX = new Map();
  FRANCHISES = new Set();
  PAR_REFERENCE = new Map();
  const ajouter = (item) => {
    const cle = normaliserTitre(item.FILMS);
    if (!cle) return;
    if (!INDEX.has(cle)) INDEX.set(cle, []);
    INDEX.get(cle).push(item);
    if (item.Franchise) FRANCHISES.add(normaliserTitre(item.Franchise));
    if (item.reference) PAR_REFERENCE.set(String(item.reference).trim(), item);
  };
  (films || []).forEach(ajouter);
  (series || []).forEach(ajouter);
  return INDEX;
}

/** Une référence du tableau : « F » ou « S » + année… (ex. F2021F-F0011, S2008DRA0001) */
const REXP_REFERENCE = /^[FS]\d{4}[A-Z0-9À-ÖØ-Þ-]*-?\d{1,5}$/i;

function estReference(nom) {
  const s = String(nom || '').trim().toUpperCase();
  return REXP_REFERENCE.test(s) && PAR_REFERENCE.has(s) ? s : null;
}

/**
 * Analyse un segment (entre virgules) de la colonne Liens.
 * Le préfixe #FILMS / #SÉRIES change le type des noms qui le suivent :
 *   « Film A, Film B #SÉRIES Série X » → Film A et B = films, Série X = série
 * Retourne { groupes: [{nom, type}], typeApres } — typeApres vaut pour la suite.
 */
function analyserSegment(brut, typeCourant) {
  let typeApres = typeCourant;
  const groupes = [];
  let texte = [];
  let typeGroupe = typeCourant;
  const tokens = String(brut || '').trim().split(/\s+/);
  for (const tk of tokens) {
    const t = tk
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9#]/g, '');
    let type = null;
    if (t === '#film' || t === '#films') type = 'film';
    else if (t === '#serie' || t === '#series') type = 'serie';
    if (type) {
      if (texte.length) groupes.push({ nom: texte.join(' '), typeVoulu: typeGroupe });
      texte = [];
      typeGroupe = type;
      typeApres = type;
    } else {
      texte.push(tk);
    }
  }
  if (texte.length) groupes.push({ nom: texte.join(' '), typeVoulu: typeGroupe });
  return { groupes, typeApres };
}

/** Recherche souple par type : clés qui se recouvrent (ex. « Harry Potter » -> « Harry Potter à l'école des sorciers »). */
function chercherParType(cle, typeVoulu) {
  const test = (m) => (m.type === 'serie' ? 'serie' : 'film') === typeVoulu;
  for (const [k, v] of INDEX) {
    if (k === cle) continue;
    if (k.startsWith(cle) || cle.startsWith(k)) {
      const bons = v.filter(test);
      if (bons.length) return bons;
    }
  }
  return null;
}

/**
 * Retourne les liens exploitables d'un item : [{ nom, item, type }]
 * Les liens sans correspondance utilisable (soi-même, franchise, fantôme)
 * ne sont pas retournés.
 */
export function liensDe(item) {
  if (!INDEX || !item || !item.Liens) return [];
  const resultat = [];
  let typeCourant = null;
  for (const brut of String(item.Liens).split(',')) {
    const segment = analyserSegment(brut, typeCourant);
    typeCourant = segment.typeApres;
    for (const groupe of segment.groupes) {
      const { nom, typeVoulu } = groupe;
      if (!nom) continue;

      // 1) lien par référence (F2021F-F0011, S2008DRA0001…) : exact, aucune ambiguïté
      const ref = estReference(nom);
      if (ref) {
        const cible = PAR_REFERENCE.get(ref);
        if (cible && cible.reference !== item.reference) {
          resultat.push({
            nom: String(cible.FILMS),
            item: cible,
            type: cible.type === 'serie' ? 'serie' : 'film',
            parReference: true,
          });
        }
        continue;
      }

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
      if (!matches) continue; // nom fantôme : on n'affiche rien

      let cible = null;
      if (typeVoulu) {
        const duBonType = matches.filter(
          (m) => (m.type === 'serie' ? 'serie' : 'film') === typeVoulu
        );
        if (duBonType.length) {
          cible = [...duBonType].sort((a, b) => (b['Ma note'] || 0) - (a['Ma note'] || 0))[0];
        } else {
          // ex. « #FILMS Harry Potter » depuis la série : chercher les films qui commencent par ce titre
          const alternatifs = chercherParType(cle, typeVoulu);
          if (alternatifs) cible = alternatifs[0];
        }
      } else if (matches.length > 1) {
        // ambigu : préférer la mieux notée
        cible = [...matches].sort((a, b) => (b['Ma note'] || 0) - (a['Ma note'] || 0))[0];
      } else {
        cible = matches[0];
      }
      if (!cible) continue;

      // lien vers soi-même sans alternative : ignoré
      if (cible.reference === item.reference) continue;

      resultat.push({
        nom,
        item: cible,
        type: cible.type === 'serie' ? 'serie' : 'film',
      });
    }
  }
  return resultat;
}
