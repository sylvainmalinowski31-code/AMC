# -*- coding: utf-8 -*-
# Verifie les nouvelles lignes 10608-10702 du sheet AMC contre TMDB et genere
# un Apps Script de CORRECTION : remplace uniquement les cellules qui different
# (duree +/-2, acteurs sans nom commun, pays, dates, box office +/-10%, note +/-1).
# Chaque remplacement est journalise pour verification en direct.
# Sortie : scripts/apps-script-corriger-nouvelles.gs
# Usage : PYTHONIOENCODING=utf-8 python scripts/verifie-nouvelles-lignes.py

import csv, json, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request

KEY = "45db4e39e96f97f5e4ebd1c7a3fda6e8"
LIMITES = (10608, 10702)

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def appel(url):
    req = Request(url, headers={"User-Agent": "AMC-verif/1.0"})
    for essai in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=20))
        except Exception:
            time.sleep(1 + essai)
    return None

def chercher(q):
    return (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&query="
                  + urllib.parse.quote(q)) or {}).get("results", [])

def fnum(s):
    try:
        return float(str(s).replace(',', '.').strip())
    except (TypeError, ValueError):
        return None

PAYS_FR = {'US': 'États-Unis', 'GB': 'Royaume Uni', 'FR': 'France', 'JP': 'Japon',
           'DE': 'Allemagne', 'IT': 'Italie', 'ES': 'Espagne', 'CA': 'Canada',
           'CN': 'Chine', 'HK': 'Hong Kong', 'IN': 'Inde', 'KR': 'Corée du Sud',
           'AU': 'Australie', 'MX': 'Mexique', 'SE': 'Suède', 'DK': 'Danemark',
           'BE': 'Belgique', 'NL': 'Pays-Bas', 'CH': 'Suisse', 'AT': 'Autriche',
           'IE': 'Irlande', 'NO': 'Norvège', 'FI': 'Finlande', 'PL': 'Pologne',
           'RU': 'Russie', 'BR': 'Brésil', 'AR': 'Argentine', 'ZA': 'Afrique du Sud',
           'NZ': 'Nouvelle-Zélande', 'TH': 'Thaïlande', 'TW': 'Taïwan',
           'AE': 'Émirats arabes unis'}
LANG_PAYS = {'en': 'US', 'fr': 'FR', 'ja': 'JP', 'de': 'DE', 'it': 'IT', 'es': 'ES',
             'ko': 'KR', 'zh': 'CN', 'hi': 'IN', 'ru': 'RU', 'sv': 'SE', 'da': 'DK',
             'nl': 'NL', 'no': 'NO', 'pt': 'BR', 'pl': 'PL'}

notes_imdb = {}
for r in csv.DictReader(open('imdb_films_vus.csv', encoding='utf-8-sig')):
    try:
        note = round(float(r.get('IMDb Rating')) * 2)
    except (TypeError, ValueError):
        continue
    y = (r.get('Year') or '').strip()
    notes_imdb.setdefault((norm(r.get('Title')), y), note)
    notes_imdb.setdefault((norm(r.get('Original Title')), y), note)

def duree_min(s):
    m = re.match(r'^(\d+):(\d+)$', (s or '').strip())
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None

def date_fr(iso):
    return f"{iso[8:10]}/{iso[5:7]}/{iso[:4]}" if iso and len(iso) >= 10 else ''

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}

# identifiants TMDB manuels (mêmes que complete-nouvelles-lignes.py)
OVERRIDES = {(10616, 'Voyages de Gulliver 2010'): 38745,
             (10625, 'Monty Python à Hollywood'): 11949,
             (10630, 'Hommes sans loi'): 80196,
             (10671, "Jodorowsky's Dune"): 191720,
             (10686, 'Scooby-Doo 2 : Les monstres se déchaînent'): 11024}

