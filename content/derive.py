"""Generate one upload's disposable previews. stdout is a JSON manifest for edit.mjs."""
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
import warnings

try:
    from PIL import Image, ImageOps, ImageCms, features
except ImportError:
    raise SystemExit("Install Pillow with WebP support: python3 -m pip install 'Pillow>=11.3'")

warnings.simplefilter('error', Image.DecompressionBombWarning)
if not features.check('webp'):
    raise SystemExit('Pillow needs WebP encoding support')


def run(*args):
    try:
        return subprocess.run(args, check=True, stdout=subprocess.PIPE, timeout=180).stdout
    except FileNotFoundError:
        raise SystemExit(f'Video preparation requires {args[0]} (brew install ffmpeg)')


def webp(im, box, quality, limit, dest, lossless=False):
    copy = im.copy()
    copy.thumbnail(box, Image.Resampling.LANCZOS)
    copy.info.clear()
    copy.save(dest, format='WEBP', quality=quality, method=4, lossless=lossless)
    return dest.stat().st_size < limit


def previews(source, out, video):
    original_size = source.stat().st_size
    if video:
        frame = out / 'frame.png'
        run('ffmpeg', '-nostdin', '-loglevel', 'error', '-i', str(source), '-map', '0:v:0',
            '-frames:v', '1', str(frame))
        src = Image.open(frame)
    else:
        src = Image.open(source)
        expected = {'jpg':'JPEG','jpeg':'JPEG','png':'PNG','webp':'WEBP','gif':'GIF','avif':'AVIF'}
        if src.format != expected[source.suffix.lower()[1:]]:
            raise SystemExit('Image format and filename extension differ')
    with src:
        im = ImageOps.exif_transpose(src)
        w, h = im.size
        result = dict(width=w, height=h)
        # Replacing an animated tile with its first frame would stop playback.
        if getattr(src, 'is_animated', False) or src.format == 'GIF':
            return result
        profile = im.info.get('icc_profile')
        alpha = 'A' in im.getbands() or 'transparency' in im.info
        mode = 'RGBA' if alpha else 'RGB'
        if profile:
            if im.mode not in ('CMYK','L','RGB','RGBA'):
                im = im.convert(mode)
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(BytesIO(profile)),
                                          ImageCms.createProfile('sRGB'), outputMode=mode)
        im = im.convert(mode)
        # Never use a lossy thumbnail as the input for another size.
        for role, box, quality in [('preview',(480,1440),84), ('small',(192,576),84), ('display',(960,2880),94)]:
            if role == 'display' and (video or w <= 960 or profile):
                continue
            if not video and w <= box[0] and h <= box[1]:
                continue
            if role == 'small' and video and w <= 192 and h <= 480:
                continue
            dest = out / (role+'.webp')
            limit = 24 * 1024**2 if video else original_size * (.85 if role == 'display' else 1)
            if role == 'small' and 'preview' in result:
                limit = min(limit, (out / result['preview']).stat().st_size)
            if webp(im, box, quality, limit, dest):
                result[role] = dest.name
        if not video and not profile and original_size >= 500000:
            for width in (1280,1600,2048):
                if w < width * 1.16:
                    continue
                dest = out / f'w{width}.webp'
                if webp(im, (width,h), 65, original_size * .85, dest, lossless=True):
                    result['w'+str(width)] = dest.name
        if video and original_size >= 256000:
            clip = out / 'clip.mp4'
            run('ffmpeg','-nostdin','-loglevel','error','-i',str(source),'-map','0:v:0',
                '-an','-t','6','-vf',"scale=w='min(iw,480)':h='min(ih,600)':force_original_aspect_ratio=decrease:force_divisible_by=2",
                '-fpsmax','24','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast',
                '-crf','25','-movflags','+faststart',str(clip))
            if 0 < clip.stat().st_size < original_size * .8:
                result['clip'] = clip.name
        return result


def vector_size(source):
    # Keep vector originals as-is. The image never needs a raster preview.
    import re
    from xml.etree import ElementTree
    xml = source.read_text(encoding='utf-8-sig')
    if '<!DOCTYPE' in xml or '<!ENTITY' in xml:
        raise ValueError('SVG declarations are not supported')
    root = ElementTree.fromstring(xml)
    if root.tag != '{http://www.w3.org/2000/svg}svg':
        raise ValueError('Expected an SVG document')
    for el in root.iter():
        if el.tag.split('}')[-1].lower() in ('script', 'foreignobject', 'iframe', 'object', 'embed'):
            raise ValueError('Active SVG content is not supported')
        for attr, value in el.attrib.items():
            name = attr.split('}')[-1].lower()
            if name.startswith('on') or (name == 'href' and not value.startswith(('#', 'data:image/png;', 'data:image/jpeg;', 'data:image/webp;'))):
                raise ValueError('Invalid SVG reference')
    sizes = [root.get(key, '').removesuffix('px') for key in ('width', 'height')]
    if not all(sizes) or any('%' in n for n in sizes):
        _, _, *sizes = re.split(r'[,\s]+', root.get('viewBox', '').strip())
    width, height = (round(float(n)) for n in sizes)
    return dict(width=width, height=height)


def generate(source, out):
    ext = source.suffix.lower()
    if ext == '.svg':
        return vector_size(source)
    if ext not in ('.jpg','.jpeg','.png','.gif','.webp','.avif','.mp4','.webm','.mov'):
        raise SystemExit('Unsupported upload format: ' + ext)
    if ext == '.mov':
        info = json.loads(run('ffprobe','-v','error','-show_streams','-of','json',str(source)))
        for stream in info['streams']:
            codecs = {'video':['h264','av1'],'audio':['aac']}
            if stream['codec_type'] in codecs and stream['codec_name'] not in codecs[stream['codec_type']]:
                raise SystemExit('MOV needs compatible video (H.264/AV1) and audio (AAC) for lossless remux')
        converted = out / 'original.mp4'
        run('ffmpeg','-nostdin','-loglevel','error','-i',str(source),'-map','0:v','-map','0:a?',
            '-c','copy','-movflags','+faststart',str(converted))
        source = converted
    result = previews(source,out,ext in ('.mp4','.webm','.mov'))
    if ext == '.mov':
        result['original'] = source.name
    return result


if __name__ == '__main__':
    print(json.dumps(generate(Path(sys.argv[1]).resolve(), Path(sys.argv[2]))))
