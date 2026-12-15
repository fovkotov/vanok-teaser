function fit(rect, ratio) {
  const width = Math.min(rect.width, rect.height * ratio);
  const height = width / ratio;
  return {x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height};
}

export function mountIndexZoom(page, root) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active;
  let animations = [];
  let resize;
  function stop() {
    for (const animation of animations) animation.cancel();
    animations = [];
    resize?.disconnect();
    resize = null;
  }

  function release() {
    stop();
    if (!active) return;
    const {tile, surface, grid} = active;
    tile.removeAttribute('data-featured');
    surface.removeAttribute('data-alternate');
    for (const key of ['left','top','width','height']) surface.style.removeProperty(key);
    grid.inert = false;
    page.removeAttribute('data-live-grid');
    active = null;
  }

  function capture(previous, next) {
    if (!previous || previous.filter !== next.filter) return release();
    if (!next.id) {
      if (!active || active.id !== previous.id) return release();
      if (animations.length) {
        resize?.disconnect();
        return {closing:true, reverse:true};
      }
      stop();
      active.surface.removeAttribute('data-alternate');
      return {closing:true, hero:active.surface.getBoundingClientRect()};
    }
    release();
    const grid = root.querySelector('.index-grid');
    const tile = grid?.querySelector(`a[data-work-id="${CSS.escape(next.id)}"]`);
    if (tile?.hasAttribute('data-font-tester')) return;
    const surface = tile?.querySelector(':scope > :is(video,.index-image)');
    if (!surface) return;
    const start = surface.getBoundingClientRect();
    if (!start.width || !start.height) return;
    active = {grid, tile, surface, id:next.id};
    page.setAttribute('data-live-grid', '');
    grid.inert = true;
    return {start, opening:!previous.id};
  }

  function play(transition, observe) {
    if (!transition || !active) return;
    const {grid, tile, surface} = active;
    const {closing, opening} = transition;
    function restore() {
      release();
      if (surface.tagName === 'VIDEO') observe(surface);
    }
    if (transition.reverse) {
      const motion = animations[0];
      motion.onfinish = () => {
        if (animations.includes(motion)) restore();
      };
      for (const animation of animations) animation.reverse();
      return;
    }
    const viewer = root.querySelector('.index-viewer-media');
    if (closing) {
      const r = tile.getBoundingClientRect();
      const bounds = root.getBoundingClientRect();
      if (r.bottom <= bounds.top || r.top >= bounds.bottom)
        root.scrollTop += r.top - bounds.top - (bounds.height - r.height) / 2;
    }
    const start = closing ? tile.getBoundingClientRect() : transition.start;
    const hero = closing ? transition.hero : viewer.getBoundingClientRect();
    const media = surface.querySelector('img') || surface;
    const ratio = media.naturalWidth / media.naturalHeight || media.videoWidth / media.videoHeight ||
      parseFloat(tile.style.getPropertyValue('--media-ratio')) || 1;
    const from = fit(start, ratio);
    const to = fit(hero, ratio);
    const scale = to.width / from.width;
    const others = [];
    if (!reduced.matches && (opening || closing)) {
      const viewport = root.getBoundingClientRect();
      for (const link of grid.querySelectorAll('.index-grid-row > a')) {
        if (link === tile) continue;
        const rect = link.getBoundingClientRect();
        if (rect.bottom > viewport.top && rect.top < viewport.bottom) others.push({link, rect});
      }
    }

    // Keep the original media connected and playing. Its fixed box stays in
    // the viewer until the reverse transform reaches the original grid cell.
    tile.setAttribute('data-featured', '');
    function position(rect) {
      Object.assign(surface.style, {left:rect.x+'px', top:rect.y+'px', width:rect.width+'px', height:rect.height+'px'});
    }
    position(hero);
    if (!closing) {
      resize = new ResizeObserver(() => position(viewer.getBoundingClientRect()));
      resize.observe(viewer);
      if (media.tagName === 'VIDEO') media.play().catch(() => {});
    }
    if (reduced.matches || !(opening || closing) || !isFinite(scale) || !scale) {
      if (closing) restore();
      return;
    }
    const timing = {duration:closing ? 390 : 440, easing:'cubic-bezier(.22,.75,.22,1)',
      direction:closing ? 'reverse' : 'normal', fill:'both'};
    const dx = from.x - hero.x - (to.x - hero.x)/scale;
    const dy = from.y - hero.y - (to.y - hero.y)/scale;
    const motion = surface.animate([
      {transform:`translate(${dx}px,${dy}px) scale(${1/scale})`}, {transform:'none'}
    ], timing);
    animations.push(motion);
    // One shared origin scales both the artwork and all inter-cell gaps.
    for (const {link, rect} of others) {
      const x = to.x + (rect.x-from.x)*scale - rect.x;
      const y = to.y + (rect.y-from.y)*scale - rect.y;
      animations.push(link.animate([{transform:'none',opacity:1},
        {transform:`translate(${x}px,${y}px) scale(${scale})`,opacity:0}], timing));
    }
    motion.onfinish = () => {
      if (!animations.includes(motion)) return;
      if (closing) restore();
      else {
        for (const animation of animations) animation.cancel();
        animations = [];
      }
    };
  }
  return {capture, play, cancel:release, get surface() { return active?.surface; }};
}
