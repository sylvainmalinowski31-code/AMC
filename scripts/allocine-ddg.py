# -*- coding: utf-8 -*-
# Complete les liens Allocine manquants via DuckDuckGo (site:allocine.fr) :
# pour chaque ligne sans allocine, recherche, puis VERIFICATION de la fiche
# (titre + annee) avant acceptation. Checkpoint + merge dans liens-refs.json.
import csv, json, os, re, time, unicodedata, urllib.parse
from urllib.request import urlopen, Request, build_opener, HTTPCookieProcessor
import http.cookiejar

CKPT = 'data/allocine-ddg-ckpt.json'

def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", str(s or ""))
                  .encode("ascii", "ignore").decode().lower()).strip()

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'fr-FR,fr;q=0.9'}

def appel(url, timeout=20):
    req = Request(url, headers=UA)
    for essai in range(4):
        try:
            return urlopen(req, timeout=timeout).read().decode('utf-8', 'replace')
        except Exception as e:
            time.sleep(3 + 3 * essai)
    return None

rows = list(csv.reader(open('amc-films-tmp.csv', encoding='utf-8')))
h = rows[0]; ix = {c: n for n, c in enumerate(h)}
iB, iAM, iAn = ix['FILMS'], ix['Titre original'], ix['Année']
liens = json.load(open('data/liens-refs.json', encoding='utf-8'))
allocine = liens.setdefault('allocine', {})

cibles = []
for i in range(1, len(rows)):
    l = str(i + 1)
    if l in allocine:
        continue
    b = (rows[i][iB] or '').strip()
    if not b:
        continue
    cibles.append((l, b, (rows[i][iAM] or '').strip(), (rows[i][iAn] or '').strip()))
print('a chercher :', len(cibles))

ckpt = json.load(open(CKPT, encoding='utf-8')) if os.path.exists(CKPT) else {}
n_ok = n_echec = 0

def cherche_ddg(q):
    qu = urllib.parse.quote('site:allocine.fr fichefilm ' + q)
    html = appel(f'https://html.duckduckgo.com/html/?q={qu}')
    time.sleep(1.5)
    if not html:
        return []
    return list(dict.fromkeys(re.findall(r'allocine\.fr/film/fichefilm_gen_cfilm=(\d+)\.html', html)))[:3]

def verifie_fiche(cid, b, am, annee):
    html = appel(f'https://www.allocine.fr/film/fichefilm_gen_cfilm={cid}.html')
    time.sleep(1.0)
    if not html:
        return False
    m = re.search(r'<title>(.*?)</title>', html, re.S)
    if not m:
        return False
    titre_page = m.group(1).strip()
    my = re.search(r'-\s*Film\s*(\d{4})', titre_page)
    nb, nam = norm(b), norm(am or '')
    np = norm(titre_page)
    bon_titre = bool(np) and (nb and (nb in np or np in nb) or (nam and (nam in np or np in nam)))
    bon_annee = (not my or not annee.isdigit() or abs(int(my.group(1)) - int(annee)) <= 1)
    return bon_titre and bon_annee

for k, (l, b, am, annee) in enumerate(cibles):
    if l in ckpt:
        continue
    cid = None
    for q in (b, am):
        if not q:
            continue
        cands = cherche_ddg(q)
        for c in cands:
            if verifie_fiche(c, b, am, annee):
                cid = c
                break
        if cid:
            break
    ckpt[l] = cid
    if cid:
        n_ok += 1
    else:
        n_echec += 1
    if (k + 1) % 25 == 0:
        json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'))
        print(f'  {k+1}/{len(cibles)} ({n_ok} trouves, {n_echec} echecs)...')

json.dump(ckpt, open(CKPT, 'w', encoding='utf-8'))
nouv = {l: v for l, v in ckpt.items() if v}
allocine.update(nouv)
json.dump(liens, open('data/liens-refs.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'termine : {len(nouv)} liens Allocine ajoutes ({n_echec} non trouves) -> {len(allocine)} au total')
