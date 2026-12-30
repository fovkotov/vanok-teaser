import { LEGACY_UPLOAD_LIMIT } from '../catalog/upload-protocol.mjs';

export const MAX_UPLOAD_BYTES = LEGACY_UPLOAD_LIMIT;

export function largeMediaObject(env, key) {
  return env.MEDIA_FILES.getByName(key);
}

export async function storedMediaMetadata(env, key) {
  const object = await env.MEDIA_R2.head(key);
  if (object) return {size:object.size, contentType:object.httpMetadata.contentType};
  if (!key.startsWith('file-')) return mediaMetadata(env.MEDIA, key);
  const response = await largeMediaObject(env, key).fetch('https://media.internal/object', {method:'HEAD'});
  return response.ok ? {
    size:Number(response.headers.get('Content-Length')),
    contentType:response.headers.get('Content-Type'),
  } : null;
}

export async function storedMediaResponse(env, key, request) {
  const range = request.headers.get('Range');
  const head = request.method === 'HEAD';
  const object = head || range ? await env.MEDIA_R2.head(key) : await env.MEDIA_R2.get(key);
  let response;
  if (object) {
    response = await mediaResponse(object.size, object.httpMetadata.contentType, range, head,
      async (offset, length) => {
        if (object.body) return object.body;
        const data = await env.MEDIA_R2.get(key, {range:{offset,length}});
        if (!data) throw new Error('Missing media object');
        return data.body;
      });
  } else if (key.startsWith('file-')) {
    response = await largeMediaObject(env, key).fetch('https://media.internal/object', {
      method:request.method, headers:range ? {Range:range} : {},
    });
  } else {
    response = await readMedia(env.MEDIA, key, range, head);
  }
  if (response?.headers.get('Content-Type') !== 'image/svg+xml') return response;
  const svg = new Response(response.body, response);
  svg.headers.set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:");
  return svg;
}

export async function putMedia(env, key, bytes, contentType) {
  await env.MEDIA_R2.put(key, bytes, {httpMetadata:{contentType}});
}

export async function uploadMedia(env, file) {
  const key = crypto.randomUUID();
  await putMedia(env, key, await file.arrayBuffer(), file.type);
  return key;
}

export async function mediaMetadata(namespace, key) {
  const {metadata, value} = await namespace.getWithMetadata(key, 'stream');
  await value?.cancel();
  return metadata;
}

async function mediaResponse(size, contentType, range, head, bodyFor) {
  const headers = new Headers({
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  });
  const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!match || (!match[1] && !match[2])) {
    headers.set('Content-Length', String(size));
    return new Response(head ? null : await bodyFor(0, size), {headers});
  }

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || end < start) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, {status: 416, headers});
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  const body = head ? null : await bodyFor(start, end - start + 1);
  return new Response(body, {status:206, headers});
}

export async function readMedia(namespace, key, range, head) {
  const {metadata, value} = await namespace.getWithMetadata(key, 'stream');
  if (!metadata || !value) {
    await value?.cancel();
    return null;
  }
  const response = await mediaResponse(metadata.size, metadata.contentType, range, head,
    (start, length) => length === metadata.size ? value : sliceStream(value, start, start + length - 1));
  if (!response.body) await value.cancel();
  return response;
}

function sliceStream(value, start, end) {
  // KV streams start at byte zero. Stop reading as soon as the requested range ends.
  const reader = value.getReader();
  let offset = 0;
  return new ReadableStream({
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
}
