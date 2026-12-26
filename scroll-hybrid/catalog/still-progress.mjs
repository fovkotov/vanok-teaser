// Download once. Keep the preview in place until the decoded image can replace it.
export function loadStill(img, url, original, media, ratio, signal) {
  const bar = document.createElement('span');
  bar.className = 'index-viewer-status';
  bar.dataset.state = 'loading';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', 'Loading image');
  media.append(bar);
  function align() {
    const {clientWidth:w, clientHeight:h} = media;
    bar.style.width = (ratio ? Math.min(w, h * ratio) : w) + 'px';
    bar.style.bottom = (ratio ? Math.max(0, (h - w / ratio) / 2 - 2) : 0) + 'px';
  }
  const observer = new ResizeObserver(align);
  observer.observe(media);
  align();
  function progress(fraction) {
    bar.style.setProperty('--buffered', fraction);
    bar.setAttribute('aria-valuenow', Math.floor(fraction * 100));
  }
  progress(0);
  bar.style.setProperty('--buffered', '0');
  bar.style.borderLeft = '2px solid #0a1ae9';
  const xhr = new XMLHttpRequest();
  let objectURL;
  function clean() {
    observer.disconnect();
    bar.remove();
    if (objectURL) URL.revokeObjectURL(objectURL);
    signal.removeEventListener('abort', cancel);
  }
  function cancel() {
    xhr.abort();
    clean();
  }
  signal.addEventListener('abort', cancel, {once:true});
  async function display(src) {
    if (signal.aborted) return false;
    img.src = src;
    try {
      await img.decode();
      if (signal.aborted) return false;
      ratio ||= img.naturalWidth / img.naturalHeight;
      align();
      progress(1);
      setTimeout(clean, 190);
      return true;
    } catch {
      clean();
      return false;
    }
  }
  return new Promise(resolve => {
    const fallback = () => resolve(display(original));
    xhr.open('GET', url);
    xhr.responseType = 'blob';
    xhr.onprogress = e => {
      if (e.lengthComputable && e.total) progress(Math.min(.99, e.loaded / e.total));
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300 || !xhr.response.size) return fallback();
      objectURL = URL.createObjectURL(xhr.response);
      resolve(display(objectURL));
    };
    xhr.onerror = xhr.ontimeout = fallback;
    xhr.onabort = () => resolve(false);
    xhr.send();
  });
}
