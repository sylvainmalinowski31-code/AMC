import React, { useRef } from 'react';
import { useApp } from '../contexte.jsx';
import { exporterSauvegarde, importerSauvegarde } from '../lib/storage.js';

export default function SettingsModal({ fermer }) {
  const { reglages, enregistrerReglages } = useApp();
  const [modele, setModele] = useState(reglages.nasModele);
  const [chemin, setChemin] = useState(reglages.nasChemin);
  const [message, setMessage] = useState('');
  const inputFichier = useRef(null);

  const enregistrer = () => {
    enregistrerReglages({ ...reglages, nasModele: modele.trim(), nasChemin: chemin.trim() });
    setMessage('Réglages enregistrés ✓');
    setTimeout(() => setMessage(''), 2500);
  };

  const telecharger = () => {
    const data = exporterSauvegarde();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `amc-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importer = async (e) => {
    const fichier = e.target.files[0];
    if (!fichier) return;
    try {
      importerSauvegarde(JSON.parse(await fichier.text()));
      alert('Sauvegarde importée ✓ Rechargez la page.');
      location.reload();
    } catch (err) {
      alert('Import impossible : ' + err.message);
    }
    e.target.value = '';
  };

  return (
    <div className="modale" onClick={fermer}>
      <div className="modale-contenu" onClick={(e) => e.stopPropagation()}>
        <button className="fermer" onClick={fermer}>✕</button>
        <h2>⚙️ Réglages</h2>

        <h3>Lien NAS</h3>
        <p className="aide">
          Un lien SMB (\\192.168.1.XX\films\…) ne peut pas être ouvert par un navigateur.
          Pour un lien cliquable, indiquez plus tard l'adresse web de votre serveur
          (Plex, Jellyfin, Synology File Station…) en utilisant les variables
          <code>{' {Titre} {Genre} {Annee} {Reference}'}</code>.
        </p>
        <label className="champ">
          Modèle d'URL du NAS (optionnel, pour plus tard)
          <input
            type="text"
            placeholder="ex : http://192.168.1.50:8096/web/#!item?titre={Titre}"
            value={modele}
            onChange={(e) => setModele(e.target.value)}
          />
        </label>
        <label className="champ">
          Chemin copiable (bouton « Copier le chemin » sur les fiches)
          <input
            type="text"
            value={chemin}
            onChange={(e) => setChemin(e.target.value)}
          />
        </label>
        <button className="bouton" onClick={enregistrer}>Enregistrer</button>
        {message && <span className="message-ok"> {message}</span>}

        <h3>Sauvegarde des statuts (Vu / Envie de voir)</h3>
        <p className="aide">
          Vos cases cochées sont enregistrées automatiquement dans ce navigateur.
          Exportez régulièrement un fichier de sauvegarde (il pourra plus tard alimenter
          votre tableau Google Sheets / Excel).
        </p>
        <div className="modale-actions">
          <button className="bouton" onClick={telecharger}>⬇️ Exporter la sauvegarde</button>
          <button className="bouton" onClick={() => inputFichier.current.click()}>⬆️ Importer une sauvegarde</button>
          <input ref={inputFichier} type="file" accept=".json" hidden onChange={importer} />
        </div>
      </div>
    </div>
  );
}
