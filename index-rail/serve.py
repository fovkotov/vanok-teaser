"""Run with python3 index-rail/serve.py from the repository root."""
import json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parent / 'scroll-hybrid'
files = {'/': HERE / 'index.html', '/style.css': HERE / 'style.css',
         '/smooth-scroll.mjs': MEDIA / 'catalog/smooth-scroll.mjs',
         '/vendor/lenis-1.3.32.mjs': MEDIA / 'catalog/vendor/lenis-1.3.32.mjs',
         '/rail.js': HERE / 'rail.js',
         '/dot.svg': MEDIA / 'catalog/assets/filter-dot.svg'}
items = []
catalog = json.loads((MEDIA / 'catalog/published.json').read_text())
grid, _ = json.JSONDecoder().raw_decode((MEDIA/'catalog/grid.mjs').read_text().split('=',1)[1].strip().rstrip(';'))
sizes, _ = json.JSONDecoder().raw_decode((MEDIA/'catalog/responsive.mjs').read_text().split('=',1)[1].strip())
for work in catalog['works']:
    if work['status'] != 'published':
        continue
    for media in work['media']:
        item = {key: work.get(key) for key in ('id', 'title', 'types','caseId','seriesId','seriesPosition')}
        item['kind'] = media['kind']
        item.update(media)
        for field in ('src', 'preview','small','display','webSrc'):
            path = unquote(urlsplit(media.get(field) or '').path)
            if path.startswith('/scroll-hybrid/'):
                file = (MEDIA / path[len('/scroll-hybrid/'):]).resolve()
                if file.is_relative_to(MEDIA) and file.is_file():
                    files[path] = file
                    item[field] = path
        preview = item.get('preview') or item['src']
        asset = grid.get(preview.partition('/scroll-hybrid/')[2])
        if asset in sizes:
            item['width'], item['height'] = sizes[asset][:2]
        thumb = MEDIA / f'catalog/grid/{asset}-192.webp'
        if asset and thumb.is_file():
            item['small'] = f'/thumb/{asset}.webp'
            files[item['small']] = thumb
        if 'src' in item:
            items.append(item)

# Serve only the selected cuts from the local folder, without copying private files.
font_dir = Path.home() / 'Downloads/New Folder With Items 2'
for name in ['Joon Kaik', 'Plekk Kaik', 'Vahe Kaik', 'Keerd Kaik', 'Kratt Kaik', 'Berlin', 'Venice']:
    slug = name.replace(' ', '')
    font = next(font_dir.glob(f'*/*/{slug}-Regular.otf'), None)
    if font and font.is_file():
        url = f'/fonts/{slug}.otf'
        files[url] = font
        items.append(dict(id='font-'+slug, title=name, kind='font', types=['Typefaces'], src=url))

class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return str(files.get(unquote(urlsplit(path).path), HERE / 'missing'))

    def do_GET(self):
        if self.path != '/works.json':
            return super().do_GET()
        body = json.dumps({'works': items, 'cases': catalog['cases']}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8799), Handler).serve_forever()
