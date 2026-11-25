#!/usr/bin/env python3
"""Assemble src/ into one self-contained artifact page: faceoff-live.html"""
import os
D = os.path.dirname(os.path.abspath(__file__))
src = lambda f: open(os.path.join(D, 'src', f), encoding='utf-8').read()
body = src('body.html').replace('/*@@CSS@@*/', src('style.css'))
scripts = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>\n'
for f in ['sim.js', 'render.js', 'audio.js', 'app.js']:
    js = src(f)
    assert '</script' not in js, f
    scripts += f'<script>\n{js}\n</script>\n'
out = body + '\n' + scripts
open(os.path.join(D, 'faceoff-live.html'), 'w', encoding='utf-8').write(out)
print('wrote faceoff-live.html', len(out) // 1024, 'KB')
