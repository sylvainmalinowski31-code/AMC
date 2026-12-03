# AMC — Films & Séries

Site personnel de gestion de bibliothèque de films et séries, déployé sur GitHub Pages.

## Pages

- **Accueil** : statistiques, « À la une », agenda des prochaines sorties (cinéma / streaming-DVD) tirées des dates du tableau
- **Films** : recherche (titre, genre, acteur, réalisateur, mots-clefs…), filtres (vu / pas vu / envie de voir, genre), tri, fiches détaillées
- **Séries** : même moteur, en attente des données (remplir `public/data/series.json`)

## Données

- `public/data/films.json` — 10 510 films (extraits du site d'origine)
- `public/data/series.json` — liste vide pour l'instant (même format que les films)
- `public/data/alaune.json` — films « À la une » : liste de références, ex.
  `["F2021FAN0001", { "ref": "F2010FAN0002", "commentaire": "avant Dune 3" }]`

Le tableau Google Sheets / Excel de Sylvain reste la source de vérité. Les statuts cochés
sur le site sont stockés dans le navigateur (localStorage) et exportables en JSON
depuis ⚙️ Réglages.

## Développement

```bash
npm install
npm run dev      # serveur de développement
npm run build    # build de production dans dist/
npm run preview  # tester le build en local
```

## Déploiement

Le déploiement vers GitHub Pages est automatique à chaque `push` sur `main`
(via `.github/workflows/deploy.yml`).

Prérequis (une seule fois) : dans GitHub, **Settings → Pages → Source : GitHub Actions**.

## Lien NAS

Les navigateurs bloquent les liens SMB (`\\192.168.1.XX\films\…`). En attendant
la mise en place d'un serveur web (Plex, Jellyfin, File Station…), chaque fiche
propose un bouton « Copier le chemin NAS ». Un modèle d'URL configurable est
prévu dans ⚙️ Réglages (variables `{Titre}`, `{Genre}`, `{Annee}`, `{Reference}`).

## À venir

- Import des séries depuis le tableau
- Colonne « À la une » dans le sheet + synchronisation
- TMDB (sorties du moment automatiques)
- Application (le site est déjà une PWA installable sur téléphone)
