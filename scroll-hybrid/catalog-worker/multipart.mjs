import { UPLOAD_PART_BYTES } from '../catalog/upload-protocol.mjs';

// Keep the existing 4 MiB client protocol. R2 requires at least 5 MiB
// per non-final part, so pair the chunks, staging at most one in R2.
const partBytes = 2 * UPLOAD_PART_BYTES;
const stagingKey = key => 'pending/' + key;

export async function beginUpload(bucket, key, size, contentType) {
  const {uploadId} = await bucket.createMultipartUpload(key, {httpMetadata:{contentType}});
  return {key, size, contentType, received:0, uploadId, parts:[]};
}

// Called serially by the upload's Durable Object. A retry writes the same
// part number until the returned progress is durably recorded.
export async function appendChunk(bucket, info, bytes) {
  const {key, size, contentType, received, uploadId, parts} = info;
  const next = received + bytes.byteLength;
  const final = next === size;
  const staging = stagingKey(key);
  if (!final && received % partBytes === 0) {
    await bucket.put(staging, bytes);
    return {...info, received:next};
  }
  // Completion may have succeeded before a timeout or interrupted state write.
  if (!final || (await bucket.head(key))?.size !== size) {
    const upload = bucket.resumeMultipartUpload(key, uploadId);
    let data = bytes;
    if (received % partBytes) {
      const first = await bucket.get(staging);
      if (first?.size !== UPLOAD_PART_BYTES) throw new Error('Missing staged chunk');
      data = new Uint8Array(UPLOAD_PART_BYTES + bytes.byteLength);
      data.set(new Uint8Array(await first.arrayBuffer()));
      data.set(new Uint8Array(bytes), UPLOAD_PART_BYTES);
    }
    const part = await upload.uploadPart(parts.length + 1, data);
    const updated = [...parts, part];
    if (!final) return {...info, received:next, parts:updated};
    await upload.complete(updated);
  }
  await bucket.delete(staging);
  return {key, size, contentType, received:size};
}

export async function cancelUpload(bucket, info) {
  await bucket.delete(stagingKey(info.key));
  if (!(await bucket.head(info.key))) {
    await bucket.resumeMultipartUpload(info.key, info.uploadId).abort();
  }
}
