"""Bundle the same popup controls with in-memory storage and a sample notebook."""
from pathlib import Path
from base64 import b64encode

root = Path(__file__).resolve().parents[1]
src = root / 'extension'
def read(filename):
    return (src / filename).read_text(encoding='utf-8')

shell = (root / 'demo/shell.html').read_text(encoding='utf-8')
shell = shell.replace('<head>', '<head>\n<!--\n' + read('LICENSE') + '-->')
markup = read('popup.html').split('<body>')[1].split('</body>')[0]
icon = b64encode((src / 'icon48.png').read_bytes()).decode()
markup = markup.replace('icon48.png','data:image/png;base64,' + icon)
code = read('popup.js').replace("matchMedia('(prefers-color-scheme: dark)')","demoSystem")
bundle = '\n'.join([read('palette.js'),read('preferences.js'),read('catalog.js'),
                   (root/'demo/bridge.js').read_text(encoding='utf-8'),code])
for marker, data in [('<!-- POPUP_HTML -->',markup),('/* POPUP_CSS */',read('popup.css')),('/* DEMO */',bundle)]:
    assert '</script' not in data.lower()
    assert marker in shell
    shell = shell.replace(marker,data)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/Palette-Preview.html').write_bytes(shell.encode('utf-8'))
