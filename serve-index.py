"""Run the local portfolio with the published admin catalog on port 8795."""
import json
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent / 'scroll-hybrid'
API = 'https://vanok-index.fovkotov.workers.dev/api/catalog'
lock = Lock()
latest = None
etag = None


def catalog():
    global latest, etag
    with lock:
        headers = {'If-None-Match': etag} if etag else {}
        try:
            request = Request(f'{API}?local={time.time_ns()}', headers={**headers, 'User-Agent': 'VanokLocalPreview/1.0'})
            with urlopen(request, timeout=4) as response:
                body = response.read()
                data = json.loads(body)
                if not all(isinstance(data.get(key), list) for key in ('works', 'cases')):
                    raise ValueError('Invalid catalog')
                latest, etag = body, response.headers.get('ETag')
                return latest, 'live'
        except HTTPError as error:
            if error.code == 304 and latest is not None:
                return latest, 'revalidated'
            print(error, file=sys.stderr)
        except (OSError, ValueError, AttributeError) as error:
            print(error, file=sys.stderr)
        return latest or (ROOT / 'catalog/published.json').read_bytes(), 'offline'


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        path = urlsplit(self.path).path
        if path.endswith(('/', '.html', '.css', '.js', '.mjs')):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if urlsplit(self.path).path != '/catalog/published.json':
            return super().do_GET()
        body, source = catalog()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Catalog-Source', source)
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8795
    ThreadingHTTPServer(('127.0.0.1', port), Preview).serve_forever()
