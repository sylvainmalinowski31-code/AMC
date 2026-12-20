import React from 'react';
import { useApp } from '../contexte.jsx';

export default function CarteFilm({ film, badge, enAvant, ouvrir, genreSecondaire }) {
  const { estVu, estEnvie, basculerStatut } = useApp();
  const vu = estVu(film, 's');
  const envie = estEnvie(film);
  const note = film['Note_IMDB'] ?? film['Ma note'];
  const maNote = film['Ma note'];

  // « J'ai » : 1 (film possédé) ou nombre d'épisodes (série). Vide = possédé par défaut.
  const avoir = film["J'ai"];
  const avoirRenseigne = avoir != null && avoir !== '';
  const jai = !avoirRenseigne || Number(avoir) > 0;
  const estSerie = film.Saisons != null;

  return (
    <div
      className={'carte' + (enAvant ? ' carte-une' : '') + (vu ? ' carte-vu' : '')
        + (jai ? (estSerie ? ' carte-jai-serie' : ' carte-jai-film') : '')}
      onClick={() => ouvrir && ouvrir(film)}
      role={ouvrir ? 'button' : undefined}
    >
      <div className="carte-affiche">
        {film.affiche ? (
          <img src={film.affiche} loading="lazy" alt={`Affiche : ${film.FILMS}`} />
        ) : (
          <div className="affiche-vide">
            <span className="affiche-vide-icone">🎞️</span>
            <span className="affiche-vide-titre">{film.FILMS}</span>
            {film['Année'] ? <span className="affiche-vide-annee">{film['Année']}</span> : null}
          </div>
        )}
        {maNote != null && <span className="note-perso" title="Ma note">Ma note · {maNote}/20</span>}
        {film.note_tmdb != null && <span className="note-tmdb">★ {film.note_tmdb}</span>}
        {avoirRenseigne && (
          jai ? (
            <span className="avoir-badge" title="J'ai">
              ✓ J'ai{film.Saisons != null && Number(avoir) > 0 ? ` · ${avoir} ép.` : ''}
            </span>
          ) : (
            <span className="avoir-badge non" title="Pas eu">✗ Pas eu</span>
          )
        )}
      </div>

      <div className="carte-corps">
        <div className="carte-titre">{film.FILMS}</div>
        <div className="carte-sous-titre">
          {film['Année'] || '—'}
          {film.Genre ? ` · ${film.Genre}` : ''}
          {film['Genre 2nd'] ? ` + ${film['Genre 2nd']}` : ''}
        </div>

        {(badge || note != null || film.Saisons != null) && (
          <div className="carte-badges">
            {note != null && <span className="badge badge-note">★ {note}/20</span>}
            {String(film['Lien NAS'] || '').trim() && <span className="badge badge-nas">💾 NAS</span>}
            {genreSecondaire && <span className="badge badge-g2">Genre 2</span>}
            {film.Saisons != null && (
              <span className="badge">{film.Saisons} saison{film.Saisons > 1 ? 's' : ''}</span>
            )}
            {badge && <span className="badge badge-date">{badge}</span>}
          </div>
        )}

        {film.Oscar > 0 && (
          <div className="carte-oscar">🏆 {film.Oscar} Oscar{film.Oscar > 1 ? 's' : ''}{film['Nomination Oscar'] ? ` · ${film['Nomination Oscar']} nom.` : ''}</div>
        )}

        <div className="carte-statuts" onClick={(e) => e.stopPropagation()}>
          <label className={'puce' + (vu ? ' puce-active' : '')} title="Vu">
            <input type="checkbox" checked={vu} onChange={() => basculerStatut(film.reference, 's')} />
            {vu ? '✓ Vu' : 'Vu ?'}
          </label>
          <label className={'puce' + (envie ? ' puce-envie' : '')} title="Envie de voir">
            <input type="checkbox" checked={envie} onChange={() => basculerStatut(film.reference, 'e')} />
            {envie ? '★ Envie' : '☆ Envie'}
          </label>
        </div>
      </div>
    </div>
  );
}
