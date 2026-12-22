import React, { useMemo, useState } from 'react';
import CarteFilm from '../components/CarteFilm.jsx';
import DetailModal from '../components/DetailModal.jsx';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// dates ISO (aaaa-mm-jj) de l'agenda -> « 5 décembre 2026 »
function formateIso(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${Number(m[3])} ${MOIS[Number(m[2]) - 1]} ${m[1]}`;
}

// Carte d'une série suivie : saison, épisodes vus / épisodes totaux, progression.
function CarteSerieEnCours({ e, ouvrir, termine }) {
  const pct = e.total ? Math.min(100, Math.round((e.vu / e.total) * 100)) : 0;
  const fiche = e.fiche || {
    reference: e.ref || 'agenda-' + e.titre,
    FILMS: e.titre,
    affiche: e.affiche,
  };
  return (
    <div className="carte carte-encours" onClick={() => e.fiche && ouvrir(e.fiche)} role={e.fiche ? 'button' : undefined}>
      <div className="carte-affiche">
        {fiche.affiche ? (
          <img src={fiche.affiche} loading="lazy" alt={`Affiche : ${e.titre}`} />
        ) : (
          <div className="affiche-vide">
            <span className="affiche-vide-icone">🎞️</span>
            <span className="affiche-vide-titre">{e.titre}</span>
          </div>
        )}
        <span className="encours-badge">Saison {e.saison}</span>
      </div>
      <div className="carte-corps">
        <div className="carte-titre">{e.titre}</div>
        <div className="carte-sous-titre">
          {e.vu}/{e.total} épisode{e.total > 1 ? 's' : ''} · {pct}%
          {e.date ? ` · dernier ép. le ${formateIso(e.date)}` : ''}
        </div>
        <div className="barre-progression">
          <div className="barre-progression-remplie" style={{ width: pct + '%' }} />
        </div>
        {termine && <div className="carte-sous-titre">Terminée en {e.anneeFin || '?'}</div>}
      </div>
    </div>
  );
}

function LigneJournal({ entree, ouvrir }) {
  const film = entree.fiche;
  return (
    <button className="journal-ligne" onClick={() => film && ouvrir(film)}>
      {film?.affiche ? (
        <img className="journal-affiche" src={film.affiche} loading="lazy" alt="" />
      ) : (
        <span className="journal-affiche journal-vide">🎞️</span>
      )}
      <span className="journal-titre">{entree.titre}</span>
      <span className="journal-detail">
        {entree.type === 'serie'
          ? `Saison ${entree.saison}${entree.vu < entree.total ? ` (${entree.vu}/${entree.total})` : ''}`
          : entree.lieu || ''}
      </span>
      {entree.maNote && <span className="journal-note">★ {entree.maNote}/20</span>}
      <span className="journal-date">{entree.date ? formateIso(entree.date) : '—'}</span>
    </button>
  );
}

export default function Agenda({ agenda, films, series }) {
  const [selection, setSelection] = useState(null);
  const [filtre, setFiltre] = useState('tout');

  const indexFilms = useMemo(() => new Map(films.map((f) => [f.reference, f])), [films]);
  const indexSeries = useMemo(() => new Map(series.map((s) => [s.reference, s])), [series]);

  // fiches réelles pour ouvrir la modale depuis les entrées d'agenda
  const filmsVu = useMemo(
    () => agenda.filmsVu.map((e) => ({ ...e, type: 'film', fiche: indexFilms.get(e.ref) })),
    [agenda, indexFilms]
  );
  const seriesVu = useMemo(
    () => agenda.seriesVu.map((e) => ({ ...e, type: 'serie', fiche: indexSeries.get(e.ref) })),
    [agenda, indexSeries]
  );
  const enCours = useMemo(
    () => (agenda.enCours || []).map((e) => ({ ...e, fiche: indexSeries.get(e.ref) })),
    [agenda, indexSeries]
  );
  const finisAnnee = useMemo(
    () => (agenda.finisAnnee || []).map((e) => ({ ...e, fiche: indexSeries.get(e.ref) })),
    [agenda, indexSeries]
  );
  // les 20 derniers films vus (onglet Vu F), en priorité dans « En cours »
  const filmsRecents = useMemo(
    () => (agenda.filmsRecents || filmsVu.slice(0, 20)).map((e) => ({ ...e, type: 'film', fiche: indexFilms.get(e.ref) })),
    [agenda, filmsVu, indexFilms]
  );

  // journal fusionné, du plus récent au plus ancien ;
  // les series sans date (colonne « Dernier épisode » vide dans Vu S)
  // sont conservees et regroupées en fin de liste (« Sans date »)
  const journal = useMemo(() => {
    const entries = [
      ...filmsVu.map((e) => ({ ...e, tri: e.date })),
      ...seriesVu.map((e) => ({ ...e, tri: e.date || '' })),
    ];
    const avecDate = entries.filter((e) => e.tri).sort((a, b) => b.tri.localeCompare(a.tri));
    const sansDate = entries.filter((e) => !e.tri);
    return [...avecDate, ...sansDate];
  }, [filmsVu, seriesVu]);

  const journalFiltre = useMemo(() => {
    if (filtre === 'films') return journal.filter((e) => e.type === 'film');
    if (filtre === 'series') return journal.filter((e) => e.type === 'serie');
    return journal;
  }, [journal, filtre]);

  // regroupement par année
  const parAnnee = useMemo(() => {
    const m = new Map();
    for (const e of journalFiltre) {
      const a = e.tri ? e.tri.slice(0, 4) : 'Sans date';
      if (!m.has(a)) m.set(a, []);
      m.get(a).push(e);
    }
    return [...m.entries()];
  }, [journalFiltre]);

  return (
    <div>
      <section className="section">
        <h2>📺 En cours</h2>
        <div className="encours-deux-colonnes">
          {/* Colonne gauche : les 20 derniers films vus (onglet Vu F) */}
          <div className="encours-colonne">
            <h3>🎬 Derniers films vus</h3>
            {filmsRecents.length === 0 ? (
              <p className="vide">Aucun film vu pour le moment.</p>
            ) : (
              <div className="grille grille-films-recents">
                {filmsRecents.map((e, i) => {
                  const fiche = e.fiche || {
                    reference: e.ref || 'agenda-' + e.titre,
                    FILMS: e.titre,
                    affiche: e.affiche,
                    'Année': e.annee,
                    'Ma note': e.maNote,
                  };
                  return (
                    <CarteFilm
                      key={'rec-' + (e.ref || e.titre) + i}
                      film={fiche}
                      badge={e.date ? formateIso(e.date) + (e.lieu ? ' · ' + e.lieu : '') : e.lieu || ''}
                      ouvrir={setSelection}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Colonne droite : séries en cours, puis saisons terminées à 100 % dans l'année */}
          <div className="encours-colonne">
            <h3>📺 Séries en cours</h3>
            {enCours.length === 0 ? (
              <p className="vide">Aucune série en cours pour le moment.</p>
            ) : (
              <div className="grille">
                {enCours.map((e) => (
                  <CarteSerieEnCours key={'enc-' + e.titre + e.saison} e={e} ouvrir={setSelection} />
                ))}
              </div>
            )}

            {finisAnnee.length > 0 && (
              <>
                <h3>🏁 Saisons terminées cette année</h3>
                <div className="grille">
                  {finisAnnee.map((e) => (
                    <CarteSerieEnCours key={'fin-' + e.titre + e.saison} e={e} ouvrir={setSelection} termine />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="journal-entete">
          <h2>🗓️ Journal de visionnage</h2>
          <div className="chips-filtre">
            <button className={'chips-filtre-puce' + (filtre === 'tout' ? ' active' : '')} onClick={() => setFiltre('tout')}>
              Tout <span className="chips-compte">{journal.length.toLocaleString('fr-FR')}</span>
            </button>
            <button className={'chips-filtre-puce vu' + (filtre === 'films' ? ' active' : '')} onClick={() => setFiltre('films')}>
              🎬 Films <span className="chips-compte">{filmsVu.length.toLocaleString('fr-FR')}</span>
            </button>
            <button className={'chips-filtre-puce' + (filtre === 'series' ? ' active' : '')} onClick={() => setFiltre('series')}>
              📺 Séries <span className="chips-compte">{seriesVu.length.toLocaleString('fr-FR')}</span>
            </button>
          </div>
        </div>
        {parAnnee.length === 0 ? (
          <p className="vide">Aucune entrée.</p>
        ) : (
          parAnnee.map(([annee, liste]) => (
            <div key={annee} className="journal-annee">
              <h3>{annee}</h3>
              {liste.map((e, i) => (
                <LigneJournal key={e.type + e.titre + e.saison + e.date + i} entree={e} ouvrir={setSelection} />
              ))}
            </div>
          ))
        )}
      </section>

      {selection && (
        <DetailModal film={selection} fermer={() => setSelection(null)} ouvrirFilm={setSelection} />
      )}
    </div>
  );
}
