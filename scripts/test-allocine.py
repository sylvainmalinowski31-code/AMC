# -*- coding: utf-8 -*-
# Test d'extraction des resultats de recherche Allocine (titres, annees, ids).
import re, sys, urllib.parse
from urllib.request import urlopen, Request

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      'Accept-Language': 'fr-FR,fr;q=0.9'}

def chercher(q):
    url = 'https://www.allocine.fr/recherche/movie/?q=' + urllib.parse.quote(q)
    req = Request(url, headers=UA)
    html = urlopen(req, timeout=20).read().decode('utf-8', 'replace')
    # ancre : href="/film/fichefilm_gen_cfilm=XXXXX.html" title="Titre"
    ancres = re.findall(
        r'href="(?:https?://www\.allocine\.fr)?/film/fichefilm_gen_cfilm=(\d+)\.html"[^>]*title="([^"]*)"',
        html)
    # annees : blocs resultats <meta itemprop="datePublished" content="2005" ...>
    annees = re.findall(r'datePublished" content="(\d{4})', html)
    return ancres, annees, html

for q in sys.argv[1:]:
    ancres, annees, html = chercher(q)
    print(q, '->', ancres[:5], '| annees:', annees[:5], '| taille html:', len(html))
