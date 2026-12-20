"""Generate content-addressed derivatives from public, local media only."""
import hashlib, json, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit, unquote
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
out = root/'catalog/grid'
out.mkdir(exist_ok=True)
manifest = {}
catalog = Path(sys.argv[1]) if len(sys.argv)>1 else root/'catalog/published.json'
for work in json.loads(catalog.read_text())['works']:
    if work.get('status') != 'published' or work.get('trashed'): continue
    for item in work['media']:
        for source in [item.get('preview'), item.get('src')]:
            if not source: continue
            url = urlsplit(source)
            if url.hostname not in (None,'vanokregular.com','www.vanokregular.com') or url.query: continue
            key = unquote(url.path.removeprefix('/scroll-hybrid/'))
            path = (root/key).resolve()
            if key in manifest or not path.is_relative_to(root) or not path.is_file(): continue
            name = hashlib.sha256(path.read_bytes()+b'grid1').hexdigest()[:16]
            if path.suffix.lower() in ('.jpg','.jpeg','.png','.webp'):
                with Image.open(path) as im:
                    if getattr(im,'is_animated',False): continue
                    src = ImageOps.exif_transpose(im)
                    for width in [192,480]:
                        dest = out/f'{name}-{width}.webp'
                        if dest.exists(): continue
                        image = src.copy()
                        image.thumbnail((width,width*3),Image.Resampling.LANCZOS)
                        image.save(dest,quality=84,method=4)
                    manifest[key] = name
            elif path.suffix.lower() in ('.mp4','.mov','.webm'):
                dest = out/f'{name}.mp4'
                if not dest.exists():
                    tmp = dest.with_suffix('.tmp.mp4')
                    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',str(path),'-an','-vf',"scale=w='min(iw,480)':h='min(ih,600)':force_original_aspect_ratio=decrease:force_divisible_by=2",'-fpsmax','24','-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-preset','fast','-crf','25','-movflags','+faststart',str(tmp)],check=True)
                    tmp.replace(dest)
                if dest.stat().st_size < path.stat().st_size: manifest[key]=name
grid = root/'catalog/grid.mjs'
# Keep approved AVIFs across an incremental WebP/video rebuild.
previous = grid.read_text().partition('export const avifGrid = new Set(')[2].split(');')[0] if grid.exists() else ''
active = set(manifest.values())
avif = [h for h in json.loads(previous or '[]') if h in active and (out/f'{h}-480.avif').exists()]
grid.write_text('export const gridAssets = '+json.dumps(manifest,indent=2)+';\nexport const avifGrid = new Set('+json.dumps(avif)+');\n')
print(len(manifest))
