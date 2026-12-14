const svgNamespace = 'http://www.w3.org/2000/svg';
const degrees = Math.PI / 180;

// Projection and initial pose from the darts sphere-svg project.
const initialLongitude = (-155.220962 + 90) * degrees + 0.696445668 * 2 * Math.PI;
const latitude = 8.765646 * degrees;
const patch = 0.78 * 0.85;
const tilt = 47 * degrees;
const yaw = 25 * degrees;
const roll = 95 * degrees;

function sample(path) {
  const length = path.getTotalLength();
  const segments = Math.max(12, Math.ceil(length / 1.35));
  return Array.from({length: segments}, (_, index) => {
    const {x, y} = path.getPointAtLength(index * length / segments);
    return {x, y};
  });
}

function axisRotation(x, y, angle) {
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
}

function project(point, longitude) {
  const lat = -point.y * patch * Math.PI / 2;
  const lon = point.x * patch * Math.PI;
  let x = Math.cos(lat) * Math.sin(lon);
  let y = Math.sin(lat);
  let z = Math.cos(lat) * Math.cos(lon);
  [y, z] = axisRotation(y, z, latitude);
  [z, x] = axisRotation(z, x, longitude);
  [y, z] = axisRotation(y, z, tilt);
  [z, x] = axisRotation(z, x, yaw);
  [x, y] = axisRotation(x, y, roll);
  const radius = Math.hypot(x, y);
  const scale = radius ? Math.pow(radius, 1 / 1.1) / radius : 1;
  return [x * scale * 59, -y * scale * 59];
}

export async function mountDarts(host, scroller) {
  const url = new URL('./assets/darts.svg', import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Darts artwork unavailable');
  const source = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const geometry = document.createElementNS(svgNamespace, 'path');
  const board = host.querySelector('.index-darts-board');
  const paths = [...source.querySelectorAll('path')].map(original => {
    const contours = original.getAttribute('d').match(/M[^M]+/g).map(contour => {
      geometry.setAttribute('d', contour);
      return sample(geometry);
    });
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('fill-rule', original.getAttribute('fill-rule') || 'nonzero');
    board.append(path);
    return {path, contours};
  });
  const points = paths.flatMap(({contours}) => contours.flat());
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const centerX = (bounds[0] + bounds[2]) / 2;
  const centerY = (bounds[1] + bounds[3]) / 2;
  const radius = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]) / 2;
  for (const {contours} of paths) {
    for (const contour of contours) {
      for (const point of contour) {
        point.x = (point.x - centerX) / radius;
        point.y = (point.y - centerY) / radius;
      }
    }
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  let lastLongitude;
  function paint() {
    frame = undefined;
    const turn = reducedMotion.matches ? 0 : (scroller.scrollTop / Math.max(scroller.clientHeight, 1)) % 1;
    const longitude = initialLongitude + turn * 2 * Math.PI;
    if (longitude === lastLongitude) return;
    lastLongitude = longitude;
    for (const {path, contours} of paths) {
      const shape = contours.map(contour => 'M' + contour.map(point =>
        project(point, longitude).map(value => value.toFixed(2)).join(',')).join('L') + 'Z').join(' ');
      path.setAttribute('d', shape);
    }
  }
  function queuePaint() {
    frame ??= requestAnimationFrame(paint);
  }
  scroller.addEventListener('scroll', queuePaint, {passive: true});
  reducedMotion.addEventListener('change', queuePaint);
  paint();
  host.querySelector('.index-darts-fallback').remove();
}
