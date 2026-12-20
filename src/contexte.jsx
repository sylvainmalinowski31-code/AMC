import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  getStatuts, getReglages, setReglages,
  basculerStatut, getAlauneLocal, setAlauneLocal,
} from './lib/storage.js';

const ContexteApp = createContext(null);
export const useApp = () => useContext(ContexteApp);

export function FournisseurApp({ children }) {
  const [statuts, setStatutsState] = useState(getStatuts);
  const [reglages, setReglagesState] = useState(getReglages);
  const [alaune, setAlauneState] = useState(getAlauneLocal);

  // Gestion manuelle de la une : ajout/retrait d'une reference (localStorage)
  const estUne = (ref) => alaune.some((e) => (typeof e === 'string' ? e : e.ref) === ref);
  const basculerUne = (ref) => {
    setAlauneState((precedent) => {
      const liste = [...precedent];
      const i = liste.findIndex((e) => (typeof e === 'string' ? e : e.ref) === ref);
      if (i >= 0) liste.splice(i, 1);
      else liste.push({ ref });
      setAlauneLocal(liste);
      return liste;
    });
  };

  useEffect(() => {
    const maj = (e) => {
      if (e.key === 'amc-statuts-v1' && e.newValue) setStatutsState(JSON.parse(e.newValue));
    };
    window.addEventListener('storage', maj);
    return () => window.removeEventListener('storage', maj);
  }, []);

  const valeur = {
    statuts,
    basculerStatut: (ref, champ) => setStatutsState(basculerStatut(ref, champ)),
    estVu: (film, qui = 's') => {
      const st = statuts[film.reference];
      if (st) return !!st[qui];
      return qui === 's' ? !!film['VU Sylvain'] : !!film['VU Jess'];
    },
    estEnvie: (film) => !!(statuts[film.reference] || {}).e,
    reglages,
    enregistrerReglages: (r) => {
      setReglages(r);
      setReglagesState(r);
    },
    alaune,
    definirAlaune: setAlauneState,
    estUne,
    basculerUne,
  };

  return <ContexteApp.Provider value={valeur}>{children}</ContexteApp.Provider>;
}
