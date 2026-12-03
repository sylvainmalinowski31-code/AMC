import React, { useMemo, useState } from 'react';
import { useApp } from '../contexte.jsx';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';

const PAS = 60;

export default function Catalogue({ type, items }) {
  const { statuts } = useApp();
  const [recherche, setRecherche] = useState('');
  const [lance, setLance] = useState('');
  const [filtreVu, setFiltreVu] = useState('tous');
  const [filtreGenre, setFiltreGenre] = useState('');
  const [tri, setTri] = useState('titre');
  const [limite, setLimite] = useState(PAS);
  const [selection, setSelection] = useState(null);

  const estCatalogueSeries = type === 'series';

  const genres = useMemo(() => {
    const s = new Set();
    for (const it of items) {
      (it.Genre || '').split(',').forEach((g) => {
        const t = g.trim();
        if (t) s.add(t);
      });
    }
    return [...s].sort((a, b) => a.localeCompare(b, 'fr'));
  }, [items]);

  const resultats = useMemo(() => {
    const terme = lance.trim().toLowerCase();
    const champStatut = (it, qui) => {
      const st = statuts[it.reference];
      return st ? st[qui] : qui === 's' ? it['VU Sylvain'] : it['VU Jess'];
    };

    let res = items.filter((it) => {
      if (filtreVu === 'vuS' && !champStatut(it, 's')) return false;
      if (filtreVu === 'pasVuS' && champStatut(it, 's')) return false;
      if (filtreVu === 'vuJ' && !champStatut(it, 'j')) return false;
      if (filtreVu === 'envie' && !(statuts[it.reference] || {}).e) return false;
      if (filtreGenre && !(it.Genre || '').toLowerCase().includes(filtreGenre.toLowerCase())) return false;
      if (terme) {
        const champs = [it.FILMS, it['Titre original'], it.Genre, it['Genre 2nd'], it.Réalisateur, it.Acteur, it.Franchise, it['MOTS CLEFS'], it.Pays, it.Style];
        if (!champs.some((c) => c && String(c).toLowerCase().includes(terme))) return false;
      }
      return true;
    });

    res = [...res].sort((a, b) => {
      if (tri === 'annee') return (b['Année'] || 0) - (a['Année'] || 0);
      if (tri === 'note') return (b['Note_IMDB'] || 0) - (a['Note_IMDB'] || 0);
      if (tri === 'maNote') return (b['Ma note'] || 0) - (a['Ma note'] || 0);
      return String(a.FILMS || '').localeCompare(String(b.FILMS || ''), 'fr');
    });
    return res;
  }, [items, statuts, lance, filtreVu, filtreGenre, tri]);

  const visibles = resultats.slice(0, limite);

  return (
    <div>
      <div className="barre-outils">
        <input
          className="champ-recherche"
          type="search"
          placeholder={estCatalogueSeries ? 'Rechercher une série (titre, genre, acteur…)' : 'Rechercher un film (titre, genre, acteur, réalisateur…)'}
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (setLance(recherche), setLimite(PAS))}
        />
        <button className="bouton" onClick={() => (setLance(recherche), setLimite(PAS))}>Rechercher</button>

        <select value={filtreVu} onChange={(e) => (setFiltreVu(e.target.value), setLimite(PAS))}>
          <option value="tous">Tous</option>
          <option value="vuS">Vu</option>
          <option value="pasVuS">Pas vu</option>
          <option value="envie">Envie de voir</option>
        </select>

        <select value={filtreGenre} onChange={(e) => (setFiltreGenre(e.target.value), setLimite(PAS))}>
          <option value="">Tous les genres</option>
          {genres.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>

        <select value={tri} onChange={(e) => setTri(e.target.value)}>
          <option value="titre">Tri : titre A→Z</option>
          <option value="annee">Tri : année ↓</option>
          <option value="note">Tri : note IMDb ↓</option>
          <option value="maNote">Tri : ma note ↓</option>
        </select>
      </div>

      <p className="compte-resultats">
        {resultats.length.toLocaleString('fr-FR')} résultat{resultats.length > 1 ? 's' : ''}
        {estCatalogueSeries && resultats.length === 0 && (
          <span className="note-series"> — La page séries est prête ! Il reste à importer les données des séries depuis le tableau.</span>
        )}
      </p>

      <div className="grille">
        {visibles.map((it) => (
          <CarteFilm key={it.reference || it.FILMS} film={it} ouvrir={setSelection} />
        ))}
      </div>

      {resultats.length > limite && (
        <div className="centre">
          <button className="bouton" onClick={() => setLimite(l + PAS)}>
            Afficher plus ({(resultats.length - limite).toLocaleString('fr-FR')} restants)
          </button>
        </div>
      )}
      {resultats.length === 0 && <p className="vide centre">Aucun résultat.</p>}

      {selection && (
        <DetailModal film={selection} fermer={() => setSelection(null)} ouvrirFilm={setSelection} />
      )}
    </div>
  );
}
