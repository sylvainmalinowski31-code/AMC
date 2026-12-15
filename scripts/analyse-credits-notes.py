# -*- coding: utf-8 -*-
# Analyse realisateurs / acteurs / note IMDb / compositeur :
# remplit les vides ET corrige les faux, avec garde-fous :
#   - lignes a verifier (appariement douteux) exclues
#   - genre Animation : acteurs jamais touches (pas de doublage)
#   - comparisons en ensembles (ordre insensible)
#   - note IMDb = arrondi(note x 2), source title.ratings (dump officiel IMDb)
# Sortie : data/corrections-credits.csv + scripts/apps-script-corriger-credits.gs
import csv, gzip, json, re, unicodedata

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

def noms(s):
    return {x.strip() for x in re.split(r'[,,]', str(s or '')) if x.strip()}

def ens_norm(s):
    return {norm(x) for x in noms(s) if norm(x)}

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iG, iH, iI, iQ = ix['FILMS'], ix['Réalisateur'], ix['Acteurs'], ix['Note_IMDB'], ix['Compositeur']
iGenre = ix['Genre']

credits = json.load(open('data/credits-ckpt.json', encoding='utf-8'))
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
imdb_ids = liens.get('imdb', {})

# lignes a verifier : pas de corrections (appariement douteux)
a_verifier = {c['ligne'] for c in csv.DictReader(open('data/rematch-suspects-a-verifier.csv', encoding='utf-8'))}

# notes IMDb officielles
notes = {}
with gzip.open('data/title.ratings.tsv.gz', 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter='\t'):
        try:
            notes[r['tconst']] = round(float(r['averageRating']) * 2)
        except (TypeError, ValueError):
            pass
print('notes IMDb chargees :', len(notes))

corr_G, corr_H, corr_I, corr_Q = [], [], [], []
skipped = 0
for l, d in credits.items():
    if d.get('erreur') or l in a_verifier:
        skipped += 1 if l in a_verifier else 0
        continue
    i = int(l) - 1
    if i >= len(rows):
        continue
    r = rows[i]
    b = (r[iB] or '').strip()
    if not b:
        continue
    genre = (r[iGenre] or '').strip()

    # realisateur (G)
    real_tmdb = (d.get('real') or '').strip()
    cur = (r[iG] or '').strip()
    if real_tmdb and ens_norm(cur) != ens_norm(real_tmdb):
        corr_G.append((l, b, cur, real_tmdb))

    # acteurs (H) - jamais pour l'animation
    if genre != 'Animation':
        act_tmdb = (d.get('acteurs') or '').strip()
        cur = (r[iH] or '').strip()
        if act_tmdb and ens_norm(cur) != ens_norm(act_tmdb):
            # ne corrige que si aucun nom commun (evite le churn d'ordre/doublage)
            if not (ens_norm(cur) & ens_norm(act_tmdb)) or not cur:
                corr_H.append((l, b, cur, act_tmdb))

    # note IMDb (I)
    tt = imdb_ids.get(l)
    if tt and tt in notes:
        ref = notes[tt]
        cur = (r[iI] or '').strip()
        try:
            cur_n = int(float(cur.replace(',', '.')))
        except (TypeError, ValueError):
            cur_n = None
        if cur_n is None or cur_n != ref:
            corr_I.append((l, b, cur, ref))

    # compositeur (Q)
    comp_tmdb = (d.get('compositeur') or '').strip()
    cur = (r[iQ] or '').strip()
    if comp_tmdb and ens_norm(cur) != ens_norm(comp_tmdb):
        if not cur or not (ens_norm(cur) & ens_norm(comp_tmdb)):
            corr_Q.append((l, b, cur, comp_tmdb))

print(f'realisateurs : {len(corr_G)} ; acteurs : {len(corr_H)} ; notes : {len(corr_I)} ; compositeurs : {len(corr_Q)} ; lignes a-verifier exclues : {len(a_verifier)}')

with open('data/corrections-credits.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f)
    w.writerow(['champ', 'ligne', 'titre', 'ancien', 'nouveau'])
    for nom, lst in (('realisateur', corr_G), ('acteurs', corr_H), ('note', corr_I), ('compositeur', corr_Q)):
        for l, b, a, n in lst:
            w.writerow([nom, l, b, a, n])

def js(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

out = ["// Corrige realisateurs (G), acteurs (H), note IMDb (I) et compositeurs (Q) :",
       "// remplit les vides et remplace les valeurs fausses. Source : TMDB credits +",
       "// notes officielles IMDb (title.ratings). Appariements verifies uniquement.",
       "function corrigerCredits() {",
       "  var sh = SpreadsheetApp.getActiveSheet();",
       "  var DATA = ["]
CHAMP = [('G', corr_G), ('H', corr_H), ('I', corr_I), ('Q', corr_Q)]
for champ, lst in CHAMP:
    for l, b, a, n in lst:
        out.append(f"    ['{champ}',{l},'{js(b)}','{js(a)}','{js(n)}'],")
out += [
    "  ];",
    "  var COL = {G: 7, H: 8, I: 9, Q: 17};",
    "  var nb = 0;",
    "  DATA.forEach(function (e) {",
    "    var champ = e[0], ligne = e[1], titre = e[2], ancien = e[3], nouveau = e[4];",
    "    var t = String(sh.getRange(ligne, 2).getValue()).trim();",
    "    if (t !== titre) { Logger.log('Titre different ligne ' + ligne + ' : ' + t); return; }",
    "    var cell = sh.getRange(ligne, COL[champ]);",
    "    var cur = String(cell.getValue()).trim();",
    "    if (cur !== String(ancien).trim()) { Logger.log('Ligne ' + ligne + ' ' + champ + ' inattendu : ' + cur); return; }",
    "    try {",
    "      Logger.log('Ligne ' + ligne + ' (' + titre + ') ' + champ + ' : \"' + ancien + '\" -> \"' + nouveau + '\"');",
    "      cell.setValue(champ === 'I' ? Number(nouveau) : nouveau);",
    "      nb++;",
    "    } catch (err) {",
    "      Logger.log('Ligne ' + ligne + ' refusee : ' + nouveau);",
    "    }",
    "  });",
    "  Logger.log(nb + ' corrections credits/notes appliquees.');",
    "}",
]
with open('scripts/apps-script-corriger-credits.gs', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('ecrit : data/corrections-credits.csv + scripts/apps-script-corriger-credits.gs')
