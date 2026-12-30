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
