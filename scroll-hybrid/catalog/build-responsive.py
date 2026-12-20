"""Generate optional retina grid images and lossless display sizes.
Run after build-grid.py. Do not copy lossy grid images into the viewer.
"""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
folder = root / 'catalog/grid'
assets = json.loads((root / 'catalog/grid.mjs').read_text().split(' = ',1)[1].split(';',1)[0])

def generate(pair):
    key, name = pair
    path = (root / key).resolve()
    if not path.is_relative_to(root) or not (folder/f'{name}-480.webp').exists():
        return
    size = path.stat().st_size
    with Image.open(path) as raw:
        if getattr(raw,'is_animated',False) or raw.info.get('icc_profile'):
            return
        im = ImageOps.exif_transpose(raw)
        widths = []
        for width in [960, 1280, 1600, 2048]:
            if im.width <= width or (width > 960 and (size < 500000 or im.width < width * 1.16)):
                continue
            dst = folder/f'{name}-r1-{width}.webp'
            if not dst.exists():
                scaled = im.resize((width, round(im.height*width/im.width)),Image.Resampling.LANCZOS)
                tmp = dst.with_suffix('.tmp.webp')
                scaled.save(tmp, lossless=width!=960, quality=94 if width==960 else 65, method=3)
                if tmp.stat().st_size >= size * .85:
                    tmp.unlink()
                    continue
                tmp.replace(dst)
            widths.append(width)
        if widths:
            return name, [im.width,im.height,*widths]

unique = {name:key for key,name in assets.items()}
with ThreadPoolExecutor(3) as pool:
    variants = dict(filter(None,pool.map(generate,[(key,name) for name,key in unique.items()])))
(root/'catalog/responsive.mjs').write_text('export const responsive = '+json.dumps(variants, separators=(',',':'))+';\n')
print(len(variants), 'responsive assets')
