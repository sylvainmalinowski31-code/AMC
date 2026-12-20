import React from 'react';
import { useApp } from '../contexte.jsx';
import { appliquerModele, urlNasValide, cheminNas, DOSSIERS_GENRE, NAS_PORTAIL } from '../lib/nas.js';
import { liensDe } from '../lib/liens.js';

function Ligne({ label, valeur }) {
  if (valeur == null || valeur === '' || valeur === '/') return null;
  return (
    <div className="ligne">
      <span className="ligne-label">{label}</span>
      <span className="ligne-valeur">{valeur}</span>
    </div>
  );
}

// Budget / Box office : afficher les nombres en millions de dollars
function formatMillions(v) {
  if (v == null || v === '') return v;
  const s = String(v).trim();
  if (/^\d+([.,]\d+)?$/.test(s)) return `${s.replace('.', ',')} M$`;
  return s;
}

// Mots-clefs / Icones : chaque mot est cliquable -> recherche des memes mots-clefs
function ListeMots({ label, valeur }) {
  if (valeur == null || valeur === '') return null;
  const mots = String(valeur).split(/[,;·|]/).map((m) => m.trim()).filter(Boolean);
  if (!mots.length) return null;
  return (
    <div className="ligne">
      <span className="ligne-label">{label}</span>
      <span className="ligne-valeur mots-clics">
        {mots.map((m, i) => (
          <button
            key={i}
            className="mot-clic"
            title={`Voir toutes les œuvres avec « ${m} »`}
            onClick={() => {
              window.location.href = `${import.meta.env.BASE_URL}?page=recherche&q=${encodeURIComponent(m)}`;
            }}
          >
            {m}
          </button>
        ))}
      </span>
    </div>
  );
}

