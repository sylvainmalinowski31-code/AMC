import React, { useMemo, useState } from 'react';
import { useApp } from '../contexte.jsx';
import { construireAgenda, formateDateFr } from '../lib/dates.js';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';

function SectionAgenda({ titre, items, empty, ouvrir }) {
  if (!items.length) return null;
  // Regrouper par mois
  const parMois = new Map();
  for (const it of items) {
    const cle = it.date.getFullYear() * 100 + it.date.getMonth();
    if (!parMois.has(cle)) parMois.set(cle, []);
    parMois.get(cle).push(it);
  }
  return (
    <section className="section">
      <h2>{titre}</h2>
      {items.length === 0 && <p className="vide">{empty}</p>}
      {[...parMois.entries()].map(([cle, liste]) => (
        <div key={cle} className="groupe-mois">
          <h3>{formateMois(cle)}</h3>
          <div className="grille">
            {liste.map((it) => (
              <CarteFilm key={it.film.reference + it.ecart} film={it.film} badge={formateDateFr(it.date)} ouvrir={ouvrir} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function formateMois(cle) {
  const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  return `${MOIS[cle % 100]} ${Math.floor(cle / 100)}`;
}

export default function Home({ films, series, allerOnglet }) {
  const { statuts, alaune } = useApp();
  const [selection, setSelection] = useState(null);

  const agenda = useMemo(
    () => construireAgenda(films, statuts),
    [films, statuts]
  );

  const stats = useMemo(() => {
    let vuS = 0, envie = 0;
    for (const f of films) {
      const st = statuts[f.reference] || {};
      if (st.s ?? f['VU Sylvain']) vuS++;
      if (st.e) envie++;
    }
    return { total: films.length, vuS, envie, series: series.length };
  }, [films, series, statuts]);

  // "À la une" : références du fichier data/alaune.json (ou local), sinon rien
  const indexParRef = useMemo(() => {
    const m = new Map();
    for (const f of films) if (f.reference) m.set(f.reference, f);
    return m;
  }, [films]);
  const aLaUne = (alaune || [])
    .map((e) => ({ ...(typeof e === 'string' ? { ref: e } : e), film: indexParRef.get(typeof e === 'string' ? e : e.ref) }))
    .filter((e) => e.film);

  return (
    <div>
      <section className="stats-bandeau">
        <div className="stat"><strong>{stats.total.toLocaleString('fr-FR')}</strong><span>films</span></div>
        <div className="stat"><strong>{stats.series.toLocaleString('fr-FR')}</strong><span>séries</span></div>
        <div className="stat"><strong>{stats.vuS.toLocaleString('fr-FR')}</strong><span>vus</span></div>
        <div className="stat"><strong>{stats.envie.toLocaleString('fr-FR')}</strong><span>envie de voir</span></div>
      </section>

      {aLaUne.length > 0 && (
        <section className="section section-une">
          <h2>⭐ À la une</h2>
          <div className="grille">
            {aLaUne.map((e) => (
              <CarteFilm key={'une-' + e.ref} film={e.film} badge={e.commentaire} enAvant ouvrir={setSelection} />
            ))}
          </div>
        </section>
      )}

      <SectionAgenda titre="🍿 Prochainement au cinéma" items={agenda.cine} ouvrir={setSelection} />
      <SectionAgenda titre="📺 Prochainement en streaming / DVD" items={agenda.streaming} ouvrir={setSelection} />

      <section className="section raccourcis">
        <h2>Explorer</h2>
        <div className="raccourcis-boutons">
          <button className="bouton" onClick={() => allerOnglet('films')}>🎬 Tous les films</button>
          <button className="bouton" onClick={() => allerOnglet('series')}>📺 Toutes les séries</button>
        </div>
      </section>

      {selection && <DetailModal film={selection} fermer={() => setSelection(null)} />}
    </div>
  );
}
