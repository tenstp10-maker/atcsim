"""Builds index.html from src/. Run: python3 build.py"""
import base64, pathlib
S = pathlib.Path(__file__).parent / 'src'
font = ''.join('@font-face{font-family:"Barlow Semi Condensed";font-weight:%d;src:url(data:font/woff2;base64,%s) format("woff2")}\n' % (
    w, base64.b64encode((S / f'fonts/barlow-semi-condensed-latin-{w}-normal.woff2').read_bytes()).decode()) for w in (500, 700))
h = (S / 'ui.html').read_text()
for tag, f in {'/*GEO*/': 'geo.json', '/*DATA*/': 'data.json', '/*SIM*/': 'sim.js', '/*PLANE*/': 'plane.js', '/*SOUND*/': 'sound.js', '/*V3D*/': 'view3d.js', '/*THREE*/': 'three.min.js'}.items():
    assert tag in h, tag
    h = h.replace(tag, (S / f).read_text())
h = h.replace('</body></html>', '<style>\n' + font + '</style></body></html>')
(S.parent / 'index.html').write_text(h)
print('index.html', len(h))
