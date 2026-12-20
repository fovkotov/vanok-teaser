import { LEGACY_UPLOAD_LIMIT } from '../catalog/upload-protocol.mjs';

export const MAX_UPLOAD_BYTES = LEGACY_UPLOAD_LIMIT;

export function largeMediaObject(env, key) {
  return env.MEDIA_FILES.getByName(key);
}

export async function storedMediaMetadata(env, key) {
  if (!key.startsWith('file-')) return mediaMetadata(env.MEDIA, key);
  const response = await largeMediaObject(env, key).fetch('https://media.internal/object', {method:'HEAD'});
  return response.ok ? {
    size:Number(response.headers.get('Content-Length')),
    contentType:response.headers.get('Content-Type'),
  } : null;
}

export async function storedMediaResponse(env, key, request) {
  const range = request.headers.get('Range');
  const response = key.startsWith('file-')
    ? await largeMediaObject(env, key).fetch('https://media.internal/object', {
      method:request.method,
      headers:range ? {Range:range} : {},
    })
    : await readMedia(env.MEDIA, key, range, request.method === 'HEAD');
  if (response?.headers.get('Content-Type') !== 'image/svg+xml') return response;
  const svg = new Response(response.body, response);
  svg.headers.set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:");
  return svg;
}

export async function uploadMedia(namespace, file) {
  const key = crypto.randomUUID();
  await namespace.put(key, await file.arrayBuffer(), {
    metadata: {size: file.size, contentType: file.type},
  });
  return key;
}

export async function mediaMetadata(namespace, key) {
  const {metadata, value} = await namespace.getWithMetadata(key, 'stream');
  await value?.cancel();
  return metadata;
}

export async function readMedia(namespace, key, range, head) {
  const {metadata, value} = await namespace.getWithMetadata(key, 'stream');
  if (!metadata || !value) return null;

  const {size, contentType} = metadata;
  const headers = new Headers({
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  });
  const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!match || (!match[1] && !match[2])) {
    headers.set('Content-Length', String(size));
    if (head) await value.cancel();
    return new Response(head ? null : value, {headers});
  }

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || end < start) {
    await value.cancel();
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, {status: 416, headers});
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  if (head) {
    await value.cancel();
    return new Response(null, {status: 206, headers});
  }
  // KV streams start at byte zero. Stop reading as soon as the requested range ends.
  const reader = value.getReader();
  let offset = 0;
  const body = new ReadableStream({
    async pull(controller) {
      while (offset <= end) {
        const part = await reader.read();
        if (part.done) throw new Error('Incomplete media range');
        const base = offset;
        offset += part.value.byteLength;
        if (offset <= start) continue;
        controller.enqueue(part.value.slice(Math.max(0, start - base), end + 1 - base));
        if (offset > end) {
          controller.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel(reason) { return reader.cancel(reason); },
  });
  return new Response(body, {status:206, headers});
}
