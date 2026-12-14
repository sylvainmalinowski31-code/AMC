# -*- coding: utf-8 -*-
# Complete les nouvelles lignes 10608-10702 du sheet AMC (films vus sur IMDb).
# Pour chaque ligne : match TMDB prudent (titre + année France +/-2), puis
# genere un Apps Script qui ne remplit QUE les cellules vides.
# Sortie : scripts/apps-script-completer-nouvelles.gs
# Usage : PYTHONIOENCODING=utf-8 python scripts/complete-nouvelles-lignes.py

import csv, json, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-completion/1.0"})
    for essai in range(3):
        try:
            return json.load(urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

def chercher(q):
    return (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&query="
                  + urllib.parse.quote(q)) or {}).get("results", [])

# notes IMDb de l'export de Sylvain
notes = {}
for r in csv.DictReader(open('imdb_films_vus.csv', encoding='utf-8-sig')):
    t = norm(r.get('Title')); tv = norm(r.get('Original Title')); y = (r.get('Year') or '').strip()
    try:
        note = round(float(r.get('IMDb Rating')) * 2)
    except (TypeError, ValueError):
        note = None
    if note:
        notes.setdefault((t, y), note)
        notes.setdefault((tv, y), note)

GENRES = [  # (mot-cle TMDB -> genre du sheet), priorite decroissante
    ('Animation', 'Animation'), ('Documentary', 'Documentaire'), ('War', 'Guerre'),
    ('Western', 'Western'), ('Music', 'Musical'),
    ('Action', 'Action, Aventure'), ('Adventure', 'Action, Aventure'),
    ('Horror', 'Horreur, Thriller'), ('Thriller', 'Horreur, Thriller'), ('Mystery', 'Horreur, Thriller'),
    ('Comedy', 'Comédie'),
    ('Fantasy', 'Fantastique, Fiction'), ('Science Fiction', 'Fantastique, Fiction'),
    ('Drama', 'Drame'), ('Romance', 'Drame'), ('Crime', 'Drame'), ('History', 'Drame'),
]

def genre_sheet(genres_tmdb):
    noms = set(genres_tmdb)  # noms TMDB, en FR (language=fr-FR) ou EN selon la langue renvoyée
    if noms & {'Animation'}:
        return 'Animation'
    if noms & {'Documentaire', 'Documentary'}:
        return 'Documentaire'
    if noms & {'Guerre', 'War'}:
        return 'Guerre'
    if noms & {'Western'}:
        return 'Western'
    if noms & {'Musique', 'Music'}:
        return 'Musical'
    comedie = bool(noms & {'Comédie', 'Comedy'})
    drame = bool(noms & {'Drame', 'Drama', 'Histoire', 'History'})
    if comedie and drame:
        return 'Comédie dramatique'
    if noms & {'Horreur', 'Horror', 'Thriller', 'Mystère', 'Mystery', 'Crime', 'Policier'}:
        return 'Horreur, Thriller'
    if comedie:
        return 'Comédie'
    if noms & {'Fantastique', 'Fantasy', 'Science-Fiction', 'Science Fiction', 'Fiction'}:
        return 'Fantastique, Fiction'
    if noms & {'Action', 'Aventure', 'Adventure'}:
        return 'Action, Aventure'
    return 'Drame'

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
COLS = ['FILMS', 'Année', 'Durée', 'Box office', 'Genre', 'Acteurs', 'Note_IMDB',
        'Compositeur', 'Budget', 'Pays', 'Sortie ciné fr', 'Sortie dvd / blu ray / streaming',
        'Titre original']

# appariements manuels (ligne, titre) -> id TMDB (trouves par titre original)
OVERRIDES = {(10616, 'Voyages de Gulliver 2010'): 38745,
             (10625, 'Monty Python à Hollywood'): 11949,
             (10630, 'Hommes sans loi'): 80196,
             (10671, "Jodorowsky's Dune"): 191720,
             (10686, 'Scooby-Doo 2 : Les monstres se déchaînent'): 11024}

