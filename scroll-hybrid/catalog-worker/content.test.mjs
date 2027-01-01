import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {apply,ordered} from './content.mjs';
function setup(){
  const db=new DatabaseSync(':memory:');
  for(const name of ['schema','content']) db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
  db.exec(`INSERT INTO cases VALUES('a','{"id":"a","title":"A","client":"Client"}');
    INSERT INTO works VALUES('w','a','published','{"id":"w","title":"W","caseId":"a","status":"published"}');
    INSERT INTO works VALUES('hidden',NULL,'draft','{"id":"hidden"}');`);
  const env={DB:{prepare:q=>({q,bind:(...args)=>({q,args})}),batch:list=>{
    db.exec('BEGIN');
    try{
      const data=list.map(({q,args=[]})=>({results:db.prepare(q).all(...args)}));
      db.exec('COMMIT');
      return data;
    } catch(e){db.exec('ROLLBACK');throw e;}
  }},MEDIA_R2:{put:async()=>{}}};
  const base=db.prepare('SELECT revision FROM catalog_revision').get().revision;
  return {db,env,p:{id:'test',base,cases:[{id:'a',title:'New'}],works:[{id:'w',title:'New work'}],workOrder:['w']}};
}
test('content, order, preserved metadata and replay guard',async()=>{
  const {db,env,p}=setup();
  await apply(env,p);
  assert.deepEqual(JSON.parse(db.prepare('SELECT data FROM cases').get().data),{id:'a',title:'New',client:'Client'});
  assert.equal(JSON.parse(db.prepare("SELECT data FROM works WHERE id='w'").get().data).title,'New work');
  assert.equal(ordered([{id:'b'},{id:'w'}],db.prepare('SELECT work_order FROM content_sync').get().work_order)[0].id,'w');
  await assert.rejects(apply(env,p),/conflict/);
});
test('concurrent admin edit rolls back all content writes',async()=>{
  const {db,env,p}=setup();
  p.works[0].file='a'.repeat(64)+'.jpg';
  env.MEDIA_R2.put=async()=>db.exec("UPDATE cases SET data=json_set(data,'$.title','Admin')");
  await assert.rejects(apply(env,p,async()=>({})),/UNIQUE/);
  assert.equal(JSON.parse(db.prepare('SELECT data FROM cases').get().data).title,'Admin');
  assert.equal(db.prepare('SELECT count(*) n FROM media').get().n,0);
});
test('new work, media and case',async()=>{
  const {db,env,p}=setup();
  p.cases.push({id:'b',title:'B'});
  p.works.push({id:'new',title:'Photo',caseId:'b',primary:'Covers',types:['Covers'],file:'a'.repeat(64)+'.jpg'});
  await apply(env,p,async()=>({bytes:new Uint8Array([0]),size:1,type:'image/jpeg'}));
  assert.equal(db.prepare("SELECT case_id FROM works WHERE id='new'").get().case_id,'b');
  assert.match(db.prepare('SELECT data FROM media').get().data,/admin-media/);
});
test('draft or unexpected fields rejected',async()=>{
  const {env,p}=setup();
  p.works[0].id='hidden';
  await assert.rejects(apply(env,p),/invalid/);
  p.works[0].status='published';
  await assert.rejects(apply(env,p),/invalid/);
});
test('a replacement stores its own previews and viewer copies, edits preserve them',async()=>{
  const {db,env,p}=setup();
  const file='1'.repeat(64)+'.jpg';
  p.works[0].file=file;
  p.works[0].variants={width:2400,height:1600,small:'2'.repeat(64)+'.webp',
    preview:'3'.repeat(64)+'.webp',display:'4'.repeat(64)+'.webp',w1280:'5'.repeat(64)+'.webp'};
  const uploaded=new Map();
  const store=env.MEDIA_R2 ?? env.MEDIA;
  store.put=async(key,bytes)=>uploaded.set(key,bytes);
  await apply(env,p,async name=>({bytes:name,size:1,type:name.endsWith('jpg')?'image/jpeg':'image/webp'}));
  const read=()=>db.prepare("SELECT object_key,preview_key,data FROM media WHERE work_id='w'").get();
  const row=read(), item=JSON.parse(row.data);
  assert.equal(uploaded.get(row.object_key),file);
  assert.equal(item.preview,'/admin-media/'+row.preview_key);
  assert.equal(uploaded.get(row.preview_key),p.works[0].variants.preview);
  assert.deepEqual(item.widths,[1280]);
  assert.equal(uploaded.get(row.object_key+'.w1280.webp'),p.works[0].variants.w1280);
  assert.equal(uploaded.size,5);
  const next=()=>db.prepare('SELECT revision FROM catalog_revision').get().revision;
  await apply(env,{id:'rename',base:next(),works:[{id:'w',title:'Renamed'}]});
  assert.deepEqual(read(),row);
  await apply(env,{id:'replace',base:next(),works:[{id:'w',file}]},async()=>({bytes:file,size:1,type:'image/jpeg'}));
  assert.equal(read().preview_key,null);
  assert.equal(JSON.parse(read().data).widths,undefined);
});

