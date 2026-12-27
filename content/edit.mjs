import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {extname} from 'node:path';
import {validate} from '../scroll-hybrid/catalog-worker/content.mjs';
import {MAX_UPLOAD_BYTES} from '../scroll-hybrid/catalog-worker/media.mjs';
const api='https://vanok-index.fovkotov.workers.dev/api/';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const cmd=process.argv[2];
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
    const files=[];
    for(const entry of patch.works||[]) if(entry.file){
      const bytes=readFileSync(entry.file);
      if(!bytes.length || bytes.length>MAX_UPLOAD_BYTES) throw Error('File must be 1 byte to 24 MiB');
      const name=createHash('sha256').update(bytes).digest('hex')+extname(entry.file).toLowerCase();
      files.push({name,bytes});
      entry.file=name;
    }
    validate(patch);
    if(files.length) mkdirSync('content/media',{recursive:true});
    for(const {name,bytes} of files) writeFileSync('content/media/'+name,bytes);
    write(path,patch);
    console.log('Prepared', patch.id);
  }
} else throw Error('Use start, prepare or status');
