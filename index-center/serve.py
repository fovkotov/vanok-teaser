"""Run with python3 index-center/serve.py from the repository root."""
import json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parent / 'scroll-hybrid'
files = {'/': HERE / 'index.html', '/style.css': HERE / 'style.css',
         '/center.js': HERE / 'center.js',
         '/dot.svg': MEDIA / 'catalog/assets/filter-dot.svg'}
items = []
catalog = json.loads((MEDIA / 'catalog/published.json').read_text())
for work in catalog['works']:
    if work['status'] != 'published':
        continue
    for media in work['media']:
        item = {key: work.get(key) for key in ('id', 'title', 'types','caseId','seriesId','seriesPosition')}
        item['kind'] = media['kind']
        for field in ('src', 'preview'):
            path = unquote(urlsplit(media.get(field) or '').path)
            if path.startswith('/scroll-hybrid/'):
                file = (MEDIA / path[len('/scroll-hybrid/'):]).resolve()
                if file.is_relative_to(MEDIA) and file.is_file():
                    files[path] = file
                    item[field] = path
        if 'src' in item:
            items.append(item)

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
    ThreadingHTTPServer(('127.0.0.1', 8798), Handler).serve_forever()
