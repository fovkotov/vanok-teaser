import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,existsSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepare} from './prepare.mjs';
import {validate} from '../scroll-hybrid/catalog-worker/content.mjs';

const python=process.env.PYTHON || 'python3';
const draft={id:'upload',base:'0'.repeat(32),works:[{id:'one',title:'Title'}]};
const fixture=t=>{
  const dir=mkdtempSync(join(tmpdir(),'vanok-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
};
const upload=(dir,...files)=>prepare({...draft,works:files.map((file,i)=>({id:'asset-'+i,file:join(dir,file)}))},join(dir,'media'));

test('text only edits do not create files or invoke converters', t=>{
  const dest=join(fixture(t),'unused');
  assert.deepEqual(prepare(draft,dest),draft);
  assert(!existsSync(dest));
});
test('transparent PNG, viewer widths, tiny and animated files',t=>{
  const dir=fixture(t);
  execFileSync(python,['-c',`
from PIL import Image
im=Image.new('RGBA',(2600,1100),(12,97,135,125))
im.save('art.png',compress_level=0)
im.resize((40,10)).save('small.png')
im=Image.new('RGB',(12,12),'red')
im.save('loop.gif',save_all=True,append_images=[Image.new('RGB',im.size,'green')])
`],{cwd:dir});
  const [art,tiny,gif]=upload(dir,'art.png','small.png','loop.gif').works;
  assert.deepEqual(tiny.variants,{width:40,height:10});
  assert.deepEqual(gif.variants,{width:12,height:12});
  assert.deepEqual(readFileSync(join(dir,'media',art.file)),readFileSync(join(dir,'art.png')));
  for(const [role,width] of Object.entries({small:192,preview:480,display:960,w1280:1280,w1600:1600,w2048:2048})){
    const name=art.variants[role];
    const path=join(dir,'media',name);
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex')+'.webp',name);
    execFileSync(python,['-c',`
from PIL import Image
import sys
im=Image.open(sys.argv[1])
assert im.width==int(sys.argv[2]) and im.mode=='RGBA' and im.getpixel((1,1))[3]==125
`,path,String(width)]);
  }
});
test('MOV remux retains audio, poster and grid clip are separate',t=>{
  const dir=fixture(t);
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=640x480:r=30',
    '-f','lavfi','-i','anullsrc','-t','7','-c:v','libx264','-preset','ultrafast','-c:a','aac',join(dir,'test.mov')]);
  const [{file,variants}]=upload(dir,'test.mov').works;
  assert.match(file,/\.mp4$/);
  for(const field of ['preview','small']) assert.match(variants[field],/\.webp$/);
  const probe=name=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',join(dir,'media',name)])).streams;
  assert.equal(probe(file).length,2);
  const clip=probe(variants.clip);
  assert.equal(clip.length,1);
  assert(clip[0].width<=480 && clip[0].height<=600 && Number(clip[0].duration)<=6.05);
});
test('missing files and invalid variants cannot publish partial packages',t=>{
  const dir=fixture(t);
  assert.throws(()=>upload(dir,'absent.jpg'));
  assert(!existsSync(join(dir,'media')));
  const file='c'.repeat(64)+'.jpg';
  for(const fields of [{clip:'d'.repeat(64)+'.mp4'},{w1280:'e'.repeat(64)+'.webp'},{small:'../preview.webp'},{extra:'no'}]){
    assert.throws(()=>validate({...draft,works:[{id:'a',file,variants:{width:640,height:480,...fields}}]}));
  }
});

test('gallery updates keep unrelated assets, responsive sizes and AVIF approvals',t=>{
  const dir=fixture(t);
  const catalog=join(dir,'scroll-hybrid/catalog');
  mkdirSync(catalog,{recursive:true});
  mkdirSync(join(dir,'scroll-hybrid/design'));
  for(const name of ['build-grid.py','build-responsive.py']) copyFileSync('scroll-hybrid/catalog/'+name,join(catalog,name));
  writeFileSync(join(catalog,'grid.mjs'),'export const gridAssets = {"design/old.png":"old"};\nexport const avifGrid = new Set(["old"]);\n');
  writeFileSync(join(catalog,'responsive.mjs'),'export const responsive = {"old":[1100,800,960]};\n');
  execFileSync(python,['-c',"from PIL import Image; Image.new('RGB',(1400,800)).save('scroll-hybrid/design/new.png',compress_level=0)"],{cwd:dir});
  execFileSync(process.execPath,[join(process.cwd(),'content/edit.mjs'),'gallery','scroll-hybrid/design/new.png'],{cwd:dir});
  const grid=readFileSync(join(catalog,'grid.mjs'),'utf8');
  assert.match(grid,/new Set\(\["old"\]\)/);
  assert.match(grid,/design\/old.png/);
  const hash=JSON.parse(grid.split(' = ')[1].split(';')[0])['design/new.png'];
  for(const size of ['192','480','r1-960']) assert(existsSync(join(catalog,'grid',hash+'-'+size+'.webp')));
  assert.match(readFileSync(join(catalog,'responsive.mjs'),'utf8'),/"old":\[1100,800,960\]/);
});

test('SVG keeps vector bytes, without a raster thumbnail',t=>{
  const dir=fixture(t);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180"><path d="M1 1L4 2"/></svg>';
  writeFileSync(join(dir,'art.svg'),svg);
  const [work]=upload(dir,'art.svg').works;
  assert.deepEqual(work.variants,{width:300,height:180});
  assert.equal(readFileSync(join(dir,'media',work.file),'utf8'),svg);
  writeFileSync(join(dir,'art.svg'),svg.replace('<path','<script/><path'));
  assert.throws(()=>upload(dir,'art.svg'));
});
