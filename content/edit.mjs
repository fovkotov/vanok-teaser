import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {prepare} from './prepare.mjs';
import {fileURLToPath} from 'node:url';
const api='https://vanok-index.fovkotov.workers.dev/api/';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const cmd=process.argv[2];
if (cmd==='gallery') {
  execFileSync(process.env.PYTHON || 'python3',[fileURLToPath(new URL('./gallery.py',import.meta.url)),...process.argv.slice(3)],{stdio:'inherit'});
  process.exit(0);
}
const path='content/change.json';
const current=read(path);
const response=await fetch(api+'content-status');
if(!response.ok) throw Error('Status unavailable');
const status=await response.json();
if(cmd==='status'){
  console.log({local:current.id,...status});
} else if(cmd==='start' || cmd==='prepare'){
  if(current.id && status.attempted!==current.id && status.applied!==current.id) throw Error('Previous publication pending. Check main and content-status.');
  const result=await fetch(api+'catalog');
  const base=result.headers.get('etag')?.match(/-([a-f0-9]{32})"/)?.[1];
  if(!result.ok || !base) throw Error('No current revision');
  if(cmd==='start'){
    if(existsSync('.content-draft.json')) throw Error('Archive previous .content-draft.json first');
    write('.content-live.json',await result.json());
    write('.content-draft.json',{id:randomUUID(),base,works:[],cases:[]});
  } else {
    const patch=read('.content-draft.json');
    if(patch.base!==base) throw Error('Catalog changed. Compare with fresh export and reapply edits.');
    if(patch.id===current.id || patch.id===status.attempted) throw Error('Start a new change');
    const prepared=prepare(patch);
    write(path,prepared);
    for(const w of prepared.works||[]) if(w.file) {
      const {width,height,...copies}=w.variants;
      console.log(w.id, width+'x'+height, Object.keys(copies).join(', ') || 'original only');
    }
    console.log('Prepared', patch.id);
  }
} else throw Error('Use start, prepare, gallery or status');
