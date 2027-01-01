import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verify} from './verify.mjs';

const object = '/media/file-12345678-90ab-cdef-1234-567890abcdef';
const bytes = Buffer.from([1,2,3]);
const file = createHash('sha256').update(bytes).digest('hex') + '.webp';
const patch = {id:'upload',base:'0'.repeat(32),works:[{id:'one',file,title:'First'}],workOrder:['one']};

function fixture(t) {
  const state = {status:{applied:patch.id}, range:206, body:bytes,
    work:{id:'one',title:'First',media:[{src:object,preview:object}]}};
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const {origin,pathname} = new URL(url);
    assert.equal(origin,'https://vanok-index.fovkotov.workers.dev');
    if (pathname === '/api/content-status') return Response.json(state.status);
    if (pathname === '/api/catalog') return Response.json({works:[state.work],cases:[]},
      {headers:{etag:'W/"catalog-20-' + patch.base + '"'}});
    assert.equal(pathname,object);
    assert.equal(options.headers['Accept-Encoding'],'identity');
    const headers={'content-type':'image/webp','content-length':'3'};
    if(options.method === 'HEAD') return new Response(null,{headers});
    if(options.headers?.Range === 'bytes=0-0') return new Response(bytes.slice(0,1),{
      status:state.range,headers:{...headers,'content-length':'1','content-range':'bytes 0-0/3'}});
    return new Response(state.body,{headers});
  });
  return state;
}

test('before checks the draft revision, file digest and previous attempts',async t=>{
  const s=fixture(t);
  await assert.rejects(verify('before',patch,()=>bytes),/already processed/);
  s.status={};
  await verify('before',patch,()=>bytes);
  await assert.rejects(verify('before',patch,()=>Buffer.from('bad')),/SHA-256/);
  await assert.rejects(verify('before',{...patch,base:'1'.repeat(32)},()=>bytes),/Catalog changed/);
});

test('after checks public metadata and the entire file even when sync succeeded',async t=>{
  const s=fixture(t);
  await verify('after',patch);
  s.body=Buffer.from('bad');
  await assert.rejects(verify('after',patch),/SHA-256/);
  s.work.title='Other';
  await assert.rejects(verify('after',patch),/differs in title/);
  s.status={attempted:patch.id,state:'conflict'};
  await assert.rejects(verify('after',patch),/conflict/);
});

test('catalog deduplicates aliases and rejects broken ranges or off-site media',async t=>{
  const s=fixture(t);
  assert.match(await verify('catalog'),/Checked 1 public/);
  s.range=200;
  await assert.rejects(verify('catalog'),/206/);
  s.work.media[0].src='https://invalid.example'+object;
  await assert.rejects(verify('catalog'),/public Worker/);
});

test('generated uploads require support and verify each public viewer size',async t=>{
  const s=fixture(t);
  const variants={width:2000,height:1600,preview:file,w1280:file};
  const upload={...patch,works:[{...patch.works[0],variants}]};
  s.status={};
  await assert.rejects(verify('before',upload,()=>bytes),/does not yet support/);
  s.status.mediaVersion=1;
  assert.match(await verify('before',upload,()=>bytes),/3 local files/);
  s.status.applied=upload.id;
  Object.assign(s.work.media[0],{width:2000,height:1600});
  await assert.rejects(verify('after',upload),/viewer sizes differ/);
  s.work.media[0].widths=[1280];
  await verify('after',upload);
  assert.match(await verify('catalog'),/Checked 2 public/);
  const calls=globalThis.fetch.mock.calls;
  assert(calls.some(({arguments:[url,opts]})=>url.endsWith('?w=1280') && opts.headers.Range==='bytes=0-0'));
  assert(calls.some(({arguments:[url,opts]})=>url.endsWith('?w=1280') && !opts.headers.Range && !opts.method));
});

test('Trash needs an enabled Worker and an existing work, absent after sync',async t=>{
  const s=fixture(t);
  const move={id:'trash',base:patch.base,works:[{id:'one',trashed:true}]};
  await assert.rejects(verify('before',move),/SVG and Trash/);
  s.status.mediaVersion=3;
  await verify('before',move);
  s.status.applied=move.id;
  await assert.rejects(verify('after',move),/still published/);
  s.work.id='two';
  await verify('after',move);
});
