const svgNamespace = 'http://www.w3.org/2000/svg';
const dartShape = 'M0 0 -12 -3 -10 -1 -26 -1 -32 -5 -29 0 -32 5 -26 1 -10 1 -12 3Z';
const textTargets = '.index-filters a, .index-list-nav a, .index-bio, .index-back, .index-scale span, .index-grid a > span:not(.index-image)';
const textHitRadius = 5;
const maskSize = 2 * textHitRadius + 1;
const maskCenter = textHitRadius + .5;

function contains(rect, point, margin = 0) {
  return point.x >= rect.left - margin && point.x < rect.right + margin &&
    point.y >= rect.top - margin && point.y < rect.bottom + margin;
}

function textLine(node, point) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const rects = [...range.getClientRects()];
  const line = rects.find(rect => contains(rect, point)) ?? rects.find(rect => contains(rect, point, textHitRadius));
  if (!line) return null;
  if (rects.length === 1) return range;

  // Find the wrapped line at the point without treating a line's box as ink.
  let start = -1;
  let end = -1;
  for (let i = 0; i < node.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    if (Math.abs(range.getBoundingClientRect().top - line.top) > .5) continue;
    if (start < 0) start = i;
    end = i + 1;
  }
  if (start < 0) return null;
  range.setStart(node, start);
  range.setEnd(node, end);
  return range;
}

function findTextHit(page, point, pixel) {
  let closest;
  let nearestDistance = textHitRadius ** 2 + 1;
  for (const element of page.querySelectorAll(textTargets)) {
    if (!contains(element.getBoundingClientRect(), point, textHitRadius)) continue;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const style = getComputedStyle(node.parentElement);
      if (style.visibility !== 'visible') continue;
      const line = textLine(node, point);
      if (!line) continue;
      const rect = line.getBoundingClientRect();
      const text = line.toString();
      pixel.clearRect(0, 0, maskSize, maskSize);
      pixel.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const metrics = pixel.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * .85;
      const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * .2;
      const baseline = (rect.height + ascent - descent) / 2;
      pixel.fillText(text, rect.left - point.x + maskCenter, rect.top - point.y + baseline + maskCenter);
      const {data} = pixel.getImageData(0, 0, maskSize, maskSize);
      for (let y = 0; y < maskSize; y++) {
        for (let x = 0; x < maskSize; x++) {
          if (data[(y * maskSize + x) * 4 + 3] < 100) continue;
          const dx = x - textHitRadius;
          const dy = y - textHitRadius;
          const distance = dx * dx + dy * dy;
          if (distance > textHitRadius ** 2 || distance >= nearestDistance) continue;
          nearestDistance = distance;
          closest = {anchor: element, bounds: () => line.getBoundingClientRect(),
            position: {x: point.x + dx, y: point.y + dy}};
        }
      }
    }
  }
  return closest;
}

function mediaHit(media, point, pixel) {
  const rect = media.getBoundingClientRect();
  const width = media.naturalWidth || media.videoWidth || (media instanceof HTMLCanvasElement ? media.width : 0);
  const height = media.naturalHeight || media.videoHeight || (media instanceof HTMLCanvasElement ? media.height : 0);
  if (!width || !height) return Boolean(media.poster) && contains(rect, point);
  const scale = Math.min(rect.width / width, rect.height / height);
  const left = rect.left + (rect.width - width * scale) / 2;
  const top = rect.top + (rect.height - height * scale) / 2;
  if (point.x < left || point.x >= left + width * scale ||
      point.y < top || point.y >= top + height * scale) return false;
  if (media instanceof HTMLVideoElement && media.readyState < 2) return Boolean(media.poster);
  pixel.clearRect(0, 0, 3, 3);
  pixel.drawImage(media, left - point.x + 1.5, top - point.y + 1.5, width * scale, height * scale);
  try {
    return pixel.getImageData(1, 1, 1, 1).data[3] > 100;
  } catch {
    // A cross-origin image can still be hit within its visible bounds.
    pixel.canvas.width = maskSize;
    return true;
  }
}

