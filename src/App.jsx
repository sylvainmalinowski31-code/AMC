import React, { useEffect, useState } from 'react';
import { FournisseurApp, useApp } from './contexte.jsx';
import Home from './pages/Home.jsx';
import Catalogue from './pages/Catalogue.jsx';
import Agenda from './pages/Agenda.jsx';
import Recherche from './pages/Recherche.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import { construireIndexLiens } from './lib/liens.js';
import { NAS_PORTAIL } from './lib/nas.js';
import IntroNas from './components/IntroNas.jsx';
import './styles.css';

const ONGLETS = [
  { id: 'accueil', libelle: '🏠 Accueil' },
  { id: 'films', libelle: '🎬 Films' },
  { id: 'series', libelle: '📺 Séries' },
  { id: 'agenda', libelle: '🗓️ Agenda' },
];

function Contenu() {
  const params = new URLSearchParams(location.search);
  const pageInitiale = params.get('page');
  const ongletInitial = ['accueil', 'films', 'series', 'agenda', 'recherche'].includes(pageInitiale)
    ? pageInitiale
    : 'accueil';
  const [onglet, setOnglet] = useState(ongletInitial);
  const [rechercheQ, setRechercheQ] = useState(params.get('q') || '');
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [films, setFilms] = useState(null);
  const [series, setSeries] = useState(null);
  const [agenda, setAgenda] = useState({ filmsVu: [], seriesVu: [], enCours: [] });
  const [erreur, setErreur] = useState(null);
  const [introNas, setIntroNas] = useState(false);
  const { definirAlaune } = useApp();

  const ouvrirNasDepuisLogo = () => {
    setIntroNas(true);
  };
  const finIntroNasLogo = () => {
    setIntroNas(false);
    window.open(NAS_PORTAIL, '_blank', 'noreferrer');
  };

  const changerOnglet = (id, q) => {
    setOnglet(id);
    if (q != null) setRechercheQ(q);
    const url = new URL(location.href);
    if (id === 'accueil') url.searchParams.delete('page');
    else url.searchParams.set('page', id);
    if (q != null) url.searchParams.set('q', q);
    history.replaceState(null, '', url);
  };

  useEffect(() => {
    Promise.all([
      fetch('/AMC/data/films.json').then((r) => {
        if (!r.ok) throw new Error(`films.json : HTTP ${r.status}`);
        return r.json();
      }),
      fetch('/AMC/data/series.json')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch('/AMC/data/alaune.json')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch('/AMC/data/agenda.json')
        .then((r) => (r.ok ? r.json() : { filmsVu: [], seriesVu: [], enCours: [] }))
        .catch(() => ({ filmsVu: [], seriesVu: [], enCours: [] })),
    ])
      .then(([f, s, a, ag]) => {
        setFilms(f);
        setSeries(s);
        setAgenda(ag);
        construireIndexLiens(f, s);
        if (a.length) definirAlaune(a);
      })
      .catch((e) => setErreur(e.message));
  }, []);

  if (erreur) {
    return (
      <div className="chargement">
        <p>⚠️ Impossible de charger les données : {erreur}</p>
      </div>
    );
  }
  if (!films) {
    return <div className="chargement">Chargement de la bibliothèque…</div>;
  }

  return (
    <div className="app">
      {introNas && <IntroNas onFin={finIntroNasLogo} />}
      <header className="entete">
        <h1
          className="logo logo-lettre"
          onClick={ouvrirNasDepuisLogo}
          title="Ouvrir le NAS"
          style={{ cursor: 'pointer' }}
        >
          <img src="/AMC/logo-a.png" alt="AMC" className="logo-image" />
        </h1>
        <nav className="onglets">
          {ONGLETS.map((o) => (
            <button
              key={o.id}
              className={'onglet' + (onglet === o.id ? ' actif' : '')}
              onClick={() => changerOnglet(o.id)}
            >
              {o.libelle}
            </button>
          ))}
        </nav>
        <button className="bouton-secondaire" onClick={() => setReglagesOuverts(true)}>
          ⚙️ Réglages
        </button>
      </header>

      <main className="principal">
        {onglet === 'accueil' && <Home films={films} series={series} allerOnglet={changerOnglet} />}
        {onglet === 'films' && <Catalogue type="films" items={films} />}
        {onglet === 'series' && <Catalogue type="series" items={series} />}
        {onglet === 'agenda' && <Agenda agenda={agenda} films={films} series={series} />}
        {onglet === 'recherche' && <Recherche q={rechercheQ} films={films} series={series} />}
      </main>

      <footer className="pied">
        <span>{films.length.toLocaleString('fr-FR')} films · {series.length.toLocaleString('fr-FR')} séries</span>
        <span>Affiches et synopsis : <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a> · pensez à exporter vos statuts depuis les Réglages</span>
      </footer>

      {reglagesOuverts && <SettingsModal fermer={() => setReglagesOuverts(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <FournisseurApp>
      <Contenu />
    </FournisseurApp>
  );
}
