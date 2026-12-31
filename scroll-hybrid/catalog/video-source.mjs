// WebKit on Apple devices decodes transparent video through HEVC.
export function videoSource(file, source = file.webSrc || file.src) {
  if (!file.alpha || !source) return source;
  const apple = /Apple/.test(navigator.vendor) || /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!apple || !document.createElement('video').canPlayType('video/mp4; codecs="hvc1"')) return source;
  return source + '?format=hevc';
}
