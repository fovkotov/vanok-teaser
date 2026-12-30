"""Incrementally rebuild named gallery files without discarding other catalog entries."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from PIL import Image, ImageOps


def entries(path):
    return json.JSONDecoder().raw_decode(path.read_text().split(' = ', 1)[1])[0]


def build(root, paths):
    catalog = root / 'catalog'
    sources = []
    for path in paths:
        path = Path(path).resolve(strict=True)
        if not path.is_relative_to(root / 'design') and not path.is_relative_to(catalog / 'assets'):
            raise ValueError(f'Use a path under scroll-hybrid/design or scroll-hybrid/catalog/assets: {path}')
        sources.append(path.relative_to(root).as_posix())
    if not sources:
        raise ValueError('Pass one or more gallery media paths')
    with tempfile.TemporaryDirectory(prefix='vanok-gallery-') as name:
        stage = Path(name)
        target = stage / 'catalog'
        target.mkdir()
        for source in sources:
            (stage / source).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / source, stage / source)
        data = {'works':[{'status':'published','media':[{'src':src} for src in sources]}]}
        (target / 'published.json').write_text(json.dumps(data))
        for script in ('build-grid.py', 'build-responsive.py'):
            shutil.copyfile(catalog / script, target / script)
            subprocess.run([sys.executable, str(target / script)], check=True)
        fresh = entries(target / 'grid.mjs')
        sizes = entries(target / 'responsive.mjs')
        current = catalog / 'grid.mjs'
        grid = entries(current)
        responsive = entries(catalog / 'responsive.mjs')
        for src in sources:
            if src not in fresh:
                grid.pop(src, None)
                print(f'Using original only: {src}')
        # Keep intrinsic dimensions even when no large copy beat the original.
        for src, key in fresh.items():
            if key not in sizes and (target / 'grid' / (key+'-480.webp')).exists():
                with Image.open(stage / src) as image:
                    sizes[key] = list(ImageOps.exif_transpose(image).size)
        grid.update(fresh)
        responsive.update(sizes)
        # Keep the existing AVIF allowlist unchanged. New copies use WebP.
        text = current.read_text()
        start = text.index(' = ') + 3
        end = json.JSONDecoder().raw_decode(text, start)[1]
        suffix = text[end:]
        for copy in (target / 'grid').iterdir():
            dest = catalog / 'grid' / copy.name
            dest.parent.mkdir(exist_ok=True)
            if not dest.exists() and (copy.suffix != '.mp4' or copy.stem in fresh.values()):
                shutil.copyfile(copy, dest)
        current.write_text('export const gridAssets = '+json.dumps(grid,indent=2)+suffix)
        (catalog / 'responsive.mjs').write_text('export const responsive = '+json.dumps(responsive,separators=(',',':'))+';\n')


if __name__ == '__main__':
    build(Path('scroll-hybrid').resolve(), sys.argv[1:])
