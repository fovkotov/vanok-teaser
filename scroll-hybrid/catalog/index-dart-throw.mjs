const svgNamespace = 'http://www.w3.org/2000/svg';
export const dartShape = 'M0 0 -12 -3 -10 -1 -26 -1 -32 -5 -29 0 -32 5 -26 1 -10 1 -12 3Z';
export const dartButton = `<button class="index-dart-launch" type="button" aria-label="Drag to throw a dart">
      <svg viewBox="0 0 24 40" aria-hidden="true"><path transform="translate(12 4) rotate(-90)" d="${dartShape}" /></svg>
    </button>`;
const filterTarget = '.index-filters a, [data-dart-filter]';
const boardHeader = ':is(.hybrid-header, .mobile-intro-header, #mobile-portfolio-nav, .intro-theme-toggle)';
const hiddenTargets = 'body[data-nav-hidden] ' + boardHeader;
const textTargets = filterTarget + ', .story-hero h1, .story-caption, .story-credits :is(dt,dd), .index-list-nav a, .index-bio, .index-back, .index-scale > span:last-child, .index-viewer-info :is(dt,dd,p,h2), .index-grid a > span:not(.index-image)';

function contains(rect, point) {
  return point.x >= rect.left && point.x < rect.right && point.y >= rect.top && point.y < rect.bottom;
}

// Rasterize each rendered line once. Keep the Range so a pin follows its text.
const inkCache = new WeakMap();
function textSurfaces(page) {
  const surfaces = [];
  const anchors = [...page.querySelectorAll(textTargets)];
  // Only test the ink of visible List cells. Keep the gaps between columns open.
  if (!page.hasAttribute('data-index-work')) {
    for (const row of page.querySelectorAll('.index-text-list a')) {
      const rect = row.getBoundingClientRect();
      if (rect.top > innerHeight) break;
      if (rect.bottom > 0) anchors.push(...row.children);
    }
  }
  if (page.matches('.story')) anchors.push(...document.querySelectorAll(boardHeader + ' :is(a,.bio)'));
  for (const anchor of anchors) {
    if (!anchor.getClientRects().length || anchor.closest(hiddenTargets)) continue;
    const box=anchor.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) continue;
    const clip = anchor.closest('.index-detail-rail, .story aside nav')?.getBoundingClientRect();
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
        surfaces.push({anchor, rect, line, bounds: () => line.getBoundingClientRect(), test(p) {
          if (clip && !contains(clip, p)) return false;
          const x = Math.floor((p.x - rect.left)*2), y = Math.floor((p.y - rect.top)*2);
          return ink.data[4*(y*ink.width+x)+3] >= 100;
        }});
      }
    }
  }
  return surfaces;
}

function firstContact(page, flight) {
  const surfaces = textSurfaces(page);
  const story = page.matches('.story');
  if (story) {
    for (const anchor of page.querySelectorAll('.index-filter-dot[data-positioned]')) {
      const rect = anchor.getBoundingClientRect();
      const radius = rect.width/2;
      surfaces.push({anchor, rect, test:p =>
        Math.hypot(p.x-rect.left-radius, p.y-rect.top-radius) <= radius});
    }
  }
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
    // Let a deliberate shot at a case name clear the rows below it. A miss
    // still catches the first visible surface along the ordinary trajectory.
    if (story && snap.surface.anchor.matches('[data-dart-filter], .index-filter-dot')) {
      return {...flight, hit:snap.surface};
    }
  }
  // The fixed header is in front of both the scrolling gallery and the board.
  const headerShot = snap?.surface.anchor.closest('.index-list-nav, .index-back, ' + boardHeader);
  const board = page.querySelector('.index-darts-board');
  const matrix = board?.getScreenCTM();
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
    const bounds = () => slider.nextElementSibling.getBoundingClientRect();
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
  const media = headerShot ? [] : [...page.querySelectorAll('.story-cover > :is(img,video), .story-tile > :is(img,video), .index-grid a[data-work-id], .index-viewer-media, .index-related a, .index-file-thumbnails button, .index-theme, .index-category-preview :is(img,video), .index-darts-fallback')];
  if (!headerShot && story) media.push(...document.querySelectorAll('.intro-theme-toggle'));
  for (const anchor of media) {
    if (anchor.closest(hiddenTargets)) continue;
    if (page.hasAttribute('data-index-work') && anchor.closest('.index-grid')) continue;
    const rect = anchor.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) continue;
    const clip = anchor.closest('.index-detail-rail, .story aside nav, .story-cover, .story-tile')?.getBoundingClientRect();
    const test = p => !clip || contains(clip,p);
    // A cover can share the page background. When aimed inside the artwork,
    // stick at the aim point instead of an invisible edge of the image.
    const aimed = story && anchor.matches('img,video') && contains(rect,end) && test(end);
    surfaces.push({anchor, rect, test, aimed});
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
      if (hit) return {...flight, end:surface.aimed ? flight.end : t, hit:{...surface, ...hit}};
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

