import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validate} from '../scroll-hybrid/catalog-worker/content.mjs';
import {MAX_UPLOAD_BYTES} from '../scroll-hybrid/catalog-worker/media.mjs';

const script = fileURLToPath(new URL('./derive.py',import.meta.url));
function checkSize(path) {
  const size=statSync(path).size;
  if(!size || size>MAX_UPLOAD_BYTES) throw Error(path+' must be 1 byte to 24 MiB');
}

// Alpha video is exported as a pair of matched VP9 and HEVC files by the editor.
// H.264 and the default native VP9 decoder would both drop the opacity plane.
function alphaVideo(file, pair, stage) {
  function info(path) {
    checkSize(path);
    const [video]=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
      '-show_streams','-of','json',resolve(path)],{encoding:'utf8'})).streams;
    return video;
  }
  const main=info(file), clip=info(pair.clip);
  for (const [v,apple] of [[main,info(pair.hevc)],[clip,info(pair.hevcClip)]]) {
    if(v.codec_name!=='vp9' || (v.tags?.alpha_mode ?? v.tags?.ALPHA_MODE)!=='1' || apple.codec_name!=='hevc'
      || v.width!==apple.width || v.height!==apple.height || v.r_frame_rate!==apple.r_frame_rate)
      throw Error('Expected matching VP9 alpha and HEVC video exports');
  }
  if(clip.width>480 || clip.height>600) throw Error('Oversize grid clip');
  const variants={width:main.width,height:main.height};
  for (const key of ['small','preview','clip','hevc','hevcClip']) variants[key]=stage(resolve(pair[key]));
  return variants;
}

export function prepare(draft, dest='content/media') {
  const patch=structuredClone(draft);
  const staged=mkdtempSync(join(tmpdir(),'vanok-prepare-'));
  const files=new Map();
  function stage(path){
    checkSize(path);
    const bytes=readFileSync(path);
    const name=createHash('sha256').update(bytes).digest('hex')+extname(path).toLowerCase();
    files.set(name,path);
    return name;
  }
  try {
    let count=0;
    for (const work of patch.works||[]) {
      if ('variants' in work) throw Error('Remove variants from the draft. They are generated automatically.');
      if (!work.file) continue;
      if (++count>5) throw Error('Maximum 5 original files per package');
      const path=resolve(work.file);
      checkSize(path);
      const dir=join(staged,String(count));
      mkdirSync(dir);
      // Snapshot the input once so concurrent edits cannot mix originals and previews.
      const source=join(dir,'input'+extname(path).toLowerCase());
      copyFileSync(path,source);
      if (work.alpha) {
        work.variants=alphaVideo(source,work.alpha,stage);
        work.file=stage(source);
        delete work.alpha;
        continue;
      }
      const result=execFileSync(process.env.PYTHON || 'python3',[script,source,dir],{encoding:'utf8'});
      const {original,width,height,...outputs}=JSON.parse(result);
      work.file=stage(original?join(dir,original):source);
      work.variants={width,height};
      for (const [field,name] of Object.entries(outputs)) work.variants[field]=stage(join(dir,name));
    }
    validate(patch);
    if(files.size) mkdirSync(dest,{recursive:true});
    for(const [name,path] of files) copyFileSync(path,join(dest,name));
    return patch;
  } finally {
    rmSync(staged,{recursive:true,force:true});
  }
}
