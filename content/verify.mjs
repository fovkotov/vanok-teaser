// Read-only checks. Use the same public routes as the site, never a bucket URL.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {validate,variantFields,viewerWidths} from '../scroll-hybrid/catalog-worker/content.mjs';
import {MAX_UPLOAD_BYTES} from '../scroll-hybrid/catalog-worker/media.mjs';

const origin = 'https://vanok-index.fovkotov.workers.dev';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };

async function get(path, options = {}) {
  // A compressed SVG response may omit Content-Length or describe compressed bytes.
  const headers = {'Accept-Encoding':'identity', ...options.headers};
  const response = await fetch(origin + path, {redirect:'error', signal:AbortSignal.timeout(60000), ...options, headers});
  check(response.ok, path + ' HTTP ' + response.status);
  return response;
}

function mediaPath(src) {
  const url = new URL(src, origin);
  check(url.origin === origin && /^\/media\/(?:file-)?[a-f0-9-]{36}$/.test(url.pathname),
    'Expected the public Worker /media/ URL');
  return url.pathname;
}

async function probe(path) {
  const head = await get(path, {method:'HEAD'});
  const size = Number(head.headers.get('content-length'));
  const type = head.headers.get('content-type');
  check(size > 0 && type, path + ' missing size or MIME type');
  const range = await get(path, {headers:{Range:'bytes=0-0'}});
  if (range.status !== 206) {
    await range.body?.cancel();
    throw Error(path + ' did not return 206');
  }
  check(range.headers.get('content-range') === 'bytes 0-0/' + size &&
    range.headers.get('content-type') === type && (await range.arrayBuffer()).byteLength === 1,
    path + ' invalid range response');
  return size;
}

async function checkCatalog(data) {
  const paths = new Set();
  for (const work of data.works) for (const item of work.media) {
    for (const key of ['src','preview','webSrc','small','display','clip']) {
      const url = item[key];
      if (url && new URL(url,origin).pathname.startsWith('/media/')) paths.add(mediaPath(url));
    }
    if (item.alpha) for (const src of [item.src,item.clip]) paths.add(mediaPath(src)+'?format=hevc');
    for (const w of item.widths ?? []) {
      check(viewerWidths.includes(w), 'Unexpected viewer width');
      paths.add(mediaPath(item.src)+'?w='+w);
    }
  }
  check(paths.size, 'No public Worker media found');
  const pending = [...paths];
  const errors = [];
  async function next() {
    while (pending.length) {
      const path = pending.pop();
      try { await probe(path); } catch (error) { errors.push(error.message.startsWith(path) ? error.message : path + ' ' + error.message); }
    }
  }
  await Promise.all([next(),next(),next()]);
  check(!errors.length, errors.join('\n'));
  return 'Checked ' + paths.size + ' public media URLs (HEAD and first byte)';
}

export async function verify(mode, patch, read = readFileSync) {
  check(['before','after','catalog'].includes(mode), 'Usage: node content/verify.mjs before|after|catalog');
  const response = await get('/api/catalog');
  const catalog = await response.json();
  if (mode === 'catalog') return checkCatalog(catalog);
  validate(patch);
  const status = await (await get('/api/content-status')).json();
  const uploads = patch.works?.filter(w => w.file) ?? [];
  const files = uploads.flatMap(({file,variants})=>[file,...variantFields.map(f=>variants?.[f]).filter(Boolean)]);
  if (mode === 'before') {
    check(status.attempted !== patch.id && status.applied !== patch.id, 'Package already processed. Check status.');
    check(response.headers.get('etag')?.endsWith('-' + patch.base + '"'), 'Catalog changed. Start a fresh draft.');
    for (const file of files) {
      const bytes = read('content/media/' + file);
      check(bytes.length && bytes.length <= MAX_UPLOAD_BYTES && sha(bytes) === file.split('.')[0],
        file + ' invalid size or SHA-256');
    }
    if (uploads.some(w=>w.variants)) check(status.mediaVersion>=1,'Worker does not yet support generated media. Do not merge this package.');
    if (uploads.some(w=>w.variants?.hevc)) check(status.mediaVersion>=2,'Worker does not yet support alpha video.');
    if (patch.works?.some(w=>w.trashed || w.file?.endsWith('.svg'))) {
      check(status.mediaVersion>=3,'Worker does not yet support SVG and Trash.');
      const published=new Set(catalog.works.map(w=>w.id));
      for(const work of patch.works) if(work.trashed) check(published.has(work.id),work.id+' not published');
    }
    return 'Current revision, verified ' + files.length + ' local files';
  }
  check(status.applied === patch.id, status.attempted === patch.id ? 'Sync: ' + status.state : 'Package not applied yet');
  for (const group of ['cases','works']) {
    const rows = new Map(catalog[group].map(row => [row.id,row]));
    for (const {id,file,variants,...fields} of patch[group] ?? []) {
      const row = rows.get(id);
      if(fields.trashed) {
        check(!row,id+' still published');
        continue;
      }
      check(row, id + ' is absent from the public catalog');
      for (const [field,value] of Object.entries(fields)) {
        check(isDeepStrictEqual(row[field],value), id + ' differs in ' + field);
      }
      if (!file) continue;
      const item = row.media[0];
      const source = mediaPath(item?.src);
      const expected = [[source,file]];
      if (variants) {
        check(item.width===variants.width && item.height===variants.height, id + ' wrong dimensions');
        const widths=viewerWidths.filter(w=>variants['w'+w]);
        check(isDeepStrictEqual(item.widths??[],widths),id + ' viewer sizes differ');
        for (const field of variantFields) {
          if (!variants[field]) continue;
          if (field==='hevc' || field==='hevcClip') {
            check(item.alpha === true,id+' missing alpha marker');
            expected.push([mediaPath(field==='hevc' ? item.src : item.clip)+'?format=hevc',variants[field]]);
            continue;
          }
          const path = field.startsWith('w') ? source+'?w='+field.slice(1) : mediaPath(item[field]);
          expected.push([path,variants[field]]);
        }
      }
      for (const [path,name] of expected) {
        const size = await probe(path);
        check(size <= MAX_UPLOAD_BYTES, id + ' exceeds package limit');
        const original = await get(path);
        check(sha(new Uint8Array(await original.arrayBuffer())) === name.split('.')[0], id + ' SHA-256 mismatch '+path);
      }
    }
    const order = patch[group === 'works' ? 'workOrder' : 'caseOrder'];
    if (order) check(order.every((id,i)=>catalog[group][i]?.id===id), group + ' order differs');
  }
  return 'Applied ' + patch.id + ', verified ' + files.length + ' published files';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const mode = process.argv[2];
    console.log(await verify(mode, mode === 'catalog' ? null : JSON.parse(readFileSync('content/change.json','utf8'))));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
