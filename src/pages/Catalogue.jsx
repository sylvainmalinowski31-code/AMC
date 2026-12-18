import React, { useMemo, useState } from 'react';
import { useApp } from '../contexte.jsx';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';

const PAS = 60;

// Les 11 catégories de genre du tableau (ordre de Sylvain)
const GENRES = [
  'Action, Aventure',
  'Animation',
  'Comédie',
  'Comédie dramatique',
  'Documentaire',
  'Drame',
  'Fantastique, Fiction',
  'Guerre',
  'Horreur, Thriller',
  'Musical',
  'Western',
];

export default function Catalogue({ type, items }) {
  const { statuts } = useApp();
  const [recherche, setRecherche] = useState('');
  const [lance, setLance] = useState('');
  const [filtreVu, setFiltreVu] = useState('tous');
  const [filtreAvoir, setFiltreAvoir] = useState('jai'); // par défaut : les œuvres que j'ai
  const [filtreGenre, setFiltreGenre] = useState('');
  const [tri, setTri] = useState('note'); // par défaut : note IMDb décroissante
  const [limite, setLimite] = useState(PAS);
  const [selection, setSelection] = useState(null);

  const estCatalogueSeries = type === 'series';

  const champStatut = (it, qui) => {
    const st = statuts[it.reference];
    return st ? st[qui] : qui === 's' ? it['VU Sylvain'] : it['VU Jess'];
  };

  // « J'ai » : 1 (film possédé) ou nombre d'épisodes (série). Vide = possédé par défaut.
  const aCe = (it) => {
    const a = it["J'ai"];
    return a == null || a === '' || Number(a) > 0;
  };

  // compteurs pour les puces de filtre rapide
  const compteurs = useMemo(() => {
    let vu = 0, envie = 0, jai = 0;
    for (const it of items) {
      if (champStatut(it, 's')) vu++;
      if ((statuts[it.reference] || {}).e) envie++;
      if (aCe(it)) jai++;
    }
    return { tout: items.length, vu, pasVu: items.length - vu, envie, jai, pasEu: items.length - jai };
  }, [items, statuts]);

  const resultats = useMemo(() => {
    const terme = lance.trim().toLowerCase();

    const res = items.filter((it) => {
      if (filtreVu === 'vuS' && !champStatut(it, 's')) return false;
      if (filtreVu === 'pasVuS' && champStatut(it, 's')) return false;
      if (filtreVu === 'envie' && !(statuts[it.reference] || {}).e) return false;
      if (filtreAvoir === 'jai' && !aCe(it)) return false;
      if (filtreAvoir === 'pas' && aCe(it)) return false;
      if (filtreGenre && it.Genre !== filtreGenre && it['Genre 2nd'] !== filtreGenre) return false;
      if (terme) {
        const champs = [it.FILMS, it['Titre original'], it.Genre, it['Genre 2nd'], it.Réalisateur, it.Acteur, it.Franchise, it['MOTS CLEFS'], it.Pays, it.Style];
        if (!champs.some((c) => c && String(c).toLowerCase().includes(terme))) return false;
      }
      return true;
    });

    const triNormal = (a, b) => {
      if (tri === 'annee') return (b['Année'] || 0) - (a['Année'] || 0);
      if (tri === 'note') return (b['Note_IMDB'] || 0) - (a['Note_IMDB'] || 0);
      if (tri === 'maNote') return (b['Ma note'] || 0) - (a['Ma note'] || 0);
      return String(a.FILMS || '').localeCompare(String(b.FILMS || ''), 'fr');
    };

    // genre sélectionné : les œuvres du genre 1 d'abord, puis celles du genre 2nd
    const clefGenre = (it) => (it.Genre === filtreGenre ? 0 : 1);
    return [...res].sort((a, b) => (filtreGenre ? clefGenre(a) - clefGenre(b) || triNormal(a, b) : triNormal(a, b)));
  }, [items, statuts, lance, filtreVu, filtreAvoir, filtreGenre, tri]);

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

        <select value={filtreGenre} onChange={(e) => (setFiltreGenre(e.target.value), setLimite(PAS))}>
          <option value="">Tous les genres</option>
          {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>

        <select value={tri} onChange={(e) => setTri(e.target.value)}>
          <option value="titre">Tri : titre A→Z</option>
          <option value="annee">Tri : année ↓</option>
          <option value="note">Tri : note IMDb ↓</option>
          <option value="maNote">Tri : ma note ↓</option>
        </select>
      </div>

      <div className="chips-filtre">
        <button className={'chips-filtre-puce' + (filtreVu === 'tous' ? ' active' : '')} onClick={() => (setFiltreVu('tous'), setLimite(PAS))}>
          Tout <span className="chips-compte">{compteurs.tout.toLocaleString('fr-FR')}</span>
        </button>
        <button className={'chips-filtre-puce vu' + (filtreVu === 'vuS' ? ' active' : '')} onClick={() => (setFiltreVu('vuS'), setLimite(PAS))}>
          ✓ Vu <span className="chips-compte">{compteurs.vu.toLocaleString('fr-FR')}</span>
        </button>
        <button className={'chips-filtre-puce' + (filtreVu === 'pasVuS' ? ' active' : '')} onClick={() => (setFiltreVu('pasVuS'), setLimite(PAS))}>
          Pas vu <span className="chips-compte">{compteurs.pasVu.toLocaleString('fr-FR')}</span>
        </button>
        <button className={'chips-filtre-puce envie' + (filtreVu === 'envie' ? ' active' : '')} onClick={() => (setFiltreVu('envie'), setLimite(PAS))}>
          ★ Envie <span className="chips-compte">{compteurs.envie.toLocaleString('fr-FR')}</span>
        </button>
        <button className={'chips-filtre-puce jai' + (filtreAvoir === 'jai' ? ' active' : '')} onClick={() => (setFiltreAvoir(filtreAvoir === 'jai' ? '' : 'jai'), setLimite(PAS))}>
          ✓ J'ai <span className="chips-compte">{compteurs.jai.toLocaleString('fr-FR')}</span>
        </button>
        <button className={'chips-filtre-puce pas-eu' + (filtreAvoir === 'pas' ? ' active' : '')} onClick={() => (setFiltreAvoir(filtreAvoir === 'pas' ? '' : 'pas'), setLimite(PAS))}>
          ✗ Pas eu <span className="chips-compte">{compteurs.pasEu.toLocaleString('fr-FR')}</span>
        </button>
      </div>

      <p className="compte-resultats">
        {resultats.length.toLocaleString('fr-FR')} résultat{resultats.length > 1 ? 's' : ''}
        {filtreGenre && resultats.length > 0 && ' — genre principal d’abord, puis genre secondaire'}
      </p>

      <div className="grille">
        {visibles.map((it) => (
          <CarteFilm
            key={it.reference || it.FILMS}
            film={it}
            ouvrir={setSelection}
            genreSecondaire={filtreGenre !== '' && it.Genre !== filtreGenre}
          />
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
