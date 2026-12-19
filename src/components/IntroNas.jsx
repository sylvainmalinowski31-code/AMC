import React from 'react';
import { NAS_PORTAIL } from '../lib/nas.js';

// Overlay plein écran : intro vidéo puis ouverture du NAS.
// Un clic passe l'intro. Réutilisé par le lien NAS de l'accueil et le logo A.
export default function IntroNas({ onFin }) {
  return (
    <div className="intro-nas" onClick={onFin} title="Cliquer pour passer l'intro">
      <video
        className="intro-nas-video"
        src={`${import.meta.env.BASE_URL}IntroA.mp4`}
        autoPlay
        onEnded={onFin}
      />
    </div>
  );
}
