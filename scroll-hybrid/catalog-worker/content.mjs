import {types} from '../catalog/model.mjs';
import {MAX_UPLOAD_BYTES, putMedia} from './media.mjs';

const site = 'https://vanokregular.com/content/';
const check = ok => {if (!ok) throw new Error('invalid');};
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,95}$/i.test(value);
const own = (obj,key) => Object.hasOwn(obj,key);
const allowed = (obj,keys) => check(obj && Object.keys(obj).every(k=>keys.includes(k)));
const mediaTypes = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',svg:'image/svg+xml',webp:'image/webp',avif:'image/avif',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'};
const projectFields = ['title','client','team','services','date','indexDescription'];
const workFields = ['title','caseId','primary','types','span'];

export const viewerWidths = [1280,1600,2048];
export const viewerKey = (key,width) => key + '.w' + width + '.webp';
export const hevcKey = key => key + '.hevc.mov';
export const variantFields = ['small','preview','display','clip','hevc','hevcClip',...viewerWidths.map(w=>'w'+w)];

function validateVariants(entry) {
  const v=entry.variants;
  check(typeof entry.file==='string' && v && typeof v==='object' && !Array.isArray(v));
  allowed(v,['width','height',...variantFields]);
  for (const n of [v.width,v.height]) check(Number.isInteger(n) && n>0 && n<=100000);
  if (entry.file.endsWith('.svg')) allowed(v,['width','height']);
  const video=mediaTypes[entry.file.split('.')[1]]?.startsWith('video/');
  if (own(v,'hevc') || own(v,'hevcClip')) {
    check(entry.file.endsWith('.webm') && v.clip?.endsWith?.('.webm') && v.hevc && v.hevcClip && v.small && v.preview);
  }
  for (const field of variantFields) {
    if (!own(v,field)) continue;
    const name=v[field];
    check(typeof name==='string');
    if(field==='hevc' || field==='hevcClip') check(/^[a-f0-9]{64}\.mov$/.test(name));
    else if(field==='clip') check(video && (v.hevc ? /^[a-f0-9]{64}\.webm$/ : /^[a-f0-9]{64}\.mp4$/).test(name));
    else check(/^[a-f0-9]{64}\.webp$/.test(name));
    if(field.startsWith('w')) check(!video && v.width>Number(field.slice(1)));
    if(field==='display') check(!video);
  }
}

export function validate(p) {
  allowed(p,['id','base','works','cases','workOrder','caseOrder']);
  check(id(p.id) && /^[a-f0-9]{32}$/.test(p.base));
  for (const [key,fields] of [['works',workFields],['cases',projectFields]]) {
    const list=p[key] ?? [];
    check(Array.isArray(list) && new Set(list.map(x=>x.id)).size===list.length);
    for(const entry of list) {
      // Only a published work may be moved to Trash. Restore stays in the admin.
      if(key==='works' && own(entry,'trashed')) {
        allowed(entry,['id','trashed']);
        check(id(entry.id) && entry.trashed===true);
        continue;
      }
      allowed(entry,['id',...fields,...(key==='works'?['file','variants']:[])]);
      check(id(entry.id) && Object.keys(entry).length>1);
      for(const field of key==='works'?['title']:fields) if(own(entry,field)) {
        const value=entry[field];
        check(typeof value==='string' && value.length<=(field==='title'?180:5000));
        if(field==='title') check(value.trim());
      }
      if(own(entry,'caseId')) check(entry.caseId===null || id(entry.caseId));
      if(own(entry,'span')) check(Number.isInteger(entry.span) && entry.span>=0 && entry.span<=12);
      if(own(entry,'types') || own(entry,'primary')) check(Array.isArray(entry.types) && entry.types.includes(entry.primary) && entry.types.every(t=>types.includes(t)));
      if(own(entry,'variants')) validateVariants(entry);
      if(own(entry,'file')) check(typeof entry.file==='string' && /^[a-f0-9]{64}\.(jpg|jpeg|png|webp|avif|gif|svg|mp4|webm)$/.test(entry.file));
    }
  }
  check((p.works?.length||0)+(p.cases?.length||0)<=15);
  check((p.works||[]).filter(w=>w.file).length<=5);
  for(const key of ['workOrder','caseOrder']) if(own(p,key)) {
    const list=p[key];
    check(Array.isArray(list) && list.every(id) && new Set(list).size===list.length);
  }
}

export function ordered(rows, value) {
  if(!value) return rows;
  const ranks=new Map(JSON.parse(value).map((key,i)=>[key,i]));
  return rows.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
}

async function fileData(name) {
  const type=mediaTypes[name.split('.')[1]];
  const response=await fetch(site+'media/'+name,{redirect:'manual',headers:{'Accept-Encoding':'identity'}});
  check(response.ok && response.headers.get('content-type')?.split(';')[0]===type);
  // CDN compression can omit Content-Length or report the encoded size for SVG.
  // Limit the decoded stream before buffering and always verify the original hash.
  const length=response.headers.get('content-length');
  const encoding=response.headers.get('content-encoding');
  const fixed=length!==null && (!encoding || encoding==='identity');
  if(fixed) check(Number(length)>0 && Number(length)<=MAX_UPLOAD_BYTES);
  check(response.body);
  let size=0;
  const limited=response.body.pipeThrough(new TransformStream({
    transform(chunk,controller) {
      size+=chunk.byteLength;
      check(size<=MAX_UPLOAD_BYTES);
      controller.enqueue(chunk);
    }
  }));
  const bytes=await new Response(limited).arrayBuffer();
  check(size>0 && (!fixed || size===Number(length)));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  check(bytes.byteLength===size && hash===name.split('.')[0]);
  return {bytes,type,size};
}

