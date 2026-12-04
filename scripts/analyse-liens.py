# Analyse de la colonne « Liens » : liens introuvables + suggestions de correction
# Sortie : liens_a_corriger.csv (ouvrable dans Excel / importable dans le Sheet)
import json, re
from difflib import SequenceMatcher

def normaliser(t):
    t = str(t or '').lower()
    t = t.normalize if False else t
    import unicodedata
    t = unicodedata.normalize('NFD', t)
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    t = re.sub(r"[^a-z0-9]+", ' ', t)
    return re.sub(r'\s+', ' ', t).strip()

films = json.load(open('public/data/films.json', encoding='utf-8'))
series = json.load(open('public/data/series.json', encoding='utf-8'))
tous = films + series

index = {}
for it in tous:
    cle = normaliser(it.get('FILMS'))
    if cle:
        index.setdefault(cle, []).append(it)

def trouver(nom):
    cle = normaliser(nom)
    if not cle:
        return []
    if cle in index:
        return index[cle]
    for k, v in index.items():
        if k.startswith(cle) or cle.startswith(k):
            return v
    return []

def suggerer(nom):
    cle = normaliser(nom)
    if not cle or len(cle) < 4:
        return []
    # candidates : clés partageant au moins un token de 3+ lettres
    tokens = [t for t in cle.split() if len(t) >= 3]
    if not tokens:
        return []
    candidats = set()
    for t in tokens:
        candidats.update(index_tokens.get(t, ()))
    scores = []
    for k in candidats:
        r = SequenceMatcher(None, cle, k).ratio()
        if r >= 0.72:
            scores.append((r, k))
    scores.sort(key=lambda x: -x[0])
    out = []
    for _, k in scores[:3]:
        out.append(index[k][0])
    return out

# index inversé : token -> clés
index_tokens = {}
for k in index:
    for t in set(k.split()):
        if len(t) >= 3:
            index_tokens.setdefault(t, []).append(k)

lignes = []
for it in tous:
    liens = it.get('Liens')
    if not liens:
        continue
    for nom in str(liens).split(','):
        nom = nom.strip()
        if not nom:
            continue
        matches = trouver(nom)
        cible = None
        if matches:
            tries = sorted(matches, key=lambda x: -(x.get('Ma note') or 0))
            cible = tries[0]
            if cible.get('reference') == it.get('reference') and len(tries) > 1:
                cible = tries[1]
        if cible and cible.get('reference') != it.get('reference'):
            continue  # lien résolu, pas la peine
        # introuvable ou pointe sur soi-même : on propose
        suggestions = suggerer(nom)
        lignes.append({
            'reference': it.get('reference', ''),
            'titre': it.get('FILMS', ''),
            'nom_dans_liens': nom,
            'probleme': 'introuvable' if not matches else 'pointe sur soi-même',
            'suggestion 1': suggestions[0].get('FILMS', '') if len(suggestions) > 0 else '',
            'reference 1': suggestions[0].get('reference', '') if len(suggestions) > 0 else '',
            'suggestion 2': suggestions[1].get('FILMS', '') if len(suggestions) > 1 else '',
            'reference 2': suggestions[1].get('reference', '') if len(suggestions) > 1 else '',
        })

with open('liens_a_corriger.csv', 'w', encoding='utf-8-sig', newline='') as f:
    import csv
    w = csv.DictWriter(f, fieldnames=list(lignes[0].keys()), delimiter=';')
    w.writeheader()
    w.writerows(lignes)

print('lignes à examiner:', len(lignes))
import collections
pb = collections.Counter(l['probleme'] for l in lignes)
print(pb)
