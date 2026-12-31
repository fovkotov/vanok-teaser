import { animate } from './vendor/motion-one-10.18.0.mjs';

const zoomTiming = {duration: 0.4, easing: [.4, 0, .2, 1], persist: true};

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
  let viewerScroll;
  let onFinish;
  function stop() {
    for (const animation of animations) animation.cancel();
    animations = [];
    resize?.disconnect();
    resize = null;
    viewerScroll?.abort();
    viewerScroll = null;
  }

  function release() {
    stop();
    if (!active) return;
    const {tile, surface, grid} = active;
    tile.removeAttribute('data-featured');
    surface.removeAttribute('data-alternate');
    surface.querySelector('.index-full-image')?.remove();
    surface.querySelector('.index-low-res')?.remove();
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
        viewerScroll?.abort();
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

  function play(transition, observe, afterClose, afterOpen) {
    if (!transition || !active) return;
    const {grid, tile, surface} = active;
    const {closing, opening} = transition;
    function restore() {
      release();
      if (surface.tagName === 'VIDEO') observe(surface);
      afterClose?.();
    }
    if (transition.reverse) {
      onFinish = restore;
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
    if (tile.closest('.index-grid-row')) from.y = start.y;
    const to = fit(hero, ratio);
    const scale = to.width / from.width;
    const others = [];
    if (!reduced.matches && (opening || closing)) {
      const viewport = root.getBoundingClientRect();
      for (const link of grid.querySelectorAll('a[data-work-id]')) {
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
      const syncPosition = () => position(viewer.getBoundingClientRect());
      resize = new ResizeObserver(syncPosition);
      resize.observe(viewer);
      viewerScroll = new AbortController();
      viewer.closest('.index-viewer-content')?.addEventListener('scroll', syncPosition, {
        passive:true,
        signal:viewerScroll.signal,
      });
      if (media.tagName === 'VIDEO') media.play().catch(() => {});
    }
    if (reduced.matches || !(opening || closing) || !isFinite(scale) || !scale) {
      if (closing) restore();
      else afterOpen?.();
      return;
    }
    const frames = (start, end) => closing ? [end, start] : [start, end];
    const dx = from.x - hero.x - (to.x - hero.x)/scale;
    const dy = from.y - hero.y - (to.y - hero.y)/scale;
    const motion = animate(surface, {
      transform: frames(`translate(${dx}px,${dy}px) scale(${1/scale})`, 'none'),
    }, zoomTiming);
    animations.push(motion);
    // One shared origin scales both the artwork and all inter-cell gaps.
    for (const {link, rect} of others) {
      const x = to.x + (rect.x-from.x)*scale - rect.x;
      const y = to.y + (rect.y-from.y)*scale - rect.y;
      animations.push(animate(link, {
        transform: frames('none', `translate(${x}px,${y}px) scale(${scale})`),
        opacity: frames(1, 0),
      }, zoomTiming));
    }
    onFinish = closing ? restore : () => {
      for (const animation of animations) animation.cancel();
      animations = [];
      afterOpen?.();
    };
    motion.finished.then(() => {
      if (animations.includes(motion)) onFinish();
    });
  }
  return {capture, play, cancel:release, get surface() { return active?.surface; }};
}

// Keep the clicked image on screen even while the viewer module mounts.
export function storyZoom(id, tile, source=tile) {
  const ratio = source.naturalWidth / source.naturalHeight;
  const art = new Image();
  art.alt = '';
  art.src = source.currentSrc;
  art.className = 'story-zoom-art';
  if(tile.hasAttribute('data-dark-panel'))art.dataset.darkPanel='';
  const timing = {duration:360, easing:'cubic-bezier(.25,.75,.22,1)', fill:'both'};
  let flight, viewer, timer, backdrop;
  function dispose() {
    clearTimeout(timer);
    flight?.cancel();
    flight = null;
    art.remove();
    backdrop?.remove();
    viewer?.style.removeProperty('opacity');
    tile.style.removeProperty('opacity');
    tile.parentElement?.removeAttribute('data-zoom-return');
  }
  // Animate a single, constant-aspect surface. Clip the part outside a
  // cover thumbnail instead of stretching it to match the viewer.
  function frame(rect, width, height) {
    const scale = Math.max(rect.width/width,rect.height/height);
    const dx = Math.max(0,(width*scale-rect.width)/2);
    const dy = Math.max(0,height*scale-rect.height);
    const top = tile.closest('.story-cover') ? dy : dy/2;
    return {
      transform:'translate3d('+(rect.x-dx)+'px,'+(rect.y-top)+'px,0) scale('+scale+')',
      clipPath:'inset('+[top,dx,dy-top,dx].map(v=>v/scale+'px').join(' ')+')',
    };
  }
  const start = tile.getBoundingClientRect();
  const width = Math.max(start.width,start.height*ratio);
  const height = width/ratio;
  const initial = frame(start,width,height);
  Object.assign(art.style,{width:width+'px',height:height+'px',...initial});
  document.body.append(art);
  tile.style.opacity = '0';
  timer = setTimeout(dispose,2500);
  function open(media, onCentered) {
    clearTimeout(timer);
    viewer = media;
    const target = fit(media.getBoundingClientRect(),ratio);
    if (!target.width || !target.height) return dispose();
    media.style.opacity = '0';
    flight = art.animate([initial,frame(target,width,height)],timing);
    flight.onfinish = () => {
      dispose();
      onCentered();
    };
    return true;
  }
  function close(media, color) {
    clearTimeout(timer);
    tile.parentElement.setAttribute('data-zoom-return','');
    const target = tile.getBoundingClientRect();
    const full = fit(media.getBoundingClientRect(),ratio);
    if (!target.width || !target.height || !full.width || !full.height) return dispose();
    // Reveal the grid underneath the returning artwork, without flashing
    // adjacent tiles or a second copy of the selected image on the first frame.
    backdrop = document.createElement('div');
    backdrop.className = 'story-zoom-backdrop';
    backdrop.style.backgroundColor = color;
    document.body.append(backdrop,art);
    backdrop.animate([{opacity:1},{opacity:0}],{duration:timing.duration,easing:'ease-in-out',fill:'both'});
    tile.style.opacity = '0';
    const opacity = getComputedStyle(tile.parentElement).opacity;
    const from = flight ? getComputedStyle(art) : null;
    const origin = from ? {transform:from.transform,clipPath:from.clipPath} : frame(full,width,height);
    flight?.cancel();
    flight = art.animate([{...origin,opacity:1},{...frame(target,width,height),opacity}],timing);
    flight.onfinish = dispose;
  }
  return {id,open,close,dispose};
}
