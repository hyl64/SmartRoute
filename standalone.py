"""将已构建的网页合并成一个可离线打开的 HTML。仅依赖 Python 3 标准库。"""
import re
from pathlib import Path
from base64 import b64encode

root = Path(__file__).resolve().parent
web = root / 'web'


def uri(name, mime):
    data = b64encode((web / name).read_bytes()).decode('ascii')
    return 'data:' + mime + ';base64,' + data


def styles(match):
    css = (web / match[1]).read_text('utf8')
    return '<style>\n' + css.replace('inter.woff2', uri('inter.woff2', 'font/woff2')) + '\n</style>'


def scripts(match):
    source = (web / match[1]).read_text('utf8')
    source = source.replace('mark.svg', uri('mark.svg', 'image/svg+xml'))
    return '<script>\n' + source.replace('</script', '<\\/script') + '\n</script>\n'


html = (web / 'index.html').read_text('utf8').replace('mark.svg', uri('mark.svg', 'image/svg+xml'))
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', styles, html)
html = re.sub(r'<script src="([^"]+)"></script>', scripts, html)
licenses = '\n'.join(p.read_text('utf8') for p in sorted(web.glob('*-LICENSE.txt')))
html = html.replace('</body>', '<!--\n' + licenses.replace('--', '- -') + '\n-->\n</body>')
output = root.parent / '智途-奉贤校区.html'
output.write_text(html, 'utf8')
print('已生成', output)