export async function apply(env,p,load=fileData) {
  validate(p);
  const query=(sql,...params)=>env.DB.prepare(sql).bind(...params);
  const [revision,projects,works]=await env.DB.batch([
    env.DB.prepare('SELECT revision FROM catalog_revision WHERE id=1'),
    env.DB.prepare('SELECT id,data FROM cases'),
    env.DB.prepare("SELECT id,data FROM works WHERE status='published' AND json_extract(data,'$.trashed') IS NOT 1")
  ]);
  if(revision.results[0].revision!==p.base) throw new Error('conflict');
  const records=r=>new Map(r.results.map(row=>[row.id,JSON.parse(row.data)]));
  const cases=records(projects), items=records(works);
  const visible=new Set([...items.values()].map(w=>w.caseId));
  // A concurrent edit triggers a primary-key violation and rolls back the entire batch.
  const statements=[query('INSERT INTO catalog_revision(id,revision) SELECT 1,revision FROM catalog_revision WHERE id=1 AND revision<>?',p.base)];
  for(const patch of p.cases||[]) {
    const old=cases.get(patch.id);
    check(!old || visible.has(patch.id));
    const data={...old,...patch};
    check(data.title);
    cases.set(patch.id,data);
    statements.push(old?query('UPDATE cases SET data=? WHERE id=?',JSON.stringify(data),data.id)
      :query('INSERT INTO cases(id,data) VALUES(?,?)',data.id,JSON.stringify(data)));
  }
  const uploads=[];
  for(const {file,variants,...patch} of p.works||[]) {
    const old=items.get(patch.id);
    if(patch.trashed) {
      check(old);
      items.delete(patch.id);
      statements.push(query("UPDATE works SET data=json_set(data,'$.trashed',1) WHERE id=?",patch.id));
      continue;
    }
    const data={status:'published',span:0,previewIndex:0,caseId:null,...old,...patch};
    check(old || (file && data.title && data.primary));
    check(!data.caseId || visible.has(data.caseId) || p.cases?.some(c=>c.id===data.caseId));
    items.set(data.id,data);
    statements.push(old?query('UPDATE works SET case_id=?,data=? WHERE id=?',data.caseId,JSON.stringify(data),data.id)
      :query("INSERT INTO works(id,case_id,status,data) VALUES(?,?,'published',?)",data.id,data.caseId,JSON.stringify(data)));
    if(file) {
      const key=crypto.randomUUID();
      uploads.push({key,file});
      const media={kind:mediaTypes[file.split('.')[1]].split('/')[0],src:'/admin-media/'+key,preview:''};
      let previewKey=null;
      if(variants) {
        media.width=variants.width;
        media.height=variants.height;
        if(variants.display) media.displayWidth=Math.min(960,Math.round(2880*media.width/media.height));
        for(const field of ['preview','small','display','clip']) {
          if(!variants[field]) continue;
          const variantKey=crypto.randomUUID();
          uploads.push({key:variantKey,file:variants[field]});
          media[field]='/admin-media/'+variantKey;
          if(field==='preview') previewKey=variantKey;
        }
        if(variants.hevc) {
          media.alpha=true;
          uploads.push({key:hevcKey(key),file:variants.hevc},
            {key:hevcKey(media.clip.slice('/admin-media/'.length)),file:variants.hevcClip});
        }
        // Viewer copies share the original's publication gate and never use an independent public key.
        const widths=viewerWidths.filter(w=>variants['w'+w]);
        if(widths.length) media.widths=widths;
        for(const width of widths) uploads.push({key:viewerKey(key,width),file:variants['w'+width]});
      }
      statements.push(query(`INSERT INTO media(work_id,position,object_key,preview_key,data)
        VALUES(?,0,?,?,?) ON CONFLICT(work_id,position) DO UPDATE SET
        object_key=excluded.object_key,preview_key=excluded.preview_key,data=excluded.data`,
        data.id,key,previewKey,JSON.stringify(media)));
    }
  }
  const linked=new Set([...items.values()].map(w=>w.caseId).filter(Boolean));
  for(const c of p.cases||[]) check(linked.has(c.id));
  for(const [field,collection,column] of [['workOrder',items,'work_order'],['caseOrder',linked,'case_order']]) {
    if(!own(p,field)) continue;
    check(p[field].every(key=>collection.has(key)));
    statements.push(query('UPDATE content_sync SET '+column+'=? WHERE id=1',p[field].length?JSON.stringify(p[field]):null));
  }
  for(const {key,file} of uploads) {
    const {bytes,type}=await load(file);
    await putMedia(env,key,bytes,type);
  }
  statements.push(query("UPDATE content_sync SET applied=?, attempted=?, state='applied', updated=datetime('now') WHERE id=1",p.id,p.id));
  if(own(p,'workOrder') || own(p,'caseOrder')) statements.push(env.DB.prepare('UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1'));
  await env.DB.batch(statements);
}

export async function sync(env) {
  const response=await fetch(site+'change.json',{redirect:'manual'});
  if(!response.ok) throw new Error('manifest unavailable');
  const patch=await response.json();
  if(!patch.id) return;
  check(id(patch.id));
  const row=await env.DB.prepare('SELECT applied,attempted,state FROM content_sync WHERE id=1').first();
  if(row.applied===patch.id || row.attempted===patch.id) return;
  try {await apply(env,patch);}
  catch(e) {
    const state=['invalid','conflict'].includes(e.message)?e.message:'failed';
    await env.DB.prepare("UPDATE content_sync SET attempted=?, state=?, updated=datetime('now') WHERE id=1 AND applied IS NOT ?").bind(patch.id,state,patch.id).run();
    throw e;
  }
}
