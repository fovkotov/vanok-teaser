// Derive a poster locally. Originals and animated artwork stay intact.
export async function makePreviews(file, kind) {
  if (!['image', 'video'].includes(kind) || /svg|gif/.test(file.type)) return;

  const url = URL.createObjectURL(file);
  const media = document.createElement(kind === 'image' ? 'img' : 'video');
  let timer;
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Preview timed out')), 8000);
      media.onerror = () => reject(new Error('Could not decode preview'));
      if (kind === 'video') {
        media.muted = media.playsInline = true;
        media.preload = 'auto';
        media.onloadeddata = resolve;
      } else media.onload = resolve;
      media.src = url;
    });
    const w = media.videoWidth || media.naturalWidth;
    const h = media.videoHeight || media.naturalHeight;
    if (!w || !h) return;
    const variants = {width:w, height:h};
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    for (const [field,width,height,quality] of [
      ['preview',800,1200,.92], ['small',240,480,.9], ['display',1600,2400,.96],
    ]) {
      const scale = Math.min(1, width / w, height / h);
      if (field === 'display' && (kind === 'video' || scale >= .9)) continue;
      if (field === 'small' && scale === 1) continue;
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      context.imageSmoothingQuality = 'high';
      context.drawImage(media, 0, 0, canvas.width, canvas.height);
      let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
      // Canvas without WebP encoding returns PNG. Keep alpha intact.
      if (blob?.type === 'image/png') {
        const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
        let opaque = true;
        for (let i=3;i<pixels.length;i+=4) if (pixels[i] !== 255) { opaque=false; break; }
        if (opaque) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', Math.max(.94,quality)));
      }
      if (!blob || !['image/webp','image/png','image/jpeg'].includes(blob.type) || (kind === 'image' && blob.size >= file.size)) continue;
      if (field === 'small' && blob.size >= variants.preview?.size) continue;
      variants[field] = new File([blob], field + '.' + blob.type.slice(6), {type:blob.type});
    }
    return variants;
  } finally {
    clearTimeout(timer);
    media.removeAttribute('src');
    if (kind === 'video') media.load();
    URL.revokeObjectURL(url);
  }
}