lignes = []
manuels = []
for n in range(10607, len(rows)):
    r = rows[n]
    if len(r) <= ix['FILMS']:
        continue
    titre = (r[ix['FILMS']] or '').strip()
    if not titre or n + 1 < 10608:
        continue
    annee = (r[ix['Année']] or '').strip()
    dejà = {c: (r[ix[c]] or '').strip() if len(r) > ix[c] else '' for c in COLS}

    resultats, vus = [], set()
    for x in chercher(titre):
        if x['id'] not in vus:
            vus.add(x['id']); resultats.append(x)
    time.sleep(0.15)

    nt = norm(titre); ta = set(nt.split())
    best, best_s = None, 0.0
    for x in resultats:
        nr = norm(x.get('title') or ''); nrvo = norm(x.get('original_title') or '')
        tb = set(nr.split()) | set(nrvo.split())
        s = 0.0
        if nr == nt or nrvo == nt:
            s = 100.0
        elif ta and tb and (ta <= tb or tb <= ta) and (ta & tb):
            s = 85.0
        elif ta and tb:
            j = len(ta & tb) / len(ta | tb)
            if j >= 0.5:
                s = 55 + j * 20
        an = int((x.get('release_date') or '0')[:4] or 0)
        if an and annee.isdigit():
            d = an - int(annee)
            if d > 1:
                s -= min(abs(d), 12) * 3
            elif d < -4:
                s -= min(abs(d), 12)
        if s > best_s:
            best, best_s = x, s
    if not best or best_s < 55:
        if (n + 1, titre) in OVERRIDES:
            best, best_s = {'id': OVERRIDES[(n + 1, titre)]}, 100.0
        else:
            manuels.append((n + 1, titre, annee))
            continue

    mid = best['id']
    d = appel(f"https://api.themoviedb.org/3/movie/{mid}?api_key={KEY}&language=fr-FR&append_to_response=credits,release_dates")
    if not d:
        manuels.append((n + 1, titre, annee))
        continue
    time.sleep(0.15)

    # dates
    date_fr, date_origine, date_video = '', '', ''
    pays_orig = (d.get('production_countries') or [{}])[0].get('iso_3166_1', '')
    for rd in d.get('release_dates', {}).get('results', []):
        for x in rd.get('release_dates', []):
            t, dt = x.get('type'), (x.get('release_date') or '')[:10]
            if not dt:
                continue
            if rd['iso_3166_1'] == 'FR':
                if t == 3 and not date_fr:
                    date_fr = dt
                if t in (4, 5, 6) and not date_video:
                    date_video = dt
            elif rd['iso_3166_1'] == pays_orig and t == 3 and not date_origine:
                date_origine = dt
    def fr_date(iso):
        if not iso:
            return ''
        y, m, j = iso.split('-')
        return f"{j}/{m}/{y}"

    # acteurs (pas pour l'animation)
    genre = genre_sheet([g['name'] for g in d.get('genres', [])])
    acteurs = ''
    if genre != 'Animation':
        acteurs = ', '.join(c['name'] for c in (d.get('credits', {}).get('cast') or [])[:5])
    # compositeur
    comp = ', '.join(c['name'] for c in (d.get('credits', {}).get('crew') or [])
                     if c.get('job') == 'Original Music Composer')
    # pays en francais
    PAYS_FR = {'US': 'États-Unis', 'GB': 'Royaume Uni', 'FR': 'France', 'JP': 'Japon',
               'DE': 'Allemagne', 'IT': 'Italie', 'ES': 'Espagne', 'CA': 'Canada',
               'CN': 'Chine', 'HK': 'Hong Kong', 'IN': 'Inde', 'KR': 'Corée du Sud',
               'AU': 'Australie', 'MX': 'Mexique', 'SE': 'Suède', 'DK': 'Danemark',
               'BE': 'Belgique', 'NL': 'Pays-Bas', 'CH': 'Suisse', 'AT': 'Autriche',
               'IE': 'Irlande', 'NO': 'Norvège', 'FI': 'Finlande', 'PL': 'Pologne',
               'RU': 'Russie', 'BR': 'Brésil', 'AR': 'Argentine', 'ZA': 'Afrique du Sud',
               'NZ': 'Nouvelle-Zélande', 'TH': 'Thaïlande', 'TW': 'Taïwan', 'IE': 'Irlande',
               'AE': 'Émirats arabes unis'}
    # pays principal en francais (la colonne S a une validation : une seule valeur).
    # Priorite au pays de la langue originale (un film en anglais -> Etats-Unis devant GB/AE...)
    LANG_PAYS = {'en': 'US', 'fr': 'FR', 'ja': 'JP', 'de': 'DE', 'it': 'IT', 'es': 'ES',
                 'ko': 'KR', 'zh': 'CN', 'hi': 'IN', 'ru': 'RU', 'sv': 'SE', 'da': 'DK',
                 'nl': 'NL', 'no': 'NO', 'pt': 'BR', 'pl': 'PL'}
    pc = [dict(p) for p in (d.get('production_countries') or [])]
    pref = LANG_PAYS.get(d.get('original_language', ''))
    if pref and any(p.get('iso_3166_1') == pref for p in pc):
        pc.sort(key=lambda p: p.get('iso_3166_1') != pref)
    pays = PAYS_FR.get(pc[0].get('iso_3166_1', ''), pc[0].get('name', '')) if pc else ''
    duree = ''
    rt = d.get('runtime')
    if rt:
        duree = f"{rt // 60:02d}:{rt % 60:02d}"
    note = notes.get((nt, annee)) or notes.get((norm(d.get('original_title')), annee)) or ''
    data = {
        'D': dejà['Durée'] or duree,
        'F': dejà['Genre'] or genre,
        'H': dejà['Acteurs'] or acteurs,
        'J': dejà['Note_IMDB'] or (note if note else ''),
        'E': dejà['Box office'] or ((round(d['revenue'] / 1e6, 2) if d.get('revenue') else '')),
        'Q': dejà['Compositeur'] or comp,
        'R': dejà['Budget'] or ((round(d['budget'] / 1e6, 2) if d.get('budget') else '')),
        'S': dejà['Pays'] or pays,
        'T': dejà['Sortie ciné fr'] or (fr_date(date_fr) or fr_date(date_origine)),
        'T_ROUGE': not date_fr and bool(date_origine),
        'U': dejà['Sortie dvd / blu ray / streaming'] or fr_date(date_video),
        'AM': dejà['Titre original'] or (d.get('original_title') or ''),
        'TMDB': mid, 'TITRE_TMDB': d.get('title'),
    }
    lignes.append((n + 1, titre, data))

