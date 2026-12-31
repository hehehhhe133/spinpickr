#!/usr/bin/env python3
"""Submit SpinPickr URLs to IndexNow (Bing, Yandex, etc. — NOT Google).

Usage:
  1. Put a random hex key K in a file K.txt containing K at your site root and deploy it.
  2. Run locally: python3 seo-tools/indexnow_submit.py K https://spinpickr.com

Requires Python 3.8+ standard library only. Never commit secrets.
"""
import json, pathlib, sys, urllib.request

def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    key = sys.argv[1].strip()
    host = sys.argv[2].strip().rstrip('/')
    sitemap = pathlib.Path(__file__).resolve().parent.parent / 'sitemap.xml'
    import xml.etree.ElementTree as ET
    root = ET.parse(sitemap).getroot()
    ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
    urls = [el.text for el in root.findall('s:url/s:loc', ns) if el.text]
    payload = json.dumps({
        'host': host.split('://')[-1],
        'key': key,
        'keyLocation': f'{host}/{key}.txt',
        'urlList': urls[:10000],
    }).encode('utf-8')
    req = urllib.request.Request('https://api.indexnow.org/indexnow', data=payload, headers={'Content-Type': 'application/json; charset=utf-8'})
    with urllib.request.urlopen(req, timeout=30) as resp:
        print('IndexNow HTTP status:', resp.status, '— submitted', len(urls), 'URLs to Bing/Yandex (Google does not use IndexNow).')

if __name__ == '__main__':
    main()
