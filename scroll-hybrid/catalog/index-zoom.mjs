function fit(rect, ratio) {
  const width = Math.min(rect.width, rect.height * ratio);
  const height = width / ratio;
  return {x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height};
}

function intersects(a, b) {
  return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
}

function asset(container) {
  const img = container.querySelector('img');
  if (img) return img.currentSrc || img.src;
  const clip = container.querySelector('video');
  if (!clip) return '';
  if (clip.readyState >= 2 && clip.videoWidth) {
    const frame = document.createElement('canvas');
    const scale = Math.min(1, 960 / clip.videoWidth);
    frame.width = Math.round(clip.videoWidth * scale);
    frame.height = Math.round(clip.videoHeight * scale);
    frame.getContext('2d').drawImage(clip, 0, 0, frame.width, frame.height);
    try { return frame.toDataURL('image/webp', .82); } catch { /* Use the poster for cross-origin video. */ }
  }
  return clip.poster;
}

function copyPicture(parent, src, rect, className = '') {
  const picture = new Image();
  picture.alt = '';
  picture.className = className;
  Object.assign(picture.style, {
    left: rect.x + 'px', top: rect.y + 'px',
    width: rect.width + 'px', height: rect.height + 'px',
  });
  picture.src = src;
  parent.append(picture);
  return picture;
}

function scene(root, id, reveal) {
  const links = [...root.querySelectorAll('.index-grid-row > a')];
  const selected = links.find(link => link.dataset.workId === id);
  if (!selected) return null;
  if (reveal && !intersects(selected.getBoundingClientRect(), root.getBoundingClientRect())) {
    const tile = selected.getBoundingClientRect();
    const viewport = root.getBoundingClientRect();
    root.scrollTop += tile.top - viewport.top - (viewport.height - tile.height) / 2;
  }
  const viewport = root.getBoundingClientRect();
  const tile = selected.getBoundingClientRect();
  const src = asset(selected);
  if (!src || !intersects(tile, viewport)) return null;
  const ratio = parseFloat(selected.style.getPropertyValue('--media-ratio')) || 1;
  const pictures = [];
  for (const link of links) {
    if (link === selected) continue;
    const rect = link.getBoundingClientRect();
    if (!intersects(rect, viewport)) continue;
    // Keep the backdrop lightweight: use existing image and video poster URLs.
    const picture = link.querySelector('img, video');
    const source = picture?.tagName === 'VIDEO' ? picture.poster : picture?.currentSrc || picture?.src;
    if (source) pictures.push({src: source, rect});
  }
  return {src, ratio, rect: fit(tile, ratio), pictures, selected};
}

function transform(from, to) {
  return `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width}, ${to.height / from.height})`;
}

export function mountIndexZoom(page, root) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let stop = () => {};

  function capture(previous, next) {
    stop();
    if (!previous || Boolean(previous.id) === Boolean(next.id) || reducedMotion.matches) return;
    if (next.id) {
      const grid = scene(root, next.id, false);
      if (grid) return {opening: true, grid};
    } else {
      const media = root.querySelector('.index-viewer-media');
      if (media) return {opening: false, id: previous.id, hero: media.getBoundingClientRect(), src: asset(media)};
    }
  }

  function play(transition) {
    if (!transition) return;
    const {opening} = transition;
    const grid = opening ? transition.grid : scene(root, transition.id, true);
    const media = opening && root.querySelector('.index-viewer-media');
    if (!grid || (opening && !media) || !grid.rect.width || !grid.rect.height) return;
    const hero = fit(opening ? media.getBoundingClientRect() : transition.hero, grid.ratio);
    if (!hero.width || !hero.height) return;

    const overlay = document.createElement('div');
    overlay.className = 'index-zoom-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const backdrop = document.createElement('div');
    backdrop.className = 'index-zoom-backdrop';
    overlay.append(backdrop);
    for (const picture of grid.pictures) copyPicture(backdrop, picture.src, picture.rect);
    const featured = copyPicture(overlay, opening ? grid.src : transition.src || grid.src, grid.rect, 'index-zoom-picture');
    page.append(overlay);
    const scaleX = hero.width / grid.rect.width;
    const scaleY = hero.height / grid.rect.height;
    const zoom = `translate(${hero.x - grid.rect.x * scaleX}px, ${hero.y - grid.rect.y * scaleY}px) scale(${scaleX}, ${scaleY})`;
    const duration = opening ? 440 : 390;
    const timing = {duration, easing: 'cubic-bezier(.22,.75,.22,1)', fill: 'both',
      direction: opening ? 'normal' : 'reverse'};
    const animations = [
      backdrop.animate([{transform:'none',opacity:1}, {transform:zoom,opacity:0}], timing),
      featured.animate([{transform:'none',opacity:1}, {transform:transform(grid.rect, hero),opacity:1}], timing),
    ];
    const liveSurface = opening ? media : root.querySelector('.index-grid');
    animations.push(liveSurface.animate([{opacity:0}, {opacity:0,offset:.87}, {opacity:1}], {duration,fill:'both'}));
    if (opening) animations.push(featured.animate([{opacity:1}, {opacity:1,offset:.82}, {opacity:0}], {duration,fill:'both'}));

    const clean = () => {
      overlay.remove();
      for (const animation of animations) animation.cancel();
      if (stop === clean) stop = () => {};
    };
    stop = clean;
    Promise.all(animations.map(animation => animation.finished)).then(clean, clean);
  }

  return {capture, play, cancel: () => stop()};
}