corrections = []   # (ligne, titre, {col: nouvelle_valeur})
sans_match = []
vus = set()
for n in range(LIMITES[0] - 1, min(LIMITES[1], len(rows))):
    r = rows[n]
    titre = (r[ix['FILMS']] or '').strip() if len(r) > ix['FILMS'] else ''
    if not titre or titre in vus:
        continue
    vus.add(titre)
    annee = (r[ix['Année']] or '').strip()
    duree_tab = duree_min(r[ix['Durée']])
    note_tab = fnum(r[ix['Note_IMDB']])
    bo_tab = fnum(r[ix['Box office']])
    pays_tab = (r[ix['Pays']] or '').strip()
    acteurs_tab = (r[ix['Acteurs']] or '').strip()
    dateT_tab = (r[ix['Sortie ciné fr']] or '').strip()
    dateU_tab = (r[ix['Sortie dvd / blu ray / streaming']] or '').strip()

    resultats, ids = [], set()
    for q, kw in ([(titre, {'year': annee})] if annee.isdigit() else []) + [(titre, {})]:
        p = urllib.parse.urlencode({'query': q, **kw})
        lst = (appel(f"https://api.themoviedb.org/3/search/movie?api_key={KEY}&language=fr-FR&{p}") or {}).get('results', [])
        for x in lst:
            if x['id'] not in ids:
                ids.add(x['id']); resultats.append(x)
        time.sleep(0.15)
    nt = norm(titre); ta = set(nt.split())
    best, best_s, best_pop = None, 0.0, -1.0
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
            d0 = an - int(annee)
            if d0 > 1:
                s -= min(abs(d0), 12) * 3
            elif d0 < -4:
                s -= min(abs(d0), 12) * 2
        # a score egal : le plus populaire gagne (evite courts-metrages/documents obscurs)
        pop = float(x.get('popularity') or 0)
        if s > best_s or (s == best_s and s > 0 and pop > best_pop):
            best, best_s, best_pop = x, s, pop
    if not best or best_s < 55:
        if (n + 1, titre) in OVERRIDES:
            best, best_s = {'id': OVERRIDES[(n + 1, titre)]}, 100.0
        else:
            sans_match.append((n + 1, titre))
            continue

    d = appel(f"https://api.themoviedb.org/3/movie/{best['id']}?api_key={KEY}&language=fr-FR&append_to_response=credits,release_dates")
    if not d:
        sans_match.append((n + 1, titre))
        continue
    time.sleep(0.15)

    diffs = {}
    # duree
    rt = d.get('runtime')
    if rt and duree_tab and abs(rt - duree_tab) > 2:
        diffs['D'] = f"{rt // 60:02d}:{rt % 60:02d}"
    # note
    note_ref = notes_imdb.get((nt, annee)) or notes_imdb.get((norm(d.get('original_title')), annee))
    if note_ref and note_tab is not None and abs(note_ref - note_tab) > 1:
        diffs['J'] = note_ref
    elif note_ref and note_tab is None:
        pass  # deja complete par le script precedent
    # box office (+/-10% et >= 0.5 M$)
    rev = d.get('revenue') or 0
    bo_ref = round(rev / 1e6, 2) if rev else None
    if bo_ref and bo_ref >= 0.5 and (bo_tab is None or (abs(bo_ref - bo_tab) / bo_ref > 0.10)):
        diffs['E'] = bo_ref
    # dates T / U
    date_fr_c, date_video, date_orig = '', '', ''
    pays_orig = (d.get('production_countries') or [{}])[0].get('iso_3166_1', '')
    for rd in d.get('release_dates', {}).get('results', []):
        for x in rd.get('release_dates', []):
            t, dt = x.get('type'), (x.get('release_date') or '')[:10]
            if not dt:
                continue
            if rd['iso_3166_1'] == 'FR':
                if t == 3 and not date_fr_c:
                    date_fr_c = dt
                if t in (4, 5, 6) and not date_video:
                    date_video = dt
            elif rd['iso_3166_1'] == pays_orig and t == 3 and not date_orig:
                date_orig = dt
    T_ref = date_fr(date_fr_c) or date_fr(date_orig)
    if T_ref and dateT_tab and dateT_tab != T_ref:
        diffs['T'] = T_ref
    elif T_ref and not dateT_tab:
        diffs['T'] = T_ref
    U_ref = date_fr(date_video)
    if U_ref and dateU_tab and dateU_tab != U_ref:
        diffs['U'] = U_ref
    # pays
    pc = [dict(p) for p in (d.get('production_countries') or [])]
    pref = LANG_PAYS.get(d.get('original_language', ''))
    if pref and any(p.get('iso_3166_1') == pref for p in pc):
        pc.sort(key=lambda p: p.get('iso_3166_1') != pref)
    pays_ref = PAYS_FR.get(pc[0].get('iso_3166_1', ''), pc[0].get('name', '')) if pc else ''
    if pays_ref and pays_tab and pays_ref != pays_tab:
        diffs['S'] = pays_ref
    # acteurs : corrige seulement si aucun nom en commun
    genre_tab = (r[ix['Genre']] or '').strip()
    if genre_tab != 'Animation':
        cast = ', '.join(c['name'] for c in (d.get('credits', {}).get('cast') or [])[:5])
        if cast and acteurs_tab:
            ta_ = {norm(x) for x in re.split(r',', acteurs_tab) if x.strip()}
            tb_ = {norm(x) for x in re.split(r',', cast) if x.strip()}
            if ta_ and tb_ and not (ta_ & tb_):
                diffs['H'] = cast
        elif cast and not acteurs_tab:
            diffs['H'] = cast
    if diffs:
        corrections.append((n + 1, titre, diffs))

print(f"{len(corrections)} lignes avec corrections proposees, {len(sans_match)} sans match : {sans_match}")

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Corrige les nouvelles lignes (10608-10702) : remplace UNIQUEMENT les valeurs",
       "// qui different de TMDB/IMDb. Chaque remplacement est journalise.",
       "function corrigerLignesNouvelles() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
for ligne, titre, diffs in corrections:
    champs = ','.join(f"{k}:'{js(v)}'" for k, v in diffs.items())
    out.append(f"    [{ligne},'{js(titre)}',{{{champs}}}],")
out += [
    "  ];",
    "  var COL = {D: 4, E: 5, H: 8, J: 10, S: 19, T: 20, U: 21};",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var ligne = e[0], titre = e[1], d = e[2];",
    "    var t = sh.getRange(ligne, 2).getValue();",
    "    if (String(t).trim() !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    Object.keys(COL).forEach(function (k) {",
    "      var v = d[k];",
    "      if (v === '' || v == null) return;",
    "      var cell = sh.getRange(ligne, COL[k]);",
    "      try {",
    "        Logger.log('Ligne ' + ligne + ' (' + titre + ') ' + k + ' : ' + cell.getValue() + ' -> ' + v);",
    "        cell.setValue(k === 'E' ? Number(String(v).replace(',', '.')) : v);",
    "        if (k === 'U') cell.setFontColor(null); // U jamais en rouge",
    "        nb++;",
    "      } catch (err) {",
    "        Logger.log('Ligne ' + ligne + ' colonne ' + k + ' refusee : ' + v);",
    "      }",
    "    });",
    "  });",
    "  Logger.log(nb + ' corrections appliquees.');",
    "}",
]
with open('scripts/apps-script-corriger-nouvelles.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('Apps Script ecrit : scripts/apps-script-corriger-nouvelles.gs')
