#!/usr/bin/env python3
"""Assemble the single-file Travel Itinerary Builder app."""
import os
import datetime, re, sys

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/scratch/output/Travel_Itinerary_Builder.html'

def read(p):
    with open(os.path.join(SRC, p), encoding='utf-8') as f:
        return f.read()

shell = read('index.html')
css = read('styles.css')
js_files = ['core.js', 'core2.js', 'places.js', 'core3.js', 'trips.js', 'itinerary.js', 'planners.js', 'planners2.js',
            'photos.js', 'extras.js', 'io.js', 'ooxml.js', 'io2.js', 'ioview.js', 'photoBackup.js', 'settings2.js',
            'maps.js', 'extras3.js', 'collab.js', 'plan.js', 'tripPlanner.js', 'assistant.js', 'credit.js',
            'authview.js', 'sync.js', 'adminview.js', 'manualview.js', 'sidebarAccount.js', 'claimsAdmin.js', 'main.js']
# One version for everything: the app, the footer, the service worker and the APK.
_here = os.path.dirname(os.path.abspath(__file__))
VERSION_FILE = ''
for _cand in [os.path.join(_here, '..', 'VERSION'), os.path.join(_here, 'VERSION'),
              os.path.join(_here, '..', '..', 'VERSION')]:
    if os.path.exists(_cand):
        VERSION_FILE = _cand
        break
VERSION = '3.0.0'
if os.path.exists(VERSION_FILE):
    VERSION = open(VERSION_FILE).read().strip().split('\n')[0] or VERSION
BUILD_DATE = datetime.date.today().strftime('%d %b %Y')

js = '\n\n'.join('/* ---------- %s ---------- */\n%s' % (f, read(f)) for f in js_files)

# guard: no leftover placeholders, no stray template tokens
# stamp the single version everywhere
js = re.sub(r"APP\.version = '[^']*';", "APP.version = '%s';" % VERSION, js)
js = re.sub(r"APP\.built = '[^']*';", "APP.built = '%s';" % BUILD_DATE, js)
html = shell.replace('/*__STYLES__*/', css).replace('/*__APP__*/', js)
html = html.replace('Travel Itinerary Builder v3.0<', 'Travel Itinerary Builder v' + VERSION + '<')
html = re.sub(r'(<span id="stamp-text">[^<]*v)[0-9][0-9.]*', r'\g<1>' + VERSION, html)

if '/*__STYLES__*/' in html or '/*__APP__*/' in html:
    raise SystemExit('placeholder not replaced')

# keep the service worker's cache name in step with the version
SW_FILE = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'sw.js')
if os.path.exists(SW_FILE):
    sw_text = open(SW_FILE, encoding='utf-8').read()
    sw_text = re.sub(r"const CACHE_VERSION = '[^']*';", "const CACHE_VERSION = 'tib-v%s';" % VERSION, sw_text)
    tmp_sw = SW_FILE + '.tmp'
    with open(tmp_sw, 'w', encoding='utf-8') as f:
        f.write(sw_text)
    os.replace(tmp_sw, SW_FILE)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
tmp = OUT + '.tmp'
with open(tmp, 'w', encoding='utf-8') as f:
    f.write(html)
os.replace(tmp, OUT)
print('wrote', OUT, len(html), 'bytes')
