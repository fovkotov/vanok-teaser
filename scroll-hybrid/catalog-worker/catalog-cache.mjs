// D1 triggers move every edge to a new key in the same transaction as the edit.
// Never use an expired revision to serve a removed work.
const builds = new Map();

export async function publishedCatalog(request, env, build, ctx) {
  const origin = new URL(request.url).origin;
  let revision;
  try {
    revision = (await env.DB.prepare('SELECT revision FROM catalog_revision WHERE id=1').first())?.revision;
  } catch (error) {
    // Older databases remain usable during the schema rollout.
    if (!String(error).includes('no such table: catalog_revision')) throw error;
  }
  const headers = {'Content-Type':'application/json', 'Cache-Control':'private, no-cache'};
  if (!revision) return Response.json(await build(), {headers});
  const tag = 'W/"catalog-20-' + revision + '"';
  headers.ETag = tag;
  if (request.headers.get('If-None-Match') === tag) return new Response(null, {status:304, headers});
  const key = origin + '/api/catalog?version=20-' + revision;
  const cache = globalThis.caches?.default;
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) return new Response(cached.body, {headers});
  if (!builds.has(key)) {
    const job = Promise.resolve().then(build).then(data => {
      const body = JSON.stringify(data);
      if (cache && ctx) ctx.waitUntil(cache.put(key, new Response(body, {
        headers:{'Cache-Control':'public, max-age=86400', 'Content-Type':'application/json'},
      })).catch(error => console.warn('Catalog cache unavailable', error)));
      return body;
    }).finally(() => builds.delete(key));
    builds.set(key, job);
  }
  return new Response(await builds.get(key), {headers});
}
