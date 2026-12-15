const svgNamespace = 'http://www.w3.org/2000/svg';
const dartShape = 'M0 0 -12 -3 -10 -1 -26 -1 -32 -5 -29 0 -32 5 -26 1 -10 1 -12 3Z';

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
  const projectile = path(layer, 'index-dart-projectile');
  projectile.setAttribute('d', dartShape);
  projectile.style.display = 'none';
  const status = document.createElement('span');
  status.className = 'index-dart-status';
  status.setAttribute('role', 'status');
  button.after(status);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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

  function showGuide(flight) {
    if (flight.distance < 36) {
      guide.removeAttribute('d');
      return;
    }
    const start = flight.point(0);
    const middle = flight.point(flight.end / 2);
    const end = flight.point(flight.end);
    const control = {x: 2 * middle.x - (start.x + end.x) / 2, y: 2 * middle.y - (start.y + end.y) / 2};
    guide.setAttribute('d', `M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}`);
  }

  function updatePins() {
    pinFrame = undefined;
    for (const {shape, angle, anchor, x, y} of pins) {
      if (!anchor.isConnected) {
        shape.style.display = 'none';
        continue;
      }
      const rect = anchor.getBoundingClientRect();
      const position = {x: rect.x + x * rect.width, y: rect.y + y * rect.height};
      const clipped = anchor.closest('.index-content')?.getBoundingClientRect();
      shape.style.display = clipped && (position.y < clipped.top || position.y > clipped.bottom) ? 'none' : '';
      place(shape, position, angle);
    }
  }

  function land(point, angle) {
    const target = document.elementFromPoint(point.x, point.y);
    const anchor = target?.closest('.index-grid a, .index-darts, .index-filters a, .index-category-preview, .index-list-nav a, .index-back, .index-theme, .index-scale') || page;
    const rect = anchor.getBoundingClientRect();
    const shape = path(layer, 'index-dart-pin');
    shape.setAttribute('d', dartShape);
    const bull = anchor.querySelector('.index-darts-bull');
    const hit = bull?.getBoundingClientRect();
    const bullseye = hit && Math.hypot(point.x - hit.x - hit.width / 2, point.y - hit.y - hit.height / 2) <= hit.width / 2;
    shape.toggleAttribute('data-bullseye', Boolean(bullseye));
    status.textContent = bullseye ? 'Bullseye!' : '';
    pins.push({shape, anchor, angle, x: (point.x - rect.x) / rect.width, y: (point.y - rect.y) / rect.height});
    if (pins.length > 24) pins.shift().shape.remove();
    updatePins();
  }

  function throwDart(flight) {
    guide.removeAttribute('d');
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
    guide.removeAttribute('d');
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
    if (!drag) guide.removeAttribute('d');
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
    guide.removeAttribute('d');
    projectile.style.display = 'none';
    for (const {shape} of pins.splice(0)) shape.remove();
    status.textContent = '';
  };
}