function path(parent, className) {
  const shape = document.createElementNS(svgNamespace, 'path');
  shape.setAttribute('class', className);
  parent.append(shape);
  return shape;
}

function trajectory(origin, pull) {
  const dx = pull.x * 12;
  const dy = pull.y * 12;
  const distance = Math.hypot(dx, dy);
  const drop = Math.min(115, distance * .17);
  let end = 1;
  const point = t => ({x: origin.x + dx * t, y: origin.y + dy * t + drop * t ** 2});
  const visible = ({x, y}) => x >= 2 && x <= innerWidth - 2 && y >= 2 && y <= innerHeight - 2;
  for (let step = 1; step <= 40; step++) {
    if (visible(point(step / 40))) continue;
    let low = (step - 1) / 40;
    let high = step / 40;
    for (let i = 0; i < 10; i++) {
      const mid = (low + high) / 2;
      if (visible(point(mid))) low = mid;
      else high = mid;
    }
    end = low;
    break;
  }
  return {
    end, distance, point,
    angle: t => Math.atan2(dy + 2 * drop * t, dx) * 180 / Math.PI,
  };
}

export function mountDartThrow(page, button) {
  const layer = document.createElementNS(svgNamespace, 'svg');
  layer.setAttribute('class', 'index-dart-flight');
  layer.setAttribute('aria-hidden', 'true');
  page.append(layer);
  const guide = path(layer, 'index-dart-guide');
  const aimPoint = document.createElementNS(svgNamespace, 'circle');
  aimPoint.setAttribute('class', 'index-dart-aim-point');
  aimPoint.setAttribute('r', '2');
  aimPoint.style.display = 'none';
  layer.append(aimPoint);
  const projectile = path(layer, 'index-dart-projectile');
  projectile.setAttribute('d', dartShape);
  projectile.style.display = 'none';
  const status = document.createElement('span');
  status.className = 'index-dart-status';
  status.setAttribute('role', 'status');
  button.after(status);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mask = document.createElement('canvas');
  mask.width = mask.height = maskSize;
  const pixel = mask.getContext('2d', {willReadFrequently: true});
  const pins = [];
  let drag;
  let flightFrame;
  let pinFrame;
  let keyboardPull;

  function center(element) {
    const {x, y, width, height} = element.getBoundingClientRect();
    return {x: x + width / 2, y: y + height / 2};
  }

  function place(shape, point, angle) {
    shape.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle})`);
  }

  function clearGuide() {
    guide.removeAttribute('d');
    aimPoint.style.display = 'none';
  }

  function showGuide(flight) {
    if (flight.distance < 36) {
      clearGuide();
      return;
    }
    const start = flight.point(0);
    const middle = flight.point(flight.end / 2);
    const end = flight.point(flight.end);
    const control = {x: 2 * middle.x - (start.x + end.x) / 2, y: 2 * middle.y - (start.y + end.y) / 2};
    guide.setAttribute('d', `M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}`);
    aimPoint.setAttribute('cx', end.x);
    aimPoint.setAttribute('cy', end.y);
    aimPoint.style.display = '';
  }

  function updatePins() {
    pinFrame = undefined;
    for (const {shape, angle, anchor, bounds, x, y} of pins) {
      if (!anchor.isConnected) {
        shape.style.display = 'none';
        continue;
      }
      const rect = bounds();
      const position = {x: rect.x + x * rect.width, y: rect.y + y * rect.height};
      const clipped = anchor.closest('.index-content')?.getBoundingClientRect();
      shape.style.display = clipped && (position.y < clipped.top || position.y > clipped.bottom) ? 'none' : '';
      place(shape, position, angle);
    }
  }

  function land(point, angle) {
    const target = document.elementFromPoint(point.x, point.y);
    const dartboard = target?.closest('.index-darts');
    const bull = dartboard?.querySelector('.index-darts-bull');
    const hit = bull?.getBoundingClientRect();
    const bullseye = hit && Math.hypot(point.x - hit.x - hit.width / 2, point.y - hit.y - hit.height / 2) <= hit.width / 2;
    let targetHit;
    if (bullseye || (dartboard && target.closest('.index-darts-board path, .index-darts-fallback'))) {
      targetHit = {anchor: dartboard};
    } else if (pixel) {
      targetHit = findTextHit(page, point, pixel);
      const media = target?.closest('.index-grid :is(img, video, canvas), .index-category-preview :is(img, video), .index-theme img');
      if (!targetHit && media && mediaHit(media, point, pixel)) {
        targetHit = {anchor: media.closest('.index-grid a, .index-theme') || media};
      }
    }
    if (!targetHit) return;
    const {anchor, bounds = () => anchor.getBoundingClientRect(), position = point} = targetHit;
    const rect = bounds();
    const shape = path(layer, 'index-dart-pin');
    shape.setAttribute('d', dartShape);
    shape.toggleAttribute('data-bullseye', Boolean(bullseye));
    status.textContent = bullseye ? 'Bullseye!' : '';
    pins.push({shape, anchor, bounds, angle,
      x: (position.x - rect.x) / rect.width, y: (position.y - rect.y) / rect.height});
    if (pins.length > 24) pins.shift().shape.remove();
    updatePins();
  }

  function throwDart(flight) {
    clearGuide();
    if (flight.distance < 36) return;
    cancelAnimationFrame(flightFrame);
    projectile.style.display = '';
    const started = performance.now();
    const duration = reducedMotion.matches ? 0 : Math.max(130, Math.min(750, flight.distance * flight.end * .52));
    function paint(now) {
      const progress = duration ? Math.min((now - started) / duration, 1) : 1;
      const t = progress * flight.end;
      const point = flight.point(t);
      const angle = flight.angle(t);
      place(projectile, point, angle);
      if (progress < 1) {
        flightFrame = requestAnimationFrame(paint);
      } else {
        projectile.style.display = 'none';
        flightFrame = undefined;
        land(point, angle);
      }
    }
    flightFrame = requestAnimationFrame(paint);
  }

  function pointerFlight(event) {
    return trajectory(drag.origin, {x: drag.x - event.clientX, y: drag.y - event.clientY});
  }

  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    keyboardPull = undefined;
    drag = {id: event.pointerId, origin: center(button), x: event.clientX, y: event.clientY};
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('dragstart', event => event.preventDefault());
  button.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) showGuide(pointerFlight(event));
  });
  button.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    throwDart(pointerFlight(event));
    drag = undefined;
  });
  button.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    clearGuide();
  });
  button.addEventListener('keydown', event => {
    const directions = {ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2]};
    const direction = directions[event.key];
    if (!direction && event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    keyboardPull ??= {x: 0, y: -8};
    if (direction) {
      keyboardPull.x += direction[0];
      keyboardPull.y += direction[1];
      showGuide(trajectory(center(button), keyboardPull));
    } else {
      throwDart(trajectory(center(button), keyboardPull));
    }
  });
  button.addEventListener('blur', () => {
    keyboardPull = undefined;
    if (!drag) clearGuide();
  });
  function queuePins() {
    if (pins.length) pinFrame ??= requestAnimationFrame(updatePins);
  }
  page.addEventListener('scroll', queuePins, {capture: true, passive: true});
  addEventListener('resize', queuePins);

  return () => {
    cancelAnimationFrame(flightFrame);
    cancelAnimationFrame(pinFrame);
    pinFrame = undefined;
    flightFrame = undefined;
    drag = keyboardPull = undefined;
    clearGuide();
    projectile.style.display = 'none';
    for (const {shape} of pins.splice(0)) shape.remove();
    status.textContent = '';
  };
}