export default function DetailModal({ film, fermer, ouvrirFilm }) {
  const { reglages, estVu, estEnvie, basculerStatut, estUne, basculerUne } = useApp();
  const urlNas = appliquerModele(reglages.nasModele, film);
  const chemin = cheminNas(reglages.nasChemin, film);
  const liens = liensDe(film);
  const lienDirect = String(film['Lien NAS'] || '').trim();
  const genre = String(film.Genre || '').trim();
  const dossierGenre = DOSSIERS_GENRE[genre] || '';

  return (
    <div className="modale" onClick={fermer}>
      <div className="modale-contenu" onClick={(e) => e.stopPropagation()}>
        {film.bande && (
          <div
            className="modale-bande"
            style={{ backgroundImage: `url(${film.bande})` }}
          />
        )}
        <div className="modale-entete">
          {film.affiche && (
            <img className="modale-affiche" src={film.affiche} alt={`Affiche : ${film.FILMS}`} />
          )}
          <div className="modale-titres">
            <button className="fermer" onClick={fermer}>✕</button>
            <h2>{film.FILMS}</h2>
            {film['Titre original'] && film['Titre original'] !== film.FILMS && (
              <p className="titre-original">{film['Titre original']}</p>
            )}
          </div>
        </div>

        {film.synopsis && <p className="synopsis">{film.synopsis}</p>}

        <div className="modale-statuts">
          <label className={'puce' + (estVu(film, 's') ? ' puce-active' : '')}>
            <input type="checkbox" checked={estVu(film, 's')} onChange={() => basculerStatut(film.reference, 's')} />
            Vu
          </label>
          <label className={'puce' + (estEnvie(film) ? ' puce-envie' : '')}>
            <input type="checkbox" checked={estEnvie(film)} onChange={() => basculerStatut(film.reference, 'e')} />
            ★ Envie de voir
          </label>
          <button
            className={'puce puce-une' + (estUne(film.reference) ? ' puce-active' : '')}
            onClick={() => basculerUne(film.reference)}
            title="Gérer les films mis en avant sur l'accueil"
          >
            {estUne(film.reference) ? '★ Sur la une' : '☆ Mettre à la une'}
          </button>
        </div>

        {liens.length > 0 && (
          <div className="liens-bloc">
            <h3>🔗 Films & séries liés</h3>
            <div className="puces-liens">
              {liens.map((l, i) =>
                l.item ? (
                  <button
                    key={i}
                    className={'puce puce-lien' + (l.type === 'serie' ? ' puce-serie' : ' puce-film')}
                    title={l.type === 'serie' ? 'Série — ouvrir la fiche' : 'Film — ouvrir la fiche'}
                    onClick={() => ouvrirFilm && ouvrirFilm(l.item)}
                  >
                    <span className="puce-type">{l.type === 'serie' ? '📺 Série' : '🎬 Film'}</span>
                    {l.nom}
                  </button>
                ) : (
                  <span key={i} className="puce puce-absent" title="Correspondance exacte introuvable dans la base">
                    <span className="puce-type">{l.type === 'serie' ? '📺 Série' : '🎬 Film'}</span>
                    {l.nom}
                  </span>
                )
              )}
            </div>
          </div>
        )}

        <div className="modale-actions">
          {lienDirect ? (
            <a className="bouton bouton-nas-direct" href={lienDirect} target="_blank" rel="noopener noreferrer">
              💾 Ouvrir le fichier sur le NAS
            </a>
          ) : dossierGenre ? (
            <a className="bouton bouton-nas-direct" href={dossierGenre} target="_blank" rel="noopener noreferrer">
              📁 Dossier {genre} sur le NAS
            </a>
          ) : urlNasValide(reglages.nasModele) ? (
            <a className="bouton" href={urlNas} target="_blank" rel="noopener noreferrer">
              ▶ Ouvrir sur le NAS
            </a>
          ) : (
            <a className="bouton" href={NAS_PORTAIL} target="_blank" rel="noopener noreferrer">
              ▶ Ouvrir sur le NAS
            </a>
          )}
        </div>

        <div className="fiche">
          <Ligne label="Année" valeur={film['Année']} />
          <Ligne label="Saisons" valeur={film.Saisons} />
          <Ligne label="Saisons vues" valeur={film['Vu saisons']} />
          <Ligne label="Diffusion" valeur={film.Diffusion} />
          <Ligne label="Durée" valeur={film['Durée']} />
          <Ligne label="J'ai" valeur={film["J'ai"] == null || film["J'ai"] === '' ? 'Oui (par défaut)' : film.Saisons != null ? `${film["J'ai"]} épisode${film["J'ai"] > 1 ? 's' : ''}` : Number(film["J'ai"]) > 0 ? 'Oui' : 'Non'} />
          <Ligne label="Genre" valeur={film.Genre} />
          <Ligne label="Genre 2nd" valeur={film['Genre 2nd']} />
          <Ligne label="Réalisateur" valeur={film['Réalisateur']} />
          <Ligne label="Acteurs" valeur={film.Acteur} />
          <Ligne label="Compositeur" valeur={film.Compositeur} />
          <Ligne label="Note IMDb" valeur={film['Note_IMDB'] != null ? `${film['Note_IMDB']}/20` : null} />
          <Ligne label="Note TMDB" valeur={film.note_tmdb != null ? `${film.note_tmdb}/10` : null} />
          <Ligne label="Ma note" valeur={film['Ma note'] != null ? `${film['Ma note']}/20` : null} />
          <Ligne label="Classement IMDb" valeur={film['IMDB_rang']} />
          <Ligne label="Ma critique" valeur={film['Ma critique']} />
          <Ligne label="Franchise" valeur={film.Franchise} />
          <Ligne label="Sortie cinéma (FR)" valeur={film['Sortie ciné fr']} />
          <Ligne label="Sortie DVD / streaming" valeur={film['Sortie dvd / blu ray / streaming']} />
          <Ligne label="Visionnage" valeur={film.Visionnage} />
          <Ligne label="Pays" valeur={film.Pays} />
          <Ligne label="Production" valeur={film.Prod} />
          <Ligne label="Budget" valeur={formatMillions(film.Budget)} />
          <Ligne label="Box Office" valeur={formatMillions(film['Box Office'])} />
          <Ligne label="Public" valeur={film.Public} />
          <Ligne label="Style" valeur={film.Style} />
          <Ligne label="Origines" valeur={film.Origines} />
          <Ligne label="Oscars" valeur={film.Oscar > 0 ? `${film.Oscar} gain(s), ${film['Nomination Oscar']} nomination(s)` : null} />
          <Ligne label="Récompenses" valeur={film['Récompenses']} />
          <ListeMots label="Mots-clefs" valeur={film['MOTS CLEFS']} />
          <ListeMots label="Icones" valeur={film.Icones} />
          <Ligne label="Sur le NAS" valeur={film['Disque Dur'] ? `Disque ${film['Disque Dur']} · ${film.Go} Go` : null} />
          <Ligne label="Lien disque" valeur={film['Lien disque']} />
        </div>
      </div>
    </div>
  );
}
