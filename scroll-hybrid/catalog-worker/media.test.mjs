import test from 'node:test';
import assert from 'node:assert/strict';
import {storedMediaMetadata, storedMediaResponse, uploadMedia} from './media.mjs';
import {appendChunk, beginUpload, cancelUpload} from './multipart.mjs';
import {UPLOAD_PART_BYTES as chunk} from '../catalog/upload-protocol.mjs';

const request = (range, method = 'GET') => new Request('https://example.test/', {
  method, headers:range ? {Range:range} : {},
});

test('R2 uploads keep MIME and SVG protections, HEAD and ranges avoid full reads', async () => {
  const reads = [];
  let saved;
  const env = {MEDIA_R2:{
    async put(key, bytes, options) {
      saved = {key, bytes, size:bytes.byteLength, ...options};
    },
    async head(key) { assert.equal(key, saved.key); return saved; },
    async get(key, {range} = {}) {
      assert.equal(key, saved.key);
      reads.push(range);
      const bytes = range ? saved.bytes.slice(range.offset, range.offset + range.length) : saved.bytes;
      return {...saved, body:new Response(bytes).body};
    },
  }};
  const key = await uploadMedia(env, new File(['<svg/>'], 'a.svg', {type:'image/svg+xml'}));
  assert.deepEqual(await storedMediaMetadata(env, key), {size:6, contentType:'image/svg+xml'});
  const read = (range, method) => storedMediaResponse(env, key, request(range, method));
  const head = await read(null, 'HEAD');
  assert.equal(head.headers.get('Content-Length'), '6');
  assert.equal(head.body, null);
  const invalid = await read('bytes=6-');
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('Content-Range'), 'bytes */6');
  assert.deepEqual(reads, []);
  const part = await read('bytes=1-3');
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('Content-Range'), 'bytes 1-3/6');
  assert.equal(await part.text(), 'svg');
  assert.equal(await (await read('bytes=-2')).text(), '/>');
  const full = await read();
  assert.match(full.headers.get('Content-Security-Policy'), /sandbox/);
  assert.equal(await full.text(), '<svg/>');
  assert.deepEqual(reads, [{offset:1,length:3}, {offset:4,length:2}, undefined]);
});

test('missing R2 keys fall back to legacy KV and file objects', async () => {
  const env = {
    MEDIA_R2:{head:async()=>null, get:async()=>null},
    MEDIA:{getWithMetadata:async()=>({
      value:new Response('legacy').body, metadata:{size:6,contentType:'image/png'},
    })},
    MEDIA_FILES:{getByName:()=>({fetch:async()=>new Response('video')})},
  };
  assert.equal(await (await storedMediaResponse(env,'old',request('bytes=2-'))).text(),'gacy');
  assert.equal(await (await storedMediaResponse(env,'file-old',request())).text(),'video');
});

test('multipart pairs chunks, recovers a lost completion response and removes staging on cancel', async () => {
  const objects = new Map(), sizes = [];
  const upload = {
    uploadId:'session',
    async uploadPart(partNumber, bytes) {
      sizes.push(bytes.byteLength);
      assert.equal(partNumber,sizes.length);
      return {partNumber,etag:String(partNumber)};
    },
    async complete(parts) {
      assert.deepEqual(parts.map(p=>p.partNumber),[1,2]);
      objects.set('file-test',{size:2*chunk+7});
      throw new Error('lost response');
    },
    async abort() { this.aborted = true; },
  };
  const bucket = {
    createMultipartUpload:async()=>upload, resumeMultipartUpload:()=>upload,
    head:async key=>objects.get(key), get:async key=>objects.get(key),
    put:async (key, bytes)=>objects.set(key,{size:bytes.byteLength,arrayBuffer:async()=>bytes}),
    delete:async key=>objects.delete(key),
  };
  const bytes = new ArrayBuffer(chunk);
  let info = await beginUpload(bucket,'file-test',2*chunk+7,'video/mp4');
  info = await appendChunk(bucket,info,bytes);
  assert.equal(objects.has('file-test'),false);
  info = await appendChunk(bucket,info,bytes);
  await assert.rejects(appendChunk(bucket,info,new ArrayBuffer(7)),/lost response/);
  info = await appendChunk(bucket,info,new ArrayBuffer(7));
  assert.equal(info.received,info.size);
  assert.deepEqual(sizes,[2*chunk,7]);
  const pending = await beginUpload(bucket,'file-other',3*chunk,'video/mp4');
  await cancelUpload(bucket,await appendChunk(bucket,pending,bytes));
  assert.equal(upload.aborted,true);
  assert.deepEqual([...objects.keys()],['file-test']);
});
