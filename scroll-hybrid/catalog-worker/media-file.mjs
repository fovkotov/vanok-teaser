import { DurableObject } from 'cloudflare:workers';
import { UPLOAD_PART_BYTES } from '../catalog/upload-protocol.mjs';

export class IndexMediaFile extends DurableObject {
  async fetch(request) {
    const {pathname, searchParams} = new URL(request.url);
    const storage = this.ctx.storage;
    if (pathname === '/initialize' && request.method === 'POST') {
      const {size, contentType} = await request.json();
      if (await storage.get('info')) return new Response(null, {status:409});
      await storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
      await storage.put('info', {size, contentType, received:0});
      return new Response(null, {status:201});
    }
    if (pathname === '/chunk' && request.method === 'PUT') {
      const length = Number(request.headers.get('Content-Length'));
      const offset = Number(searchParams.get('offset'));
      if (!Number.isSafeInteger(offset) || offset < 0 || offset % UPLOAD_PART_BYTES ||
          !Number.isInteger(length) || length < 1 || length > UPLOAD_PART_BYTES) {
        return new Response(null, {status:400});
      }
      const bytes = await request.arrayBuffer();
      const info = await storage.get('info');
      if (!info) return new Response(null, {status:404});
      const chunkLength = Math.min(UPLOAD_PART_BYTES, info.size - offset);
      if (bytes.byteLength !== length || length !== chunkLength) return new Response(null, {status:400});
      if (offset > info.received) return new Response(null, {status:409});
      if (offset === info.received) {
        info.received += length;
        await storage.put({['part:' + offset]:bytes, info});
        if (info.received === info.size) await storage.deleteAlarm();
      }
      return Response.json({received:info.received});
    }
    if (pathname === '/cancel' && request.method === 'DELETE') {
      const info = await storage.get('info');
      if (info && info.received !== info.size) {
        await storage.deleteAll();
        await storage.deleteAlarm();
      }
      return new Response(null, {status:204});
    }
    if (pathname !== '/object' || !['GET','HEAD'].includes(request.method)) {
      return new Response(null, {status:404});
    }

    const info = await storage.get('info');
    if (!info || info.received !== info.size) return new Response(null, {status:404});
    const {size, contentType} = info;
    const headers = new Headers({
      'Content-Type':contentType,
      'Accept-Ranges':'bytes',
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
    });
    let cursor = 0;
    let end = size - 1;
    let status = 200;
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
    if (match && (match[1] || match[2])) {
      cursor = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
      if (cursor >= size || end < cursor) {
        headers.set('Content-Range', 'bytes */' + size);
        return new Response(null, {status:416, headers});
      }
      headers.set('Content-Range', `bytes ${cursor}-${end}/${size}`);
      status = 206;
    }
    headers.set('Content-Length', String(end - cursor + 1));
    if (request.method === 'HEAD') return new Response(null, {status, headers});
    const body = new ReadableStream({
      async pull(controller) {
        const offset = Math.floor(cursor / UPLOAD_PART_BYTES) * UPLOAD_PART_BYTES;
        const part = await storage.get('part:' + offset);
        if (!part) throw new Error('Missing media part.');
        const length = Math.min(part.byteLength - (cursor - offset), end - cursor + 1);
        controller.enqueue(new Uint8Array(part, cursor - offset, length));
        cursor += length;
        if (cursor > end) controller.close();
      },
    });
    return new Response(body, {status, headers});
  }

  async alarm() {
    const info = await this.ctx.storage.get('info');
    if (info && info.received !== info.size) await this.ctx.storage.deleteAll();
  }
}