export function mountDartThrow(page, button, boardPin, layerRoot = button.parentElement) {
  const layer = document.createElementNS(svgNamespace, 'svg');
  layer.setAttribute('class', 'index-dart-flight');
  layer.setAttribute('aria-hidden', 'true');
  layerRoot.append(layer);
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

  const arrow = button.querySelector('svg');
  function aim(angle) {
    const rest = button.closest('.index-services-panel') ? 90 : -90;
    arrow.style.rotate = (angle - rest) + 'deg';
  }

  function clearGuide() {
    arrow.style.removeProperty('rotate');
    guide.removeAttribute('d');
    aimPoint.style.display = 'none';
  }

  function showGuide(flight) {
    if (flight.distance < 10) {
      clearGuide();
      return;
    }
    flight = firstContact(button.closest('dialog') || page, flight);
    aim(flight.angle(0));
    const start = flight.point(0);
    const middle = flight.point(flight.end / 2);
    const end = flight.point(flight.end);
    const control = {x: 2 * middle.x - (start.x + end.x) / 2, y: 2 * middle.y - (start.y + end.y) / 2};
    guide.setAttribute('d', `M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}`);
    aimPoint.setAttribute('cx', end.x);
    aimPoint.setAttribute('cy', end.y);
    aimPoint.style.display = '';
  }

  // The story renderer replaces its content on navigation. Store coordinates
  // separately from DOM nodes so inactive projects retain no media or Ranges.
  const story = page.matches('.story');
  const hits = new Map();
  function restoreHits() {
    const saved = hits.get(page.dataset.project);
    const retained = new Set();
    for (let i=pins.length-1;i>=0;i--) {
      const pin = pins[i];
      if (!pin.content) continue;
      if (!page.hidden && saved?.includes(pin.content) && pin.anchor.isConnected &&
          (!pin.node || pin.node.isConnected)) {
        retained.add(pin.content);
        continue;
      }
      pins[i].shape.remove();
      pins.splice(i,1);
    }
    if (page.hidden) return;
    if (!saved) return updatePins();
    const targets = new Map([...page.querySelectorAll('[data-pin]')].map(el=>[el.dataset.pin,el]));
    for (const hit of saved) {
      if (retained.has(hit)) continue;
      const anchor = targets.get(hit.key);
      if (!anchor) continue;
      let bounds = () => anchor.getBoundingClientRect();
      if (hit.text) {
        const node = anchor.firstChild;
        if (node?.data !== hit.text) continue;
        const range = document.createRange();
        range.setStart(node,hit.start);
        range.setEnd(node,hit.end);
        bounds = () => range.getBoundingClientRect();
      }
      const shape = path(layer,'index-dart-pin');
      shape.setAttribute('d',dartShape);
      pins.push({...hit,content:hit,node:hit.text && anchor.firstChild,anchor,bounds,shape});
      if (!reducedMotion.matches) shape.animate([{opacity:0},{opacity:1}],160);
    }
    updatePins();
    queuePins();
  }
  if (story) {
    // The old anchors are about to be removed. Fade only the visible tips
    // at their last coordinates, independent of the next project's palette.
    function fadeOut(event) {
      if (reducedMotion.matches || !pins.length) return;
      const leaving = event.type === 'storyleave';
      const ghost = layer.cloneNode(false);
      ghost.style.color = getComputedStyle(layer).color;
      ghost.style.zIndex = '101';
      for (const {shape,content} of pins) {
        if ((!leaving && !content) || shape.style.display==='none') continue;
        const copy = shape.cloneNode(false);
        copy.style.opacity = getComputedStyle(shape).opacity;
        ghost.append(copy);
      }
      if (!ghost.childElementCount) return;
      document.body.append(ghost);
      ghost.animate([{opacity:1},{opacity:0}],160).onfinish=()=>ghost.remove();
    }
    page.addEventListener('storychange',fadeOut);
    page.addEventListener('storyleave',fadeOut);
    const observer = new MutationObserver(records=>{
      restoreHits();
      if (!page.hidden && !reducedMotion.matches && records.some(r=>r.attributeName==='hidden')) {
        for (const pin of pins) if (!pin.content) pin.shape.animate([{opacity:0},{opacity:1}],160);
      }
    });
    for (const el of page.querySelectorAll('.story-hero,.story-body')) {
      observer.observe(el,{childList:true,subtree:true});
    }
    observer.observe(page,{attributes:true,attributeFilter:['hidden','data-project']});
    new ResizeObserver(queuePins).observe(page.querySelector('.story-body'));
  }

  function showPin(shape, visible) {
    if (!story || reducedMotion.matches) {
      shape.style.display = visible ? '' : 'none';
      return;
    }
    if (visible === !shape.hasAttribute('data-faded')) return;
    shape.toggleAttribute('data-faded',!visible);
  }

  function updatePins() {
    for (const {shape, angle, anchor, bounds, track, x, y} of pins) {
      if (!anchor.isConnected || !anchor.getClientRects().length || anchor.closest(hiddenTargets)) {
        showPin(shape,false);
        continue;
      }
      const rect = bounds();
      if(!rect.width || !rect.height){showPin(shape,false);continue;}
      const position = track?.() ?? {x: rect.x + x * rect.width, y: rect.y + y * rect.height};
      const clipped = anchor.closest('.index-detail-rail, .index-content, .story aside nav')?.getBoundingClientRect();
      showPin(shape,!clipped || (position.y >= clipped.top && position.y <= clipped.bottom));
      place(shape, position, angle);
    }
  }

  function land(position, angle, targetHit) {
    if (!targetHit) return;
    const {anchor, bounds = () => anchor.getBoundingClientRect(), bullseye} = targetHit;
    // Normalize against the hit at release, even if the case scrolls during flight.
    const email = anchor.matches('.email-copy');
    const rect = email || anchor.closest('.story, .index-text-list') ? targetHit.rect : bounds();
    const shape = path(layer, 'index-dart-pin');
    shape.setAttribute('d', dartShape);
    shape.toggleAttribute('data-bullseye', Boolean(bullseye));
    status.textContent = bullseye ? 'Bullseye!' : '';
    const track = targetHit.local && boardPin(anchor, targetHit.local);
    const x = (position.x - rect.x) / rect.width;
    const y = (position.y - rect.y) / rect.height;
    const key = story && anchor.dataset.pin;
    let content;
    if (key) {
      const project = page.dataset.project;
      if (!hits.has(project)) hits.set(project,[]);
      const line = targetHit.line;
      content={key,x,y,angle,text:line?.startContainer.data,
        start:line?.startOffset,end:line?.endOffset};
      hits.get(project).push(content);
    }
    let pinBounds = bounds;
    if (email) {
      // The action text is replaced on copy, so the original Range goes stale.
      const address = anchor.querySelector('.email-copy-address');
      const action = anchor.querySelector('.email-copy-action');
      pinBounds = () => (getComputedStyle(action).visibility === 'visible' ? action : address).getBoundingClientRect();
      if (!reducedMotion.matches) shape.style.transition = 'transform 150ms ease-out';
    }
    pins.push({shape, anchor, bounds:pinBounds, angle, track, x, y, content,node:targetHit.line?.startContainer});
    if (!story && pins.length > 24) pins.shift().shape.remove();
    updatePins();
    // Keep dart hits and normal clicks on the same navigation path.
    const action = anchor.closest(filterTarget + ', .crosshair, .index-text-list a');
    if (action) {
      action.click();
      queuePins();
    }
  }

  function throwDart(flight) {
    clearGuide();
    if (flight.distance < 10) return;
    flight = firstContact(button.closest('dialog') || page, flight);
    cancelAnimationFrame(flightFrame);
    projectile.style.display = '';
    const started = performance.now();
    const duration = reducedMotion.matches ? 0 : Math.max(130, Math.min(750, flight.distance * flight.end * .52));
    // Clipboard access needs the original release gesture, especially in Safari.
    let landed;
    if (flight.hit?.anchor.matches('.email-copy')) {
      const detail = {landed:new Promise(resolve => { landed = resolve; })};
      flight.hit.anchor.dispatchEvent(new CustomEvent('dart-copy', {detail}));
    }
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
        landed?.();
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
    if (drag?.id === event.pointerId) return showGuide(pointerFlight(event));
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
    if (!pins.length || pinFrame != null) return;
    pinFrame = requestAnimationFrame(() => {
      pinFrame = undefined;
      updatePins();
      // Keep reading the text Range through the final frame, including interrupted moves.
      const movingStory=page.matches('.story') && [...page.querySelectorAll('.story-cover, .story-body, aside nav')]
        .some(node=>node.getAnimations().some(a=>a.playState==='running'));
      if (movingStory || pins.some(({anchor}) => {
        const target = anchor.matches('.index-filter-dot') ? anchor :
          anchor.matches('.index-scale input') ? anchor.nextElementSibling :
          anchor.matches(filterTarget) && anchor.firstElementChild;
        return target && target.getAnimations().some(animation => animation.playState === 'running');
      })) {
        queuePins();
      }
    });
  }
  page.querySelector('.index-darts')?.addEventListener('boardrotate', () => {
    if (pins.some(pin => pin.track || pin.shape.hasAttribute('data-bullseye'))) updatePins();
  });
  const emails = story ? document.querySelectorAll(boardHeader + ' .email-copy') : page.querySelectorAll('.email-copy');
  const emailObserver = new MutationObserver(queuePins);
  for (const link of emails) {
    emailObserver.observe(link, {attributes:true,attributeFilter:['data-copied'],childList:true,subtree:true});
    for (const event of ['pointerenter','pointerleave','focus','blur']) link.addEventListener(event,queuePins);
  }
  page.addEventListener('filtermotion', queuePins);
  page.addEventListener('scroll', queuePins, {capture: true, passive: true});
  page.querySelector('.index-scale input')?.addEventListener('input', queuePins);
  addEventListener('resize', queuePins);

  return () => {
    cancelAnimationFrame(flightFrame);
    cancelAnimationFrame(pinFrame);
    pinFrame = undefined;
    flightFrame = undefined;
    drag = keyboardPull = undefined;
    clearGuide();
    projectile.style.display = 'none';
    if (!story) for (const {shape} of pins.splice(0)) shape.remove();
    status.textContent = '';
  };
}
