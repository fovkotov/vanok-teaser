"""Measure AVIF against existing grid WebP at similar RGB error on the board background."""
from PIL import Image,ImageOps,ImageChops,ImageStat
from pathlib import Path
import json,sys,shutil
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
assets=json.loads((root/'catalog/grid.mjs').read_text().split(' = ',1)[1].split(';',1)[0])
def composite(img):
    rgba=img.convert('RGBA')
    base=Image.new('RGB',img.size,(233,233,233))
    base.paste(rgba,mask=rgba.getchannel('A'))
    return base
def error(img):
    return sum(ImageStat.Stat(ImageChops.difference(original,composite(img))).rms)
chosen=[]
for key,name in assets.items():
    web=root/f'catalog/grid/{name}-480.webp'
    if not web.exists():continue
    src=ImageOps.exif_transpose(Image.open(root/key))
    src.thumbnail((480,1440),Image.Resampling.LANCZOS)
    original=composite(src)
    target=error(Image.open(web))
    dest=out/(name+'.avif')
    for quality in [60,70,80,90]:
        src.save(dest,quality=quality,speed=6,subsampling='4:4:4',max_threads=2)
        diff=error(Image.open(dest))
        if diff<=target*1.03 or dest.stat().st_size>=web.stat().st_size*.85:break
    print(name,web.stat().st_size,dest.stat().st_size,quality,round(target,3),round(diff,3),int(diff<=target*1.03 and dest.stat().st_size<web.stat().st_size*.85),flush=True)
    if diff<=target*1.03 and dest.stat().st_size<web.stat().st_size*.85:
        shutil.copyfile(dest, web.with_suffix('.avif'))
        chosen.append(name)
manifest=root/'catalog/grid.mjs'
manifest.write_text(manifest.read_text().split('export const avifGrid')[0]+'export const avifGrid = new Set('+json.dumps(chosen)+');\n')
