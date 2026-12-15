const projections = new WeakMap();

// Bind a hit to the nearest sampled point of the projected SVG contour.
export function boardPin(path, local) {
  const projection = projections.get(path);
  if (!projection) return;
  let nearest, distance = Infinity;
  for (const contour of projection.contours) {
    for (const point of contour) {
      const [x,y] = projection.project(point);
      const d = (x-local.x)**2 + (y-local.y)**2;
      if (d < distance) {
        nearest = point;
        distance = d;
      }
    }
  }
  if (!nearest) return;
  const [x0,y0] = projection.project(nearest);
  return () => {
    const [x,y] = projections.get(path).project(nearest);
    return new DOMPoint(x+local.x-x0,y+local.y-y0).matrixTransform(path.getScreenCTM());
  };
}

const svgNamespace = 'http://www.w3.org/2000/svg';
const degrees = Math.PI / 180;

// Projection and initial pose from the darts sphere-svg project.
const initialLongitude = (-155.220962 + 90) * degrees + 0.696445668 * 2 * Math.PI;
const latitude = 8.765646 * degrees;
const patch = 0.78 * 0.85;
const tilt = 47 * degrees;
const yaw = 25 * degrees;
const roll = 95 * degrees;
const sinLatitude = Math.sin(latitude);
const cosLatitude = Math.cos(latitude);
const sinYaw = Math.sin(yaw);
const cosYaw = Math.cos(yaw);
const sinRoll = Math.sin(roll);
const cosRoll = Math.cos(roll);

function sample(path) {
  const length = path.getTotalLength();
  const segments = Math.max(12, Math.ceil(length / 1.35));
  return Array.from({length: segments}, (_, index) => {
    const {x, y} = path.getPointAtLength(index * length / segments);
    return {x, y};
  });
}

function spherePoint(x, y) {
  const lat = -y * patch * Math.PI / 2;
  const lon = x * patch * Math.PI;
  const y0 = Math.sin(lat);
  const z0 = Math.cos(lat) * Math.cos(lon);
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: y0 * cosLatitude - z0 * sinLatitude,
    z: y0 * sinLatitude + z0 * cosLatitude,
  };
}

function projector(longitude, tiltOffset) {
  const sinLongitude = Math.sin(longitude);
  const cosLongitude = Math.cos(longitude);
  const sinTilt = Math.sin(tilt + tiltOffset);
  const cosTilt = Math.cos(tilt + tiltOffset);
  const bulgeExponent = (1 / 1.1 - 1) / 2;
  return point => {
    const x0 = point.z * sinLongitude + point.x * cosLongitude;
    const z0 = point.z * cosLongitude - point.x * sinLongitude;
    const y1 = point.y * cosTilt - z0 * sinTilt;
    const z1 = point.y * sinTilt + z0 * cosTilt;
    const x1 = z1 * sinYaw + x0 * cosYaw;
    const x = x1 * cosRoll - y1 * sinRoll;
    const y = x1 * sinRoll + y1 * cosRoll;
    const r2 = x * x + y * y;
    const scale = r2 ? 59 * r2 ** bulgeExponent : 59;
    return [x * scale, -y * scale];
  };
}

export async function mountDarts(host, scroller) {
  const url = new URL('./assets/darts.svg', import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Darts artwork unavailable');
  const source = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const geometry = document.createElementNS(svgNamespace, 'path');
  const board = host.querySelector('.index-darts-board');
  const bull = board.querySelector('.index-darts-bull');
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
  for (const entry of paths) {
    entry.contours = entry.contours.map(contour => contour.map(point =>
      spherePoint((point.x - centerX) / radius, (point.y - centerY) / radius)));
  }
  const center = spherePoint(0, 0);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let scrollHeight = Math.max(scroller.clientHeight, 1);
  let frame;
  let lastLongitude;
  let lastTilt;
  let longitudeOffset = 0;
  let tiltOffset = 0;
  let drag;

  function alignMobileBoard() {
    if (!host.closest('.index-services-dialog[open]')) return;
    const frame = host.getBoundingClientRect();
    const artwork = board.getBoundingClientRect();
    host.style.setProperty('--dart-board-x', `${frame.left - artwork.left}px`);
    host.style.setProperty('--dart-board-y', `${frame.bottom - artwork.bottom}px`);
  }

  function paint() {
    frame = undefined;
    const turn = reducedMotion.matches ? 0 : (scroller.scrollTop / (2 * scrollHeight)) % 1;
    const longitude = initialLongitude + turn * 2 * Math.PI + longitudeOffset;
    if (longitude === lastLongitude && tiltOffset === lastTilt) {
      alignMobileBoard();
      return;
    }
    lastLongitude = longitude;
    lastTilt = tiltOffset;
    const project = projector(longitude, tiltOffset);
    for (const {path, contours} of paths) {
      projections.set(path, {contours, project});
      const shape = contours.map(contour => 'M' + contour.map(point => {
        const [x, y] = project(point);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join('L') + 'Z').join(' ');
      path.setAttribute('d', shape);
    }
    const [x, y] = project(center);
    bull.setAttribute('cx', x);
    bull.setAttribute('cy', y);
    alignMobileBoard();
    host.dispatchEvent(new Event('boardrotate'));
  }
  function queuePaint() {
    if (host.closest('dialog:not([open])')) return;
    frame ??= requestAnimationFrame(paint);
  }
  const dialog = host.closest('dialog');
  scroller.addEventListener('scroll', () => {
    if (dialog && !dialog.open && dialog.contains(host)) return;
    queuePaint();
  }, {passive: true});
  host.addEventListener('refresh-darts', queuePaint);
  new ResizeObserver(() => {
    scrollHeight = Math.max(scroller.clientHeight, 1);
    queuePaint();
  }).observe(scroller);
  reducedMotion.addEventListener('change', queuePaint);
  host.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    const width = Math.max(host.getBoundingClientRect().width, 1);
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, radiansPerPixel: Math.PI / width};
    host.setPointerCapture(event.pointerId);
  });
  host.addEventListener('dragstart', event => event.preventDefault());
  host.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    longitudeOffset += (event.clientX - drag.x) * drag.radiansPerPixel;
    tiltOffset += (event.clientY - drag.y) * drag.radiansPerPixel;
    drag.x = event.clientX;
    drag.y = event.clientY;
    queuePaint();
  });
  host.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = undefined;
  });
  host.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') longitudeOffset -= .15;
    if (event.key === 'ArrowRight') longitudeOffset += .15;
    if (event.key === 'ArrowUp') tiltOffset -= .15;
    if (event.key === 'ArrowDown') tiltOffset += .15;
    queuePaint();
  });
  paint();
  host.querySelector('.index-darts-fallback').remove();
}
