import { boardPin } from './index-darts.mjs?v=tracked-board';

const svgNamespace = 'http://www.w3.org/2000/svg';
const dartShape = 'M0 0 -12 -3 -10 -1 -26 -1 -32 -5 -29 0 -32 5 -26 1 -10 1 -12 3Z';
const textTargets = '.index-filters a, .index-list-nav a, .index-bio, .index-back, .index-scale span, .index-viewer-info :is(dt,dd,p,h2), .index-grid a > span:not(.index-image)';

function contains(rect, point) {
  return point.x >= rect.left && point.x < rect.right && point.y >= rect.top && point.y < rect.bottom;
}

// Rasterize each rendered line once. Keep the Range so a pin follows its text.
const inkCache = new WeakMap();
function textSurfaces(page) {
  const surfaces = [];
  for (const anchor of page.querySelectorAll(textTargets)) {
    if (!anchor.getClientRects().length) continue;
    const clip = anchor.closest('.index-detail-rail')?.getBoundingClientRect();
    const walker = document.createTreeWalker(anchor, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim()) continue;
      const style = getComputedStyle(node.parentElement);
      if (style.visibility !== 'visible') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()];
      for (const rect of lines) {
        if (!rect.width || !rect.height) continue;
        const line = range.cloneRange();
        if (lines.length > 1) {
          let start = -1, end;
          for (let i = 0; i < node.length; i++) {
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            if (Math.abs(range.getBoundingClientRect().top - rect.top) > .5) continue;
            if (start < 0) start = i;
            end = i + 1;
          }
          if (start < 0) continue;
          line.setStart(node, start);
          line.setEnd(node, end);
        }
        const text = line.toString().trim();
        const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const key = [font, text, rect.width, rect.height, style.letterSpacing].join('|');
        let ink = inkCache.get(node)?.get(key);
        if (!ink) {
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(rect.width * 2);
          canvas.height = Math.ceil(rect.height * 2);
          const ctx = canvas.getContext('2d');
          ctx.scale(2, 2);
          ctx.font = font;
          ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
          const m = ctx.measureText(text);
          const baseline = (rect.height + (m.fontBoundingBoxAscent ?? parseFloat(style.fontSize)*.85)
            - (m.fontBoundingBoxDescent ?? parseFloat(style.fontSize)*.2)) / 2;
          ctx.fillText(text, 0, baseline);
          ink = ctx.getImageData(0, 0, canvas.width, canvas.height);
          if (!inkCache.has(node) || inkCache.get(node).size > 32) inkCache.set(node, new Map());
          inkCache.get(node).set(key, ink);
        }
        surfaces.push({anchor, rect, bounds: () => line.getBoundingClientRect(), test(p) {
          if (clip && !contains(clip, p)) return false;
          const x = Math.floor((p.x - rect.left)*2), y = Math.floor((p.y - rect.top)*2);
          return ink.data[4*(y*ink.width+x)+3] >= 100;
        }});
      }
    }
  }
  return surfaces;
}

function thumbBounds(input) {
  const box = input.getBoundingClientRect();
  const diameter = parseFloat(getComputedStyle(input).fontSize) * 1.2;
  const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
  const vertical = getComputedStyle(input).writingMode === 'vertical-lr';
  const x = vertical ? (box.width - diameter)/2 : fraction * (box.width - diameter);
  const y = vertical ? (1 - fraction) * (box.height - diameter) : (box.height - diameter)/2;
  return new DOMRect(box.x + x, box.y + y, diameter, diameter);
}

