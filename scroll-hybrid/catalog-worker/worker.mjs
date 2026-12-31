import {sync,ordered,viewerWidths,viewerKey,hevcKey} from './content.mjs';
import { discover, renderPage } from '../catalog/discovery.mjs';
import { publishedCatalog } from './catalog-cache.mjs';
import signaturesAdmin from '../../admin.html';
import { types, defaults } from '../catalog/model.mjs';
import { isEditor, login, loginPage, logout } from './auth.mjs';
import { MAX_UPLOAD_BYTES, largeMediaObject, storedMediaMetadata, storedMediaResponse, uploadMedia } from './media.mjs';
export { IndexMediaFile } from './media-file.mjs';
import { CASE_COVERS } from '../design/case-covers/cases.js';

const formats = new Map([
  ['image/jpeg','image'], ['image/png','image'], ['image/webp','image'], ['image/avif','image'], ['image/svg+xml','image'],
  ['image/gif','image'], ['video/mp4','video'], ['video/webm','video'], ['video/quicktime','video'],
  ['font/woff2','font'], ['font/woff','font'], ['font/ttf','font'], ['font/otf','font'],
]);
const idFormat = /^[a-z0-9][a-z0-9-]{0,95}$/i;
const objectFormat = /^\/[a-z-]+\/((?:file-)?[a-f0-9-]{36})$/;
const error = (message, status = 400) => Response.json({error: message}, {status});
const boardCaptions = new Map(CASE_COVERS.map(({slug,caption}) => [slug, caption.replaceAll('&amp;', '&').trim()]));
const publicWorks = "status='published' AND json_extract(works.data, '$.trashed') IS NOT 1";

async function catalog(env, editor, origin) {
  const where = editor ? '' : ' WHERE ' + publicWorks;
  const worksOrder = editor
    ? " ORDER BY COALESCE((SELECT parent.rowid FROM works AS parent WHERE parent.id=json_extract(works.data,'$.seriesId')), works.rowid), COALESCE(json_extract(works.data,'$.seriesPosition'),0), works.rowid"
    : ' ORDER BY rowid';
  const [works, cases, files, settings, ordering] = await env.DB.batch([
    env.DB.prepare('SELECT data FROM works' + where + worksOrder),
    env.DB.prepare(editor ? 'SELECT data FROM cases ORDER BY rowid' :
      'SELECT cases.data FROM cases WHERE EXISTS (SELECT 1 FROM works WHERE case_id=cases.id AND ' + publicWorks + ') ORDER BY rowid'),
    env.DB.prepare('SELECT work_id, object_key, media.preview_key, media.data, variants.preview_key AS web_preview_key, variants.web_key FROM media JOIN works ON works.id=media.work_id LEFT JOIN media_web_variants AS variants ON variants.source_key=media.object_key' + where + ' ORDER BY position'),
    env.DB.prepare('SELECT data FROM settings WHERE id=1'),
    env.DB.prepare('SELECT work_order,case_order FROM content_sync WHERE id=1'),
  ]);
  const media = new Map();
  for (const row of files.results) {
    const entry = JSON.parse(row.data);
    const variantPreview = !entry.preview || entry.preview === entry.src ? row.web_preview_key : null;
    if (editor) {
      if (variantPreview) entry.webPreview = '/admin-media/' + variantPreview;
      if (row.web_key) entry.webSrc = '/admin-media/' + row.web_key;
    } else {
      delete entry.name;
      for (const field of ['small', 'display', 'clip']) {
        const key = objectFormat.exec(entry[field] || '')?.[1];
        if (key) entry[field] = origin + '/media/' + key;
      }
      if (row.object_key) entry.src = origin + '/media/' + row.object_key;
      else if (env.PUBLIC_SITE_BASE) entry.src = new URL(entry.src, env.PUBLIC_SITE_BASE).href;
      if (variantPreview || row.preview_key) entry.preview = origin + '/media/' + (variantPreview || row.preview_key);
      else if (entry.preview && env.PUBLIC_SITE_BASE) entry.preview = new URL(entry.preview, env.PUBLIC_SITE_BASE).href;
      if (row.web_key) entry.webSrc = origin + '/media/' + row.web_key;
    }
    const list = media.get(row.work_id) ?? [];
    list.push(entry);
    media.set(row.work_id, list);
  }
  return {
    manualOrder: Boolean(ordering.results[0].work_order),
    works: ordered(works.results.map(({data}) => {
      const work = JSON.parse(data);
      return {...work, media: media.get(work.id) ?? []};
    }), ordering.results[0].work_order),
    cases: ordered(cases.results.map(({data}) => {
      const {description, indexDescription, ...project} = JSON.parse(data);
      const legacy = str(description);
      return {...project, indexDescription: indexDescription ?? (boardCaptions.get(project.id) === legacy ? '' : legacy)};
    }), ordering.results[0].case_order),
    settings: settings.results.length ? JSON.parse(settings.results[0].data) : defaults,
  };
}

