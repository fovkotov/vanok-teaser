const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const maximumOptimizationBytes = 32 * 1024 * 1024;

function idatChunk(data) {
  const chunk = new Uint8Array(data.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([73, 68, 65, 84], 4);
  chunk.set(data, 8);
  let crc = 0xffffffff;
  for (const byte of chunk.subarray(4, -4)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  view.setUint32(chunk.length - 4, crc ^ 0xffffffff);
  return chunk;
}

export async function optimizePng(file) {
  if (file.size > maximumOptimizationBytes || typeof CompressionStream !== 'function') return file;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!pngSignature.every((byte, index) => byte === bytes[index])) return file;
  const view = new DataView(bytes.buffer);
  const chunks = [];
  let start, end;
  let closed = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset);
    const next = offset + length + 12;
    if (next > bytes.length) return file;
    if (view.getUint32(offset + 4) === 0x49444154) {
      if (closed) return file;
      start ??= offset;
      end = next;
      chunks.push(file.slice(offset + 8, offset + 8 + length));
    } else if (start !== undefined) closed = true;
    offset = next;
  }
  if (start === undefined) return file;
  const compressed = new Blob(chunks).stream()
    .pipeThrough(new DecompressionStream('deflate'))
    .pipeThrough(new CompressionStream('deflate'));
  const packed = new Uint8Array(await new Response(compressed).arrayBuffer());
  if (packed.length + 12 >= end - start) return file;
  return new File([file.slice(0, start), idatChunk(packed), file.slice(end)], file.name, {type:'image/png'});
}
