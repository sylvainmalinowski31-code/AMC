// ——— Persistance locale (localStorage) : statuts, réglages, "À la une" ———

const STATUTS_KEY = 'amc-statuts-v1';
const REGLAGES_KEY = 'amc-reglages-v1';
const ALAUNE_LOCAL_KEY = 'amc-alaune-v1';

function lire(key, defaut) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaut;
  } catch {
    return defaut;
  }
}

function ecrire(key, valeur) {
  try {
    localStorage.setItem(key, JSON.stringify(valeur));
  } catch (e) {
    console.warn('Sauvegarde locale impossible', e);
  }
}

// Statuts : { [reference]: { s: 0|1 (vu Sylvain), j: 0|1 (vu Jess), e: 0|1 (envie de voir) } }
export const getStatuts = () => lire(STATUTS_KEY, {});
export const setStatuts = (s) => ecrire(STATUTS_KEY, s);

export function basculerStatut(reference, champ) {
  const s = getStatuts();
  const st = { ...(s[reference] || {}) };
  st[champ] = st[champ] ? 0 : 1;
  s[reference] = st;
  setStatuts(s);
  return getStatuts();
}

// Réglages : modèle d'URL NAS, affichage…
export const getReglages = () =>
  lire(REGLAGES_KEY, {
    nasModele: '', // ex: http://192.168.1.50:8096/web/index.html#!/item?id=...  ou  https://monnas.fr/films/{Genre}/{Titre}
    nasChemin: '\\\\192.168.1.XX\\films\\{Genre}\\{Titre}', // chemin copiable par défaut
  });
export const setReglages = (r) => ecrire(REGLAGES_KEY, r);

// "À la une" local (en attendant la colonne dans le sheet)
export const getAlauneLocal = () => lire(ALAUNE_LOCAL_KEY, []);
export const setAlauneLocal = (a) => ecrire(ALAUNE_LOCAL_KEY, a);

// ——— Export / import de sauvegarde ———

export function exporterSauvegarde() {
  return {
    application: 'AMC',
    version: 1,
    date: new Date().toISOString(),
    statuts: getStatuts(),
    reglages: getReglages(),
    alaune: getAlauneLocal(),
  };
}

export function importerSauvegarde(obj) {
  if (!obj || obj.application !== 'AMC' || !obj.statuts) {
    throw new Error("Fichier de sauvegarde AMC non reconnu");
  }
  setStatuts(obj.statuts);
  if (obj.reglages) setReglages(obj.reglages);
  if (obj.alaune) setAlauneLocal(obj.alaune);
}
