#!/usr/bin/env python3
"""Assemble the single-file Travel Itinerary Builder app."""
import os, re, sys

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/scratch/output/Travel_Itinerary_Builder.html'

def read(p):
    with open(os.path.join(SRC, p), encoding='utf-8') as f:
        return f.read()

shell = read('index.html')
css = read('styles.css')
js_files = ['core.js', 'core2.js', 'places.js', 'core3.js', 'trips.js', 'itinerary.js', 'planners.js', 'planners2.js',
            'photos.js', 'extras.js', 'io.js', 'ooxml.js', 'io2.js', 'ioview.js', 'photoBackup.js', 'settings2.js',
            'maps.js', 'extras3.js', 'collab.js', 'plan.js', 'assistant.js', 'credit.js',
            'authview.js', 'sync.js', 'adminview.js', 'manualview.js', 'main.js']
js = '\n\n'.join('/* ---------- %s ---------- */\n%s' % (f, read(f)) for f in js_files)

# guard: no leftover placeholders, no stray template tokens
html = shell.replace('/*__STYLES__*/', css).replace('/*__APP__*/', js)

if '/*__STYLES__*/' in html or '/*__APP__*/' in html:
    raise SystemExit('placeholder not replaced')

os.makedirs(os.path.dirname(OUT), exist_ok=True)
tmp = OUT + '.tmp'
with open(tmp, 'w', encoding='utf-8') as f:
    f.write(html)
os.replace(tmp, OUT)
print('wrote', OUT, len(html), 'bytes')