function bounded(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}
function str(value, limit = 5000) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

async function writeWork(env, work) {
  const {id, caseId, primary, status, span, previewIndex} = work;
  const title = str(work.title, 180);
  if (!idFormat.test(id ?? '') || !types.includes(primary) ||
      !Array.isArray(work.types) || !work.types.includes(primary) || work.types.some(t => !types.includes(t)) ||
      !['published','draft'].includes(status) || !bounded(span, 0, 12) ||
      !Array.isArray(work.media) ||
      (work.media.length && !bounded(previewIndex, 0, work.media.length - 1))) return error('Invalid work.');
  if (work.media.length > 1) return error('Save each file as a separate work.');
  if (caseId && !await env.DB.prepare('SELECT id FROM cases WHERE id=?').bind(caseId).first()) return error('Unknown case.');
  if (status === 'published' && !work.media.length) {
    return error('A published work needs at least one file.');
  }
  const clean = {id, title, caseId: caseId || null, primary, types:[...new Set(work.types)], span, status, previewIndex};
  if (str(work.displayTitle)) clean.displayTitle = str(work.displayTitle, 180);
  if (work.sourceNode) clean.sourceNode = str(work.sourceNode, 80);
  const rows = [];
  for (const [position, file] of work.media.entries()) {
    const objectKey = objectFormat.exec(file.src ?? '')?.[1];
    const previewKey = objectFormat.exec(file.preview ?? '')?.[1];
    const local = value => typeof value === 'string' &&
      /^(?:design\/case-covers\/|catalog\/assets\/)[\w./-]+$/.test(value) && !value.includes('..');
    const original = objectKey ? storedMediaMetadata(env, objectKey) : null;
    const [object, preview] = await Promise.all([original,
      previewKey === objectKey ? original : previewKey ? storedMediaMetadata(env, previewKey) : null]);
    if (!['image','video','font'].includes(file.kind) ||
        !(object ? formats.get(object.contentType) === file.kind : !objectKey && local(file.src)) ||
        (file.preview && !(preview ? formats.get(preview.contentType) === 'image' : !previewKey && local(file.preview)))) {
      return error('A media file or preview is missing or invalid.');
    }
    const variants = {};
    for (const field of ['small','display','clip']) {
      if (!file[field]) continue;
      const key = objectFormat.exec(file[field])?.[1];
      const meta = key && await storedMediaMetadata(env, key);
      if (field === 'clip' && file.kind !== 'video') return error('Unexpected video variant.');
      if (!meta || !(field === 'clip' ? ['video/mp4','video/webm'] : ['image/webp','image/png','image/jpeg']).includes(meta.contentType))
        return error('Invalid media variant.');
      variants[field] = '/admin-media/' + key;
    }
    if (file.alpha && object?.contentType === 'video/webm' && variants.clip) {
      const pair = await Promise.all([objectKey,objectFormat.exec(variants.clip)[1]].map(key =>
        env.MEDIA_R2.head(hevcKey(key))));
      if (pair.some(item => item?.httpMetadata?.contentType !== 'video/quicktime')) return error('Missing HEVC variant.');
      variants.alpha = true;
    }
    if (bounded(file.width,1,100000) && bounded(file.height,1,100000)) {
      variants.width = file.width;
      variants.height = file.height;
    }
    if(variants.display && bounded(file.displayWidth,1,960)) variants.displayWidth=file.displayWidth;
    if(file.kind === 'image' && objectKey && Array.isArray(file.widths)) {
      const widths = viewerWidths.filter(w => file.widths.includes(w));
      if (widths.length) variants.widths = widths;
    }
    const data = JSON.stringify({...variants, src:file.src, preview:file.preview || '', kind:file.kind, name:str(file.name, 255) || undefined});
    rows.push(env.DB.prepare('INSERT INTO media VALUES (?,?,?,?,?)').bind(id, position, objectKey ?? null, previewKey ?? null, data));
  }
  const [saved] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO works VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      case_id=excluded.case_id, status=excluded.status,
      data=json_patch(excluded.data, json_object(
        'trashed', CASE WHEN json_extract(works.data, '$.trashed')=1 THEN 1 END,
        'seriesId', json_extract(works.data, '$.seriesId'),
        'seriesPosition', json_extract(works.data, '$.seriesPosition')))
      RETURNING data`)
      .bind(id, clean.caseId, status, JSON.stringify(clean)),
    env.DB.prepare('DELETE FROM media WHERE work_id=?').bind(id),
    ...rows,
  ]);
  return Response.json(JSON.parse(saved.results[0].data));
}

async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/api/content-status' && request.method === 'GET') {
    return Response.json({mediaVersion:2,...await env.DB.prepare('SELECT applied,attempted,state,updated FROM content_sync WHERE id=1').first()},
      {headers:{'Cache-Control':'no-store'}});
  }
  if (path === '/api/catalog' && request.method === 'GET') {
    return publishedCatalog(request, env, () => catalog(env, false, url.origin), ctx);
  }

  const projectPath = /^\/work\/([a-z0-9-]+)\/?$/i.exec(path);
  if ((projectPath || path === '/sitemap.xml' || path === '/portfolio.jsonld') &&
      ['GET','HEAD'].includes(request.method)) {
    const response = await publishedCatalog(new Request(url.origin + '/api/catalog'), env,
      () => catalog(env, false, url.origin), ctx);
    const discovery = discover(await response.json());
    const send = (body, type) => new Response(request.method === 'HEAD' ? null : body,
      {headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'public, max-age=0, must-revalidate'}});
    if (path === '/sitemap.xml') return send(discovery.sitemap, 'application/xml');
    if (path === '/portfolio.jsonld') return send(JSON.stringify(discovery.collection),'application/ld+json');
    const project = discovery.projects.find(item => item.id === projectPath[1]);
    if (!project) return error('Project unavailable.',404);
    const page = await env.ASSETS.fetch(new Request(url.origin + '/index.html'));
    if (!page.ok) return error('Portfolio unavailable.',503);
    return send(renderPage(await page.text(), discovery, project), 'text/html');
  }

  const publicMedia = path.startsWith('/media/');
  const privateMedia = path.startsWith('/admin-media/');
  if (publicMedia || privateMedia) {
    if (!['GET','HEAD'].includes(request.method)) return error('Method not allowed.', 405);
    const key = objectFormat.exec(path)?.[1];
    if (!key) return error('Not found.', 404);
    if (privateMedia && !await isEditor(request, env)) return error('Sign in required.', 401);
    if (publicMedia) {
      // Start from indexed object keys, including the two variant indexes.
      const published = await env.DB.prepare(`
        SELECT 1 FROM works WHERE ${publicWorks} AND id IN (
          SELECT work_id FROM media WHERE object_key=?1 OR preview_key=?1
          UNION ALL
          SELECT work_id FROM media WHERE json_extract(data,'$.small')='/admin-media/' || ?1
            OR json_extract(data,'$.display')='/admin-media/' || ?1
            OR json_extract(data,'$.clip')='/admin-media/' || ?1
          UNION ALL
          SELECT work_id FROM media WHERE object_key IN (
            SELECT source_key FROM media_web_variants WHERE preview_key=?1 OR web_key=?1
          )
        ) LIMIT 1`).bind(key).first();
      if (!published) return error('Not found.', 404);
    }
    const width = url.searchParams.get('w');
    if (width !== null && !viewerWidths.some(w=>String(w)===width)) return error('Unknown size.',404);
    const hevc = url.searchParams.get('format') === 'hevc';
    if (hevc && width !== null) return error('Unknown video size.',404);
    const storageKey = hevc ? hevcKey(key) : width === null ? key : viewerKey(key,width);
    const etag = '"' + storageKey + '"';
    if (publicMedia && request.headers.get('If-None-Match') === etag)
      return new Response(null, {status:304, headers:{ETag:etag, 'Cache-Control':'private, max-age=300'}});
    const media = await storedMediaResponse(env, storageKey, request);
    if (!media) return error('Not found.', 404);
    if (privateMedia || !media.ok) return media;
    const result = new Response(media.body, media);
    result.headers.set('Cache-Control', 'private, max-age=300');
    result.headers.set('ETag', etag);
    return result;
  }

  if (path === '/admin/login' || path === '/admin/logout') {
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) {
      return error('Invalid request.', 403);
    }
    return path === '/admin/login' ? login(request, env) : logout();
  }
  if (path === '/admin/signatures') {
    if (!await isEditor(request, env)) return loginPage('', 200, path);
    const page = new Response(signaturesAdmin, {
      headers: {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'},
    });
    return new HTMLRewriter()
      .on('head', {element(head) { head.prepend('<base href="/">', {html:true}); }})
      .on('[href^="scroll-hybrid/catalog/"]', {element(link) {
        link.setAttribute('href', link.getAttribute('href').replace('scroll-hybrid/', ''));
      }})
      .on('[src^="scroll-hybrid/catalog/"]', {element(script) {
        script.setAttribute('src', script.getAttribute('src').replace('scroll-hybrid/', ''));
      }})
      .on('.admin-switcher a[href="/admin"]', {element(link) { link.setAttribute('href', path); }})
      .on('.admin-switcher a[href="/admin/site"]', {element(link) { link.setAttribute('href', '/admin'); }})
      .transform(page);
  }
  if (path === '/api/admin/signatures') {
    if (!await isEditor(request, env)) return error('Sign in required.', 401);
    if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) {
      return error('Invalid origin.', 403);
    }
    if (request.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      if (!await env.SIGNATURES_ADMIN.removeSeal(id)) return error('Invalid signature id.');
      return Response.json({id, removed:true});
    }
    if (!['GET','POST'].includes(request.method)) return error('Method not allowed.', 405);
    return fetch('https://vanok-signatures.fovkotov.workers.dev/signatures', {
      method:request.method,
      body:request.body,
      headers:request.method === 'POST' ? {'Content-Type':'application/json'} : {},
    });
  }
  if (/^\/(?:admin(?:\.html)?|api\/admin(?:\/.*)?)$/.test(path)) {
    const adminPage = path === '/admin' || path === '/admin.html';
    if (!await isEditor(request, env)) return adminPage ? loginPage() : error('Sign in required.', 401);
    if (adminPage) {
      const page = await env.ASSETS.fetch(new Request(url.origin + '/admin.html', request));
      const response = new Response(page.body, page);
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    if (request.method === 'GET' && path === '/api/admin/catalog') return Response.json(await catalog(env, true, url.origin));
    if (request.headers.get('Origin') !== url.origin) return error('Invalid origin.', 403);
    if (path === '/api/admin/upload/chunks' && request.method === 'POST') {
      const {size, contentType} = await request.json();
      const kind = formats.get(contentType);
      if (!kind || !Number.isSafeInteger(size) || size <= 0) return error('Unsupported format or empty file.');
      const key = 'file-' + crypto.randomUUID();
      const result = await largeMediaObject(env, key).fetch('https://media.internal/initialize', {
        method:'POST', body:JSON.stringify({key, size, contentType}),
      });
      if (!result.ok) return error('Could not start the upload.', result.status);
      return Response.json({key, src:'/admin-media/' + key, kind});
    }
    const chunkKey = /^\/api\/admin\/upload\/chunks\/(file-[a-f0-9-]{36})$/.exec(path)?.[1];
    if (chunkKey && request.method === 'DELETE') {
      return largeMediaObject(env, chunkKey).fetch('https://media.internal/cancel', {method:'DELETE'});
    }
    if (chunkKey && request.method === 'PUT') {
      const internal = new URL('https://media.internal/chunk');
      internal.searchParams.set('offset', url.searchParams.get('offset') ?? '');
      const result = await largeMediaObject(env, chunkKey).fetch(internal, {
        method:'PUT', headers:{'Content-Length':request.headers.get('Content-Length') ?? '0'},
        body:request.body,
      });
      if (!result.ok) return error('Could not store this part of the upload.', result.status);
      return result;
    }
    if (path === '/api/admin/upload' && request.method === 'POST') {
      if (Number(request.headers.get('Content-Length')) > MAX_UPLOAD_BYTES + 65536) {
        return error('Files must be 24 MiB or smaller.', 413);
      }
      const form = await request.formData();
      const file = form.get('file');
      const kind = file instanceof File && formats.get(file.type);
      if (!kind || !file.size) return error('Unsupported format or empty file.');
      if (file.size > MAX_UPLOAD_BYTES) return error('Files must be 24 MiB or smaller.', 413);
      const key = await uploadMedia(env, file);
      return Response.json({src:'/admin-media/' + key, kind});
    }
    if (request.method !== 'PUT') return error('Method not allowed.', 405);
    const data = await request.json();
    if (path === '/api/admin/work') return writeWork(env, data);
    if (path === '/api/admin/work/move') {
      const {ids, source, caseId} = data;
      if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string' || !idFormat.test(id)) ||
          [source, caseId].some(id => typeof id !== 'string' || (id && !idFormat.test(id)))) {
        return error('Invalid selection.');
      }
      const moved = await env.DB.prepare(`
        WITH eligible AS MATERIALIZED (
          SELECT id FROM works WHERE id IN (SELECT value FROM json_each(?1))
            AND coalesce(case_id, '') = ?2 AND coalesce(json_extract(data, '$.trashed'), 0) = 0
        )
        UPDATE works SET case_id=?3, data=json_set(data, '$.caseId', ?3)
        WHERE id IN (SELECT id FROM eligible)
          AND (SELECT count(*) FROM eligible) = json_array_length(?1)
          AND (?3 IS NULL OR EXISTS (SELECT 1 FROM cases WHERE id=?3))
        RETURNING id`).bind(JSON.stringify(ids), source, caseId || null).all();
      if (!moved.results.length) return error('Selection changed. Reload the catalog.', 409);
      return Response.json({ids});
    }
    if (path === '/api/admin/work/trash') {
      if (!idFormat.test(data.id ?? '') || typeof data.trashed !== 'boolean') return error('Invalid work.');
      const row = await env.DB.prepare("UPDATE works SET data=json_set(data, '$.trashed', ?) WHERE id=? RETURNING id")
        .bind(Number(data.trashed), data.id).first();
      if (!row) return error('Work not found.', 404);
      return Response.json({id:row.id, trashed:data.trashed});
    }
    if (path === '/api/admin/case') {
      if (!idFormat.test(data.id ?? '') || !str(data.title,180)) return error('Invalid case.');
      const project = {id:data.id};
      for (const field of ['title','client','team','services','date']) project[field] = str(data[field]);
      project.indexDescription = str(data.indexDescription ?? data.description);
      await env.DB.prepare('INSERT INTO cases VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').bind(project.id,JSON.stringify(project)).run();
      return Response.json(project);
    }
    if (path === '/api/admin/settings') {
      if (!bounded(data.gap,0,96) || typeof data.dense !== 'boolean') return error('Invalid grid settings.');
      for (const type of types) {
        const pattern = data.patterns?.[type];
        if (!Array.isArray(pattern) || pattern.length !== 3 || !bounded(pattern[0],1,12) ||
            !bounded(pattern[1],0,99) || !bounded(pattern[2],1,12)) return error('Invalid grid pattern.');
      }
      await env.DB.prepare('INSERT INTO settings VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').bind(JSON.stringify(data)).run();
      return Response.json(data);
    }
  }
  if (path.startsWith('/api/') || path.startsWith('/catalog-worker/')) return error('Not found.',404);
  if (/^\/catalog\/(?:assets\/|(?:local|figma)\.json$)/.test(path) && !await isEditor(request, env)) {
    return error('Sign in required.',401);
  }
  if (path === '/' || path === '/index.html') {
    const page = await env.ASSETS.fetch(new Request(url.origin + '/index.html', request));
    return new HTMLRewriter().on('head', {
      element(head) { head.prepend('<meta name="catalog-api" content="/">', {html:true}); },
    }).transform(page);
  }
  return env.ASSETS.fetch(request);
}

export default {
  async scheduled(event, env) { await sync(env); },
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    const publicRoute = new URL(request.url).pathname === '/api/catalog' || new URL(request.url).pathname.startsWith('/media/');
    let response;
    try {
      response = await handle(request, env, ctx);
    } catch (cause) {
      console.error(cause);
      response = error('The catalog service could not complete the request.', 500);
    }
    if (publicRoute && origin && origin === env.PUBLIC_ORIGIN) {
      response = new Response(response.body, response);
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.append('Vary', 'Origin');
    }
    return response;
  },
};