print(f"{len(lignes)} lignes preparees, {len(manuels)} manuelles : {manuels}")

# ---- generation de l'Apps Script ----
def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Complete les nouvelles lignes (films vus IMDb) : ne remplit QUE les cellules vides.",
       "// Colonne T : date du pays d'origine en rouge si pas de sortie France ; U jamais en rouge.",
       "function completerLignesNouvelles() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for ligne, titre, dt in lignes:
    out.append(f"    [{ligne},'{js(titre)}',{{D:'{js(dt['D'])}',F:'{js(dt['F'])}',H:'{js(dt['H'])}',J:'{js(dt['J'])}',E:'{js(dt['E'])}',Q:'{js(dt['Q'])}',R:'{js(dt['R'])}',S:'{js(dt['S'])}',T:'{js(dt['T'])}',U:'{js(dt['U'])}',AM:'{js(dt['AM'])}',rouge:{'true' if dt['T_ROUGE'] else 'false'}}}],")
out += [
    "  ];",
    "  var COL = {D: 4, E: 5, F: 6, H: 8, J: 10, Q: 17, R: 18, S: 19, T: 20, U: 21, AM: 39};",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], d = e[2];",
    "    var t = sh.getRange(ligne, 2).getValue();",
    "    if (String(t).trim() !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    Object.keys(COL).forEach(function (k) {",
    "      var c = COL[k], v = d[k];",
    "      if (v === '' || v == null) return;",
    "      var cell = sh.getRange(ligne, c);",
    "      if (String(cell.getValue()).trim() !== '') return; // deja rempli : on ne touche pas",
    "      try {",
    "        cell.setValue(k === 'J' || k === 'E' || k === 'R' ? Number(String(v).replace(',', '.')) || v : v);",
    "        nb++;",
    "      } catch (err) {",
    "        Logger.log('Ligne ' + ligne + ' colonne ' + k + ' refusee : ' + v);",
    "      }",
    "    });",
    "    if (d.rouge) {",
    "      sh.getRange(ligne, 20).setFontColor('#ff0000');",
    "    }",
    "    sh.getRange(ligne, 21).setFontColor(null); // U jamais en rouge",
    "  });",
    "  Logger.log(nb + ' cellules remplies.');",
    "}",
]
with open('scripts/apps-script-completer-nouvelles.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('Apps Script ecrit : scripts/apps-script-completer-nouvelles.gs')
