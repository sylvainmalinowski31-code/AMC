import React, { useMemo, useState } from 'react';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';

const PAS = 60;

function cherche(items, terme) {
  const t = terme.toLowerCase();
  return items.filter((it) => {
    const champs = [it.FILMS, it['Titre original'], it.Genre, it['Genre 2nd'], it.Réalisateur, it.Acteur, it.Franchise, it['MOTS CLEFS'], it.Icones, it.Pays, it.Style, it.Prod];
    return champs.some((c) => c && String(c).toLowerCase().includes(t));
  });
}

export default function Recherche({ q, films, series }) {
  const [selection, setSelection] = useState(null);
  const [limiteF, setLimiteF] = useState(PAS);
  const [limiteS, setLimiteS] = useState(PAS);

  const resultats = useMemo(() => {
    const terme = (q || '').trim();
    if (!terme) return { films: [], series: [] };
    return { films: cherche(films, terme), series: cherche(series, terme) };
  }, [q, films, series]);

  const total = resultats.films.length + resultats.series.length;

  return (
    <div>
      <h2 className="titre-recherche">
        {total > 0
          ? `${total.toLocaleString('fr-FR')} résultat${total > 1 ? 's' : ''} pour « ${q} »`
          : `Aucun résultat pour « ${q} »`}
      </h2>

      {resultats.films.length > 0 && (
        <section className="section">
          <h2>🎬 Films ({resultats.films.length.toLocaleString('fr-FR')})</h2>
          <div className="grille">
            {resultats.films.slice(0, limiteF).map((f) => (
              <CarteFilm key={f.reference} film={f} ouvrir={setSelection} />
            ))}
          </div>
          {resultats.films.length > limiteF && (
            <div className="centre">
              <button className="bouton" onClick={() => setLimiteF(l + PAS)}>
                Afficher plus ({(resultats.films.length - limiteF).toLocaleString('fr-FR')} restants)
              </button>
            </div>
          )}
        </section>
      )}

      {resultats.series.length > 0 && (
        <section className="section">
          <h2>📺 Séries ({resultats.series.length.toLocaleString('fr-FR')})</h2>
          <div className="grille">
            {resultats.series.slice(0, limiteS).map((s) => (
              <CarteFilm key={s.reference} film={s} ouvrir={setSelection} />
            ))}
          </div>
          {resultats.series.length > limiteS && (
            <div className="centre">
              <button className="bouton" onClick={() => setLimiteS(l + PAS)}>
                Afficher plus ({(resultats.series.length - limiteS).toLocaleString('fr-FR')} restants)
              </button>
            </div>
          )}
        </section>
      )}

      {total === 0 && q && <p className="vide centre">Essaie un autre mot-clé (titre, genre, acteur, réalisateur…).</p>}

      {selection && (
        <DetailModal film={selection} fermer={() => setSelection(null)} ouvrirFilm={setSelection} />
      )}
    </div>
  );
}
