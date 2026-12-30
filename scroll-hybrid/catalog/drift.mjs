// Each group alternates the foreground side. Depth controls travel speed.
const slots = [
  [.50, .47, 1.32, .18],
  [.08, .25, .86, .13],
  [.29, .14, .56, 0],
  [.025, .14, .56, .34],
];

export function createDrift(root, reduced) {
  let auto = true, frame, cards = [], previous, position, lastScroll;
  const stop = () => { auto = false; };
  for (const event of ['pointerdown','wheel','touchstart'])
    root.addEventListener(event, stop, {passive:true});
  window.addEventListener('keydown', e => {
    if (!root.hidden && ['ArrowDown','ArrowUp','PageDown','PageUp','Home','End','Space'].includes(e.code)) stop();
  });

  let pointer, motionFrame, gridLeft, gridTop, radius;
  function movePointer(event) {
    pointer = event?.pointerType === 'mouse' && !reduced.matches &&
      event.target.closest?.('[data-drift]') ? {x:event.clientX, y:event.clientY} : null;
    if (cards.length && !motionFrame) motionFrame = requestAnimationFrame(animatePointer);
  }
  root.addEventListener('pointermove', movePointer, {passive:true});
  root.addEventListener('pointerleave', () => movePointer());
  window.addEventListener('blur', () => movePointer());
  function animatePointer() {
    motionFrame = null;
    paint(true);
  }

  function paint(force = false) {
    const scroll = root.scrollTop;
    if (!force && lastScroll === scroll) return;
    lastScroll = scroll;
    const active = pointer && !reduced.matches && !root.closest('[data-index-work]');
    let moving = false;
    for (const card of cards) {
      // Bound the offset so distant tiles stay outside the lazy-load area.
      const distance = Math.max(-card.range, Math.min(card.range, card.center - scroll));
      const base = reduced.matches ? 0 : distance * (card.speed - 1);
      let target = 0;
      if (active) {
        // Measure from the undisturbed position so the response cannot feed back.
        const dy = gridTop + card.y - scroll + base - pointer.y;
        const dx = gridLeft + card.x - pointer.x;
        const near = Math.max(0, 1 - (dx*dx + dy*dy) / (radius*radius));
        target = -near * near * (10 - 6 * Math.tanh(dy / 100));
      }
      if (reduced.matches || Math.abs(target - card.lift) < .05) card.lift = target;
      else {
        card.lift += (target - card.lift) * .14;
        moving = true;
      }
      const offset = base + card.lift;
      if (card.offset !== offset) {
        card.tile.style.setProperty('--drift-y', offset + 'px');
        card.offset = offset;
      }
    }
    if (moving && !motionFrame) motionFrame = requestAnimationFrame(animatePointer);
  }
  root.addEventListener('scroll', () => paint(), {passive:true});

  function tick(now) {
    if (!auto || reduced.matches || !cards.length) return;
    if (!tween && !document.hidden && root.clientHeight && !root.closest('[data-index-work]')) {
      position += Math.min(50, now - previous) * root.clientHeight * .0000715;
      root.scrollTop = position;
      if (position >= root.scrollHeight - root.clientHeight) return;
    } else position = root.scrollTop;
    previous = now;
    frame = requestAnimationFrame(tick);
  }

  function clear() {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(motionFrame);
    motionFrame = pointer = null;
    cards = [];
    lastScroll = undefined;
  }

  let previousGrid, previousScale, tween, targetScale, anchor;
  function resize(grid, target) {
    auto = true;
    targetScale = target;
    if (tween) return;
    if (anchor && anchor.scroll !== root.scrollTop) anchor = null;
    if (!anchor && cards.length && root.scrollTop > 0) {
      const scroll = root.scrollTop;
      const nearest = cards.reduce((best,c) => Math.abs(c.center-scroll) < Math.abs(best.center-scroll) ? c : best);
      anchor = {tile:nearest.tile, offset:nearest.center-scroll};
    }
    if (anchor) anchor.scroll = undefined;
    let last = performance.now();
    function update(now) {
      tween = null;
      if (!grid.isConnected || grid.inert || grid !== previousGrid) return;
      const delta = targetScale - previousScale;
      const finish = reduced.matches || Math.abs(delta) < .01;
      const mix = 1 - Math.exp(-Math.max(1, now - last) / 58);
      last = now;
      layout(grid, finish ? targetScale : previousScale + delta * mix);
      if (!finish) tween = requestAnimationFrame(update);
      else if (anchor) anchor.scroll = root.scrollTop;
    }
    tween = requestAnimationFrame(update);
  }
  function layout(grid, scale) {
    const width = grid.clientWidth;
    const height = root.clientHeight;
    grid.dataset.drift = '';
    // Scale the whole composition, including portrait caps and empty space.
    const factor = .4 + .6 * scale / 15;
    const density = Math.max(0, 1 - scale / 10);
    const step = height * factor;
    if (grid !== previousGrid) anchor = null;
    clear();
    const scroll = root.scrollTop;
    previousGrid = grid;
    previousScale = scale;
    Object.assign(grid.style, {display:'block', isolation:'isolate', position:'relative', overflowAnchor:'none'});
    let top = step * .21, bottom = 0, pairTop = top, pairBottom = 0;
    for (const [i,tile] of Array.from(grid.children).entries()) {
      const [x,size,speed,delay] = slots[i % 4];
      const ratio = Number(tile.style.getPropertyValue('--media-ratio')) || 1;
      const w = Math.min(width * size, height * .84 * ratio) * factor;
      const h = w / ratio;
      const first = i % 8 < 4;
      const center = first ? x + size / 2 : 1 - x - size / 2;
      const paired = (first ? 0 : .5) + center * .5;
      const left = width * (center + density * (paired - center)) - w / 2;
      const y = top + delay * step;
      Object.assign(tile.style, {position:'absolute', left:left+'px', top:y+'px',
        width:w+'px', height:h+'px', zIndex:String(Math.round(speed * 10))});
      cards.push({tile, speed, center:y + h/2 - height/2, range:height+h,
        x:left + w/2, y:y + h/2, lift:0});
      bottom = Math.max(bottom, y+h);
      pairBottom = Math.max(pairBottom, y+h);
      if (i % 8 === 3) {
        top = (bottom + step * .13) * (1-density) + (pairTop + step * .1) * density;
      } else if (i % 8 === 7) {
        pairTop = top = pairBottom + step * .13;
      }
    }
    grid.style.height = bottom + step * .32 + 'px';
    const next = anchor && anchor.scroll === undefined && cards.find(c => c.tile === anchor.tile);
    root.scrollTop = next ? next.center - anchor.offset : scroll;
    const rect = grid.getBoundingClientRect();
    gridLeft = rect.left;
    gridTop = rect.top + root.scrollTop;
    radius = Math.max(1, Math.min(width * .6, height * .65));
    paint();
    previous = performance.now();
    position = root.scrollTop;
    if (auto) frame = requestAnimationFrame(tick);
    return width;
  }
  return {layout, clear, resize};
}
