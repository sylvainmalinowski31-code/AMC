import React, { useMemo, useState } from 'react';
import { useApp } from '../contexte.jsx';
import { construireAgenda, formateDateFr } from '../lib/dates.js';
import { genererAlauneAuto } from '../lib/alaune.js';
import { NAS_PORTAIL } from '../lib/nas.js';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';
import IntroNas from '../components/IntroNas.jsx';

const TYPE_LABEL = { cine: '🎬 Cinéma', streaming: '📺 Streaming / DVD' };

function SectionAgenda({ titre, items, ouvrir, vide }) {
  if (!items.length) {
    return vide ? null : (
      <section className="section">
        <h2>{titre}</h2>
        <p className="vide">Rien pour le moment.</p>
      </section>
    );
  }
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
      {[...parMois.entries()].map(([cle, liste]) => (
        <div key={cle} className="groupe-mois">
          <h3>{formateMois(cle)}</h3>
          <div className="grille">
            {liste.map((it) => (
              <CarteFilm
                key={it.film.reference}
                film={it.film}
                badge={`${TYPE_LABEL[it.type]} · ${formateDateFr(it.date)}`}
                ouvrir={ouvrir}
              />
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
  const [recherche, setRecherche] = useState('');
  const [introNas, setIntroNas] = useState(false);

  const ouvrirNas = () => {
    setIntroNas(true);
  };
  const finIntroNas = () => {
    setIntroNas(false);
    window.open(NAS_PORTAIL, '_blank', 'noreferrer');
  };

  const agenda = useMemo(
    () => construireAgenda(films, statuts),
    [films, statuts]
  );

  // « J'ai » : 1 (film possédé) ou nombre d'épisodes (série). Vide = possédé par défaut.
  const aCe = (it) => {
    const a = it["J'ai"];
    return a == null || a === '' || Number(a) > 0;
  };

  const stats = useMemo(() => {
    let vuS = 0, envie = 0, jaiF = 0, jaiS = 0;
    for (const f of films) {
      const st = statuts[f.reference] || {};
      if (st.s ?? f['VU Sylvain']) vuS++;
      if (st.e) envie++;
      if (aCe(f)) jaiF++;
    }
    for (const s of series) if (aCe(s)) jaiS++;
    return { jaiF, jaiS, vuS, envie };
  }, [films, series, statuts]);

  // « À la une » : sélections manuelles (films ET séries) + génération
  // automatique (anciens opus d'une franchise dont une sortie approche,
  // et séries du moment dont la saison est en cours)
  const aLaUne = useMemo(() => {
    const indexParRef = new Map();
    for (const f of films) if (f.reference) indexParRef.set(f.reference, f);
    for (const s of series) if (s.reference) indexParRef.set(s.reference, s);

    const manuelles = (alaune || [])
      .map((e) => (typeof e === 'string' ? { ref: e } : e))
      .map((e) => ({ ...e, film: indexParRef.get(e.ref) }))
      .filter((e) => e.film);

    const auto = genererAlauneAuto(films, statuts)
      .map((e) => ({ ...e, film: indexParRef.get(e.ref) }))
      .filter((e) => e.film);

    // séries du moment : saison en cours (Vu < Saisons)
    const seriesMoment = series
      .filter((s) => {
        const vu = Number(s.Vu);
        const saisons = Number(s.Saisons);
        return vu > 0 && saisons > 0 && vu < saisons;
      })
      .slice(0, 3)
      .map((s) => ({
        ref: s.reference,
        film: s,
        commentaire: `Saison ${Number(s.Vu) + 1} en cours · ${s.Vu}/${s.Saisons} saisons vues`,
        origine: 'auto-serie',
      }));

    const deja = new Set([...manuelles, ...auto].map((e) => e.ref));
    const tout = [...manuelles, ...auto, ...seriesMoment.filter((e) => !deja.has(e.ref))];
    return tout.slice(0, 8); // règle éditoriale : jamais plus de 8
  }, [films, series, statuts, alaune]);

  return (
    <div>
      {introNas && <IntroNas onFin={finIntroNas} />}
      <form
        className="accueil-recherche"
        onSubmit={(e) => {
          e.preventDefault();
          if (recherche.trim()) allerOnglet('recherche', recherche.trim());
        }}
      >
        <input
          className="champ-recherche"
          type="search"
          placeholder="Rechercher un film ou une série (titre, genre, acteur…)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <button className="bouton" type="submit">Rechercher</button>
      </form>

      <section className="stats-bandeau">
        <div className="stat"><strong>{stats.jaiF.toLocaleString('fr-FR')}</strong><span>films que j'ai</span></div>
        <div className="stat"><strong>{stats.jaiS.toLocaleString('fr-FR')}</strong><span>séries que j'ai</span></div>
        <div className="stat"><strong>{stats.vuS.toLocaleString('fr-FR')}</strong><span>vus</span></div>
        <a
          className="stat stat-lien"
          href={NAS_PORTAIL}
          target="_blank"
          rel="noreferrer"
          title="Ouvrir le gestionnaire de fichiers du NAS"
          onClick={(e) => { e.preventDefault(); ouvrirNas(); }}
        >
          <strong>🗄️ NAS</strong><span>ouvrir le NAS</span>
        </a>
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

      <SectionAgenda titre="🔥 En ce moment" items={agenda.moment} ouvrir={setSelection} />
      <SectionAgenda titre="📆 Prochainement" items={agenda.prochainement} ouvrir={setSelection} vide />

      <section className="section raccourcis">
        <h2>Explorer</h2>
        <div className="raccourcis-boutons">
          <button className="bouton" onClick={() => allerOnglet('films')}>🎬 Tous les films</button>
          <button className="bouton" onClick={() => allerOnglet('series')}>📺 Toutes les séries</button>
        </div>
      </section>

      {selection && (
        <DetailModal film={selection} fermer={() => setSelection(null)} ouvrirFilm={setSelection} />
      )}
    </div>
  );
}
