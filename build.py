# Gera o index.html autossuficiente a partir de src/. Uso: python3 build.py
from pathlib import Path
r = Path(__file__).parent
def ler(p): return (r / 'src' / p).read_text(encoding='utf-8')
h = ler('index.html')
h = h.replace('<link rel="stylesheet" href="css/styles.css">', '<style>\n' + ler('css/styles.css') + '</style>')
for js in ('vendor/supabase-2.121.0.js', 'js/core.js', 'js/cloud.js', 'js/sync.js', 'js/ui.js', 'js/reports.js', 'js/auth.js'):
    h = h.replace(f'<script src="{js}"></script>', '<script>\n' + (('/*\n' + ler('vendor/SUPABASE-LICENSE.txt') + '\n*/\n') if js.startswith('vendor/') else '') + ler(js) + '\n</script>')
(r / 'index.html').write_text(h, encoding='utf-8')