test('missing preview prevents publication of the entire package',async()=>{
  const {db,env,p}=setup();
  p.works[0].file='1'.repeat(64)+'.jpg';
  p.works[0].variants={width:900,height:600,preview:'3'.repeat(64)+'.webp'};
  await assert.rejects(apply(env,p,async name=>{
    if(name.endsWith('webp')) throw Error('missing');
    return {bytes:name,size:1,type:'image/jpeg'};
  }),/missing/);
  assert.equal(db.prepare('SELECT count(*) n FROM media').get().n,0);
  assert.equal(db.prepare('SELECT revision FROM catalog_revision').get().revision,p.base);
  assert.equal(db.prepare('SELECT applied FROM content_sync').get().applied,null);
});

test('VP9 and HEVC use the same publication gates for both video sizes',async()=>{
  const {db,env,p}=setup();
  const hash=n=>String(n).repeat(64);
  const variants={width:1600,height:1600,small:hash(1)+'.webp',preview:hash(2)+'.webp',
    clip:hash(3)+'.webm',hevc:hash(4)+'.mov',hevcClip:hash(5)+'.mov'};
  Object.assign(p.works[0],{file:hash(6)+'.webm',variants});
  const entries=new Map();
  env.MEDIA_R2.put=async(k,bytes)=>entries.set(k,bytes);
  const load=async file=>({bytes:file});
  for(const field of ['hevc','hevcClip','clip','small','preview']) {
    const bad=structuredClone(p);
    delete bad.works[0].variants[field];
    await assert.rejects(apply(env,bad,load),/invalid/);
  }
  assert.equal(entries.size,0);
  await apply(env,p,load);
  const item=JSON.parse(db.prepare("SELECT data FROM media WHERE work_id='w'").get().data);
  assert.equal(item.alpha,true);
  const key=field=>item[field].split('/').pop();
  assert.equal(entries.size,6);
  assert.equal(entries.get(key('src')+'.hevc.mov'),variants.hevc);
  assert.equal(entries.get(key('clip')+'.hevc.mov'),variants.hevcClip);
  assert.equal(entries.get(key('clip')),variants.clip);
  assert.equal(entries.get(key('preview')),variants.preview);
});

test('Trash preserves the work and is restricted to published IDs',async()=>{
  const {db,env,p}=setup();
  const patch=works=>({base:p.base,id:p.id,works});
  for(const entry of [{id:'hidden',trashed:true},{id:'w',trashed:false},{id:'w',trashed:true,title:'Oops'}]){
    await assert.rejects(apply(env,patch([entry])),/invalid/);
  }
  await apply(env,patch([{id:'w',trashed:true}]));
  const row=JSON.parse(db.prepare("SELECT data FROM works WHERE id='w'").get().data);
  assert.equal(row.trashed,1);
  assert.equal(row.title,'W');
});

test('SVG import handles streamed or compressed responses and rejects changed bytes',async t=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>';
  const {createHash}=await import('node:crypto');
  const file=createHash('sha256').update(svg).digest('hex')+'.svg';
  const fetch=t.mock.method(globalThis,'fetch');
  for(const headers of [{},{'content-encoding':'br','content-length':'33'},{'content-length':'33'}]){
    const {env,p}=setup();
    p.works[0].file=file;
    fetch.mock.mockImplementation(async()=>new Response(svg,{headers:{'content-type':'image/svg+xml',...headers}}));
    if(headers['content-length'] && !headers['content-encoding']) await assert.rejects(apply(env,p),/invalid/);
    else await apply(env,p);
  }
  const {env,p}=setup();
  p.works[0].file=file;
  fetch.mock.mockImplementation(async()=>new Response(svg+' ',{headers:{'content-type':'image/svg+xml'}}));
  await assert.rejects(apply(env,p),/invalid/);
});
