"""Run with Pillow after updating published.json or the gallery exports."""
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit, unquote
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'catalog/thumbs'
out.mkdir(exist_ok=True)
thumbs = {}
total = saved = 0
for work in json.loads((root / 'catalog/published.json').read_text())['works']:
    if not work['media']:
        continue
    file = work['media'][work.get('previewIndex', 0)]
    url = urlsplit(file.get('preview') or file['src'])
    if url.hostname not in (None, 'vanokregular.com', 'www.vanokregular.com') or url.query:
        continue
    key = unquote(url.path.removeprefix('/scroll-hybrid/'))
    path = (root / key).resolve()
    if not path.is_relative_to(root) or not path.is_file() or path.suffix.lower() not in ('.jpg','.jpeg','.png','.webp') or key in thumbs:
        continue
    with Image.open(path) as image:
        if getattr(image, 'is_animated', False) or image.width <= 640:
            continue
        image.thumbnail((640, 1600), Image.Resampling.LANCZOS)
        name = hashlib.sha256(path.read_bytes()).hexdigest()[:20] + '.webp'
        image.save(out / name, quality=82)
        thumbs[key] = name
        total += path.stat().st_size
        saved += (out / name).stat().st_size
(root / 'catalog/thumbs.mjs').write_text('export const thumbs = '+json.dumps(thumbs, indent=2)+';\n')
print(len(thumbs), total, saved)
for path in (root / 'design/case-covers/scroll').glob('*.webp'):
    with Image.open(path) as image:
        if image.width != 2880:
            continue
        image.thumbnail((1600,1200), Image.Resampling.LANCZOS)
        image.save(path.with_suffix('.1600.webp'), quality=82)