function firstContact(page, flight) {
  const surfaces = textSurfaces(page);
  // A small pull can move the endpoint several pixels. Snap only
  // to actual ink, never to the whitespace of a link's bounding box.
  const end = flight.point(flight.end);
  let snap, best = 6 ** 2;
  for (const surface of surfaces) {
    const {rect} = surface;
    if (end.x < rect.left-6 || end.x > rect.right+6 || end.y < rect.top-6 || end.y > rect.bottom+6) continue;
    for (let dy = -6; dy <= 6; dy += .5) {
      for (let dx = -6; dx <= 6; dx += .5) {
        const d = dx*dx + dy*dy;
        if (d >= best) continue;
        const p = {x:end.x+dx, y:end.y+dy};
        if (!contains(rect,p) || !surface.test(p)) continue;
        snap = {surface, dx, dy};
        best = d;
      }
    }
  }
  if (snap && flight.end) {
    const {point, end:tMax} = flight;
    flight = {...flight, point(t) {
      const p = point(t);
      return {x:p.x + snap.dx*t/tMax, y:p.y + snap.dy*t/tMax};
    }};
  }
  // The fixed header is in front of both the scrolling gallery and the board.
  const headerShot = snap?.surface.anchor.closest('.index-list-nav, .index-back');
  const board = page.querySelector('.index-darts-board');
  const matrix = board.getScreenCTM();
  if (!headerShot && matrix && matrix.a) {
    const inverse = matrix.inverse();
    const bull = board.querySelector('circle');
    const local = p => new DOMPoint(p.x, p.y).matrixTransform(inverse);
    const center = p => Math.hypot(p.x-bull.cx.baseVal.value, p.y-bull.cy.baseVal.value) <= bull.r.baseVal.value;
    // Keep a deliberate shot at the center reachable through the outer rings.
    const aimed = center(local(flight.point(flight.end)));
    const paths = [...board.querySelectorAll('path')];
    const rect = board.getBoundingClientRect();
    surfaces.push({anchor: board, rect, test(p) {
      const q = local(p);
      if (center(q)) return {bullseye:true, anchor:bull};
      if (aimed) return false;
      const path = paths.find(path => path.isPointInFill(q));
      return path && {anchor:path, local:q};
    }});
  }
  const slider = page.querySelector('.index-scale input');
  if (slider?.getClientRects().length && !headerShot) {
    const bounds = () => thumbBounds(slider);
    const thumb = bounds();
    const radius = thumb.width / 2;
    const cx = thumb.x + radius, cy = thumb.y + radius;
    surfaces.push({anchor:slider, rect:thumb, bounds,
      test:p => Math.hypot(p.x-cx, p.y-cy) <= radius});
    const rect = slider.getBoundingClientRect();
    const vertical = getComputedStyle(slider).writingMode === 'vertical-lr';
    // A straight throw can follow the track into the thumb.
    const aimedAtThumb = Math.hypot(end.x-cx, end.y-cy) <= radius;
    if (!aimedAtThumb) surfaces.push({anchor:slider, rect, test:p =>
      Math.abs(vertical ? p.x-cx : p.y-cy) <= .55});
  }
  const media = headerShot ? [] : page.querySelectorAll('.index-grid-row > a, .index-viewer-media, .index-related a, .index-file-thumbnails button, .index-theme, .index-category-preview :is(img,video), .index-darts-fallback');
  for (const anchor of media) {
    if (page.hasAttribute('data-index-work') && anchor.closest('.index-grid')) continue;
    const rect = anchor.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) continue;
    const clip = anchor.closest('.index-detail-rail')?.getBoundingClientRect();
    surfaces.push({anchor, rect, test:p => !clip || contains(clip,p)});
  }
  // Sweep the tip at subpixel intervals even when rendering skips frames.
  // An unimpeded miss keeps going until the tip exits the viewport.
  let limit = flight.end;
  if (!snap && limit === 1) {
    while (limit < 32) {
      const p = flight.point(limit);
      if (p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) break;
      limit += 1 / 32;
    }
  }
  const steps = Math.ceil(flight.distance * limit * 3);
  for (let i = 0; i <= steps; i++) {
    const t = limit * i / steps;
    const point = flight.point(t);
    if (point.x < 0 || point.y < 0 || point.x > innerWidth || point.y > innerHeight) return {...flight, end:t};
    for (const surface of surfaces) {
      if (!contains(surface.rect, point)) continue;
      const hit = surface.test(point);
      if (hit) return {...flight, end:t, hit:{...surface, ...hit}};
    }
  }
  return snap ? {...flight, hit:snap.surface} : {...flight, end:limit};
}

function path(parent, className) {
  const shape = document.createElementNS(svgNamespace, 'path');
  shape.setAttribute('class', className);
  parent.append(shape);
  return shape;
}

function trajectory(origin, pull) {
  const amount = Math.min(1, Math.hypot(pull.x, pull.y) / 110);
  const gain = 2.5 + 9.5 * amount * amount * (3 - 2 * amount);
  const dx = pull.x * gain;
  const dy = pull.y * gain;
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
  button.parentElement.append(layer);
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
    if (flight.distance < 10) {
      clearGuide();
      return;
    }
    flight = firstContact(button.closest('dialog') || page, flight);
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
    for (const {shape, angle, anchor, bounds, track, x, y} of pins) {
      if (!anchor.isConnected || !anchor.getClientRects().length) {
        shape.style.display = 'none';
        continue;
      }
      const rect = bounds();
      const position = track?.() ?? {x: rect.x + x * rect.width, y: rect.y + y * rect.height};
      const clipped = anchor.closest('.index-detail-rail, .index-content')?.getBoundingClientRect();
      shape.style.display = clipped && (position.y < clipped.top || position.y > clipped.bottom) ? 'none' : '';
      place(shape, position, angle);
    }
  }

  function land(position, angle, targetHit) {
    if (!targetHit) return;
    const {anchor, bounds = () => anchor.getBoundingClientRect(), bullseye} = targetHit;
    const rect = bounds();
    const shape = path(layer, 'index-dart-pin');
    shape.setAttribute('d', dartShape);
    shape.toggleAttribute('data-bullseye', Boolean(bullseye));
    status.textContent = bullseye ? 'Bullseye!' : '';
    const track = targetHit.local && boardPin(anchor, targetHit.local);
    pins.push({shape, anchor, bounds, angle, track,
      x: (position.x - rect.x) / rect.width, y: (position.y - rect.y) / rect.height});
    if (pins.length > 24) pins.shift().shape.remove();
    updatePins();
  }

  function throwDart(flight) {
    clearGuide();
    if (flight.distance < 10) return;
    flight = firstContact(button.closest('dialog') || page, flight);
    cancelAnimationFrame(flightFrame);
    projectile.style.display = '';
    const started = performance.now();
    const duration = reducedMotion.matches ? 0 : Math.max(130, Math.min(750, flight.distance * flight.end * .52));
    function paint(now) {
      const progress = duration ? Math.max(0, Math.min((now - started) / duration, 1)) : 1;
      const t = progress * flight.end;
      const point = flight.point(t);
      const angle = flight.angle(t);
      place(projectile, point, angle);
      if (progress < 1) {
        flightFrame = requestAnimationFrame(paint);
      } else {
        projectile.style.display = 'none';
        flightFrame = undefined;
        land(point, angle, flight.hit);
      }
    }
    flightFrame = requestAnimationFrame(paint);
  }

  function pointerFlight(event) {
    return trajectory(drag.origin, {x: drag.x - event.clientX, y: drag.y - event.clientY});
  }

  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || flightFrame) return;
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
  page.querySelector('.index-darts').addEventListener('boardrotate', () => {
    if (pins.some(pin => pin.track || pin.shape.hasAttribute('data-bullseye'))) updatePins();
  });
  page.addEventListener('scroll', queuePins, {capture: true, passive: true});
  page.querySelector('.index-scale input').addEventListener('input', queuePins);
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
