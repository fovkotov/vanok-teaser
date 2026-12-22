import { responsive } from './responsive.mjs?v=20';
import { gridAssets, avifGrid } from './grid.mjs?v=dec19';
import { types, plan, duplicateWorks, withoutDuplicates } from './model.mjs?v=tag-list-22';
import { mediaRatios } from './media-ratios.mjs?v=asset-ratios';
import { boardPin, mountDarts } from './index-darts.mjs?v=board-insets';
import { mountDartThrow } from './index-dart-throw.mjs?v=packed-grid';
import { mountIndexZoom } from './index-zoom.mjs?v=20';
import { revealPoster } from '../design/case-covers/poster-reveal.js?v=original-art';

const vinylDiscs = new Set([
  'design/case-covers/preview-assets/euphoria/a521a.webp',
  'design/case-covers/preview-assets/glukoza/77c21.webp',
]);

const glukozaWordmarkId = 'figma-1054-25003';

const vectorOriginals = new Map([
  ['catalog/assets/figma-1054-25003.webp', 'catalog/assets/figma-1054-25003.svg'],
  ['catalog/assets/figma-1054-21049.webp', 'catalog/assets/figma-1054-21049.svg'],
]);


function catalogAssetPath(source) {
  if (!source) return '';
  const path = source.split(/[?#]/, 1)[0];
  return path.replace(/^(?:https?:\/\/(?:www\.)?vanokregular\.com)?\/scroll-hybrid\//, '');
}

function isSvg(source) {
  return typeof source === 'string' &&
    (/\.svg(?:$|[?#])/i.test(source) || /^data:image\/svg\+xml[;,]/i.test(source));
}

function originalArtwork(source) {
  return vectorOriginals.get(catalogAssetPath(source)) ?? source;
}

function artworkPreview(file) {
  if (!file) return '';
  if (file.kind === 'image') {
    const original = originalArtwork(file.src);
    return isSvg(original) ? original : originalArtwork(file.preview || original);
  }
  return file.preview || '';
}

export function mountIndex(page, initialCatalog) {
  const back = page.querySelector('.index-back');
  const boardUrl = back.href;
  const root = document.createElement('section');
  root.className = 'index-content';
  root.hidden = true;
  page.append(root);
  const chrome = page.querySelector('.index-list-nav');
  const header = chrome.closest('header');
  const sidebar = element('aside');
  root.before(sidebar);
  sidebar.className = 'index-sidebar';
  sidebar.hidden = true;
  sidebar.innerHTML = `<div class="index-dart-station">
    <svg class="index-darts" viewBox="0 0 128 128" role="img" tabindex="0" aria-label="Dartboard. Drag or use arrow keys to rotate">
      <image class="index-darts-fallback" href="${new URL('./assets/darts.svg', import.meta.url)}" x="15.6" y="15.6" width="96.8" height="96.8" />
      <g class="index-darts-board" transform="translate(64 64) scale(.814)">
        <circle class="index-darts-bull" r="9" fill="none" />
      </g>
    </svg>
    <button class="index-dart-launch" type="button" aria-label="Drag to throw a dart">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 19 14 13 12 13 22 11 22 11 12 5 14Z" /></svg>
    </button>
  </div>
  <div class="index-sidebar-controls">
    <div class="index-category-preview" aria-hidden="true"></div>
    <label class="index-scale"><input type="range" min="0" max="15" value="12"><span>Grid size</span></label>
  </div>`;
  const preview = sidebar.querySelector('.index-category-preview');
  const dartStation = sidebar.querySelector('.index-dart-station');
  const zoom = mountIndexZoom(page, root);
  const scale = sidebar.querySelector('input');
  const controls = scale.closest('.index-sidebar-controls');
  const services = element('button', '', controls);
  services.className = 'index-services-trigger';
  services.type = 'button';
  services.setAttribute('aria-haspopup', 'dialog');
  services.setAttribute('aria-controls', 'index-services');
  services.setAttribute('aria-expanded', 'false');
  element('span', '', services).className = 'index-services-icon';
  const servicesLabel = element('span', 'Services', services);
  const servicesDialog = element('dialog', '', page);
  servicesDialog.id = 'index-services';
  servicesDialog.className = 'index-services-dialog';
  servicesDialog.tabIndex = -1;
  servicesDialog.setAttribute('aria-label', 'Services');
  const servicesPanel = element('div', '', servicesDialog);
  servicesPanel.className = 'index-services-panel';
  const closeServices = element('button', '', servicesDialog);
  closeServices.className = 'index-services-close';
  closeServices.type = 'button';
  closeServices.setAttribute('aria-label', 'Close Services');
  const filters = element('nav');
  scale.parentElement.before(filters);
  filters.className = 'index-filters';
  filters.setAttribute('aria-label', 'Work types');
  filters.hidden = true;
  const filterLinks = new Map();
  chrome.querySelector('.index-all').href = new URL('#/index', location.href).href;
  for (const type of ['All', ...types]) {
    const filterLink = link(type, type === 'All' ? '#/index' : '#/index?type=' + encodeURIComponent(type), filters);
    filterLink.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') showPreview(type);
    });
    filterLink.addEventListener('pointerleave', hidePreview);
    filterLink.addEventListener('focus', () => {
      if (filterLink.matches(':focus-visible')) showPreview(type);
    });
    filterLink.addEventListener('blur', hidePreview);
    filterLink.addEventListener('click', event => {
      if (servicesDialog.open && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        if (services.getAttribute('aria-expanded') === 'true') selectService(type, filterLink.hash);
      }
    });
    filterLinks.set(type, filterLink);
  }
  const filterDot = element('span', '', filters);
  filterDot.className = 'index-filter-dot';
  filterDot.setAttribute('aria-hidden', 'true');
  const labelRange = document.createRange();
  let dotAnimation;

  function setActiveFilter(selected) {
    for (const [label, filterLink] of filterLinks) {
      if (label === selected) filterLink.setAttribute('aria-current', 'page');
      else filterLink.removeAttribute('aria-current');
    }
  }

  function positionFilterDot(animate = false) {
    if (mobile.matches && !servicesDialog.open) return;
    const active = filters.querySelector('[aria-current="page"]');
    if (!active || filters.hidden) return;
    const thumbSize = mobile.matches ? 24 : Number.parseFloat(getComputedStyle(scale).fontSize) * 1.2;
    filterDot.style.setProperty('--filter-dot-size', thumbSize + 'px');
    labelRange.selectNodeContents(active);
    const label = labelRange.getBoundingClientRect();
    const bounds = filters.getBoundingClientRect();
    const x = label.right - bounds.left + filters.scrollLeft + 'px';
    const y = label.top + label.height / 2 - bounds.top + filters.scrollTop + 'px';
    if (filterDot.style.getPropertyValue('--dot-x') === x &&
        filterDot.style.getPropertyValue('--dot-y') === y) return dotAnimation;

    const fly = animate && filterDot.hasAttribute('data-positioned') && !reducedMotion.matches;
    const from = fly ? getComputedStyle(filterDot).transform : null;
    dotAnimation?.cancel();
    filterDot.style.setProperty('--dot-x', x);
    filterDot.style.setProperty('--dot-y', y);
    filterDot.setAttribute('data-positioned', '');
    if (fly) {
      dotAnimation = filterDot.animate(
        [from, getComputedStyle(filterDot).transform].map(transform => ({transform})),
        {duration:280, easing:'cubic-bezier(.22, 1, .36, 1)'},
      );
    }
    return fly ? dotAnimation : undefined;
  }

  new ResizeObserver(() => positionFilterDot()).observe(filters);
  const positions = new Map();
  const mobile = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait) and (pointer: coarse)');
  const desktopGridSizes = {Logotypes:15, Letterings:14};
  const gridSizes = new Map();
  function gridSizeKey(filter) {
    if (mobile.matches) return 'mobile';
    return Object.hasOwn(desktopGridSizes, filter) ? filter : 'desktop';
  }
  function restoreGridSize(filter) {
    const key = gridSizeKey(filter);
    scale.value = String(gridSizes.get(key) ?? desktopGridSizes[key] ?? (mobile.matches ? 8 : 12));
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileFilterOrder = [
    'All', 'Typefaces', 'Logotypes', 'Titles', 'Covers',
    'Posters', 'Clothes', 'Letterings', 'Objects', 'Tools', 'Art-Direction',
  ];
  const servicesClosed = 'inset(0 -12px 100% -12px round 0 0 24px 24px)';
  const servicesOpen = 'inset(0 -12px 0 -12px round 0 0 0 0)';
  const servicesTiming = {duration:300, easing:'cubic-bezier(.5, .3, 0, 1)', fill:'both'};
  let servicesAnimation;
  let servicesSelection = 0;

  async function selectService(type, hash) {
    const selection = ++servicesSelection;
    setActiveFilter(type);
    const flight = positionFilterDot(true);
    if (flight) await flight.finished.catch(() => {});
    if (selection !== servicesSelection || !servicesDialog.open) return;
    dismissServices();
    location.hash = hash;
  }

  function dismissServices(immediately = false) {
    if (!servicesDialog.open) return;
    servicesSelection++;
    services.setAttribute('aria-expanded', 'false');
    const from = getComputedStyle(servicesDialog).clipPath;
    servicesAnimation?.cancel();
    if (immediately || reducedMotion.matches) {
      servicesDialog.close();
      return;
    }
    servicesAnimation = servicesDialog.animate(
      {clipPath:[from === 'none' ? servicesOpen : from, servicesClosed]}, servicesTiming,
    );
    servicesAnimation.onfinish = () => servicesDialog.close();
  }
  services.addEventListener('click', () => {
    if (servicesDialog.open) return;
    setActiveFilter(current?.filter);
    servicesDialog.showModal();
    positionFilterDot();
    servicesDialog.focus({preventScroll:true});
    dartStation.querySelector('.index-darts').dispatchEvent(new Event('refresh-darts'));
    services.setAttribute('aria-expanded', 'true');
    if (!reducedMotion.matches) {
      servicesAnimation = servicesDialog.animate({clipPath:[servicesClosed, servicesOpen]}, servicesTiming);
    }
  });
  closeServices.addEventListener('click', () => dismissServices());
  servicesDialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismissServices();
  });
  servicesDialog.addEventListener('close', () => {
    servicesAnimation?.cancel();
    dotAnimation?.cancel();
    resetDartThrow();
    services.setAttribute('aria-expanded', 'false');
    if (mobile.matches && !page.hidden && !sidebar.hidden) services.focus({preventScroll:true});
  });
  function placeSidebar() {
    if (mobile.matches) {
      root.prepend(header, sidebar);
      servicesPanel.prepend(filters);
      servicesPanel.append(dartStation);
    } else {
      dismissServices(true);
      root.before(header, sidebar);
      scale.parentElement.before(filters);
      sidebar.prepend(dartStation);
    }
    const order = mobile.matches ? mobileFilterOrder : ['All', ...types];
    for (const label of order) filters.insertBefore(filterLinks.get(label), filterDot);
  }
  function clearContent() {
    tileObserver.disconnect();
    retinaGrid.disconnect();
    if (packedGrid) {
      packedGridObserver.disconnect();
      packedGrid = null;
    }
    root.replaceChildren(...(mobile.matches ? [header, sidebar] : []));
  }
  placeSidebar();
  const endpoint = document.querySelector('meta[name="catalog-api"]')?.content;
  const snapshot = document.querySelector('meta[name="catalog-snapshot"]')?.content;
  let catalog, request, current;
  let orderedWorks;
  let packedGrid;
  let packedOrder;
  let packedLayoutFrame;
  const measuredGridRatios = new Map();
  const packedGridObserver = new ResizeObserver(() => {
    if (packedGrid?.grid.isConnected && packedGrid.grid.clientWidth !== packedGrid.width) {
      layoutPackedGrid(packedGrid.grid, packedGrid.columns);
    }
  });
  let relatedStrip;
  let pendingRelatedSlide;
  let previewType;
  const filterPreviews = new Map();
  let resizeFrame;
  page.addEventListener('wheel', event => {
    if (!current || current.id || servicesDialog.open || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        root.contains(event.target) || !event.deltaY) return;
    const pixelsPerUnit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? root.clientHeight : 1;
    if (event.cancelable) event.preventDefault();
    root.scrollTop += event.deltaY * pixelsPerUnit;
  }, {passive: false});
  const resetDartThrow = mountDartThrow(page, dartStation.querySelector('.index-dart-launch'), boardPin);
  mountDarts(dartStation.querySelector('.index-darts'), root).catch(error => {
    console.warn('Could not animate the darts artwork.', error);
  });
  scale.addEventListener('input', () => {
    if (current && !current.id) gridSizes.set(gridSizeKey(current.filter), scale.valueAsNumber);
    if (!current || current.id || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      if (!current || current.id) return;
      positions.set(current.filter, root.scrollTop);
      render(true);
    });
  });
  let catalogChanged = false;
  let refreshing = false;
  const updates = endpoint && typeof BroadcastChannel === 'function' ? new BroadcastChannel('vanok-index') : null;
  const catalogCacheKey = 'index-catalog:' + (endpoint || snapshot);
  function rememberCatalog(data) {
    try {
      sessionStorage.setItem(catalogCacheKey, JSON.stringify({saved:Date.now(),data}));
    } catch {
      // Storage can be disabled or full.
    }
  }

  function cachedGrid() {
    if (current?.id || !initialCatalog) return;
    try {
      const cached = JSON.parse(sessionStorage.getItem(catalogCacheKey));
      if (!cached?.saved || Date.now()-cached.saved > 30000) return;
      const data = cached.data;
      if (Array.isArray(data?.works) && data.settings?.patterns && Array.isArray(data.cases)) return data;
    } catch {
      // The public catalog request is already in flight.
    }
  }

  async function fetchCatalog() {
    if (initialCatalog) {
      const pending = initialCatalog;
      initialCatalog = undefined;
      const data = await pending;
      if (data) return data;
    }
    if (!endpoint && !snapshot) {
      const {makeSeed} = await import('./seed.mjs?v=board-previews');
      return makeSeed();
    }
    const url = endpoint ? new URL('/api/catalog', new URL(endpoint, location.href)) : new URL(snapshot, document.baseURI);
    return fetch(url, {cache:'no-cache', signal:AbortSignal.timeout(8000)}).then(response => {
      if (!response.ok) throw new Error('Catalog unavailable');
      return response.json();
    });
  }
  async function refreshCatalog() {
    if (!catalogChanged || refreshing || !current || !catalog || document.hidden) return;
    catalogChanged = false;
    refreshing = true;
    try {
      const data = await fetchCatalog();
      rememberCatalog(data);
      const updated = {...data, works: withoutDuplicates(data.works)};
      if (JSON.stringify(updated) === JSON.stringify(catalog)) return;
      catalog = updated;
      relatedStrip = null;
      if (orderedWorks) {
        const byId = new Map(catalog.works.map(work => [work.id, work]));
        orderedWorks = orderedWorks.flatMap(work => {
          const updated = byId.get(work.id);
          byId.delete(work.id);
          return updated ? [updated] : [];
        }).concat([...byId.values()]);
      }
      if (current && !current.id) positions.set(current.filter, root.scrollTop);
      zoom.cancel();
      render();
      if (!current?.id && previewType) showPreview(previewType);
    } catch (error) {
      console.warn('Could not refresh Index', error);
    } finally {
      refreshing = false;
      if (catalogChanged) refreshCatalog();
    }
  }
  updates?.addEventListener('message', event => {
    if (event.data !== 'catalog-updated') return;
    catalogChanged = true;
    refreshCatalog();
  });
  if (endpoint) {
    const sync = () => {
      if (document.hidden || !current || !catalog || refreshing) return;
      catalogChanged = true;
      refreshCatalog();
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    window.setInterval(sync, 60000);
  }
  root.addEventListener('click', event => {
    if (!current?.id || event.defaultPrevented ||
        event.target.closest('.index-related, .index-dart-station, a, button, input, textarea, select, [contenteditable="true"]') ||
        (!event.target.closest('.index-viewer-media') && document.getSelection()?.type === 'Range')) return;
    location.href = back.href;
  });
  let viewerSwipe;

  function clearViewerSwipe() {
    const swipe = viewerSwipe;
    viewerSwipe = undefined;
    if (!swipe) return;
    for (const animation of swipe.animations ?? []) animation.cancel();
    for (const part of swipe.parts) part.style.removeProperty('translate');
    swipe.preview?.remove();
  }

  function setSwipeOffset(swipe, offset) {
    swipe.offset = offset;
    const direction = offset < 0 ? 1 : -1;
    if (swipe.direction !== direction) {
      swipe.direction = direction;
      swipe.preview?.remove();
      swipe.preview = undefined;
      const work = swipe.neighbors[direction];
      if (work) {
        const preview = element('div');
        preview.className = 'index-swipe-preview';
        preview.setAttribute('aria-hidden', 'true');
        const media = element('div', '', preview);
        media.className = 'index-viewer-media';
        const file = work.media[work.previewIndex || 0];
        const source = artworkPreview(file);
        if (source) image(source, media, '', 480, true);
        else element('span', workLabel(work), media);
        const project = catalog.cases.find(item => item.id === work.caseId);
        const title = detailText(project?.title);
        if (!hasDetails(project)) {
          preview.setAttribute('data-media-only', '');
          const group = project ? 'caseId' : 'seriesId';
          const related = work[group] && catalog.works.some(item => item.id !== work.id && item[group] === work[group]);
          if (related || work.media.length > 1) preview.setAttribute('data-related', '');
        }
        if (title) {
          const rail = element('div', '', preview);
          rail.className = 'index-detail-rail';
          element('p', title, rail).className = 'index-swipe-title';
        }
        root.insertBefore(preview, swipe.view);
        swipe.preview = preview;
      }
    }

    const distance = swipe.preview ? offset : offset * .25;
    for (const part of swipe.parts) part.style.translate = `${distance}px`;
    if (swipe.preview) swipe.preview.style.translate = `${distance + direction * swipe.width}px`;
  }

  function finishViewerSwipe(direction) {
    const swipe = viewerSwipe;
    if (!swipe || swipe.animations) return;
    const advance = direction && swipe.neighbors[direction];
    if (reducedMotion.matches || swipe.axis !== 'horizontal' || swipe.offset === undefined) {
      clearViewerSwipe();
      if (advance) stepGrid(direction);
      return;
    }

    const destination = advance ? -direction * swipe.width : 0;
    const parts = swipe.preview ? [...swipe.parts, swipe.preview] : swipe.parts;
    swipe.animations = parts.map(part => {
      const end = destination + (part === swipe.preview ? swipe.direction * swipe.width : 0);
      return part.animate({translate:[part.style.translate, `${end}px`]}, {
        duration:220, easing:'cubic-bezier(.22, 1, .36, 1)', fill:'forwards',
      });
    });
    Promise.all(swipe.animations.map(animation => animation.finished)).then(() => {
      if (viewerSwipe !== swipe) return;
      if (!advance || !stepGrid(direction)) clearViewerSwipe();
    }, () => {});
  }

  root.addEventListener('touchstart', event => {
    if (viewerSwipe) {
      if (event.touches.length !== 1) finishViewerSwipe();
      return;
    }
    const view = event.target.closest('.index-detail');
    if (!mobile.matches || !current?.id || event.touches.length !== 1 || !view ||
        event.target.closest('.index-related, a, button, input, textarea, select, [contenteditable="true"]')) return;
    const {identifier, clientX, clientY} = event.touches[0];
    const parts = [...view.querySelectorAll('.index-viewer-media, .index-detail-rail')];
    if (zoom.surface) parts.push(zoom.surface);
    const works = viewerWorks(current.filter);
    const index = works.findIndex(work => work.id === current.id);
    const neighbors = index < 0 ? {} : {[-1]:works[index - 1], 1:works[index + 1]};
    viewerSwipe = {
      identifier, x:clientX, y:clientY, workId:current.id, filter:current.filter,
      view, parts, neighbors, width:root.clientWidth,
    };
  }, {passive:true});
  root.addEventListener('touchmove', event => {
    const swipe = viewerSwipe;
    if (!swipe || swipe.animations) return;
    if (event.touches.length !== 1) {
      finishViewerSwipe();
      return;
    }
    const touch = event.touches[0];
    if (touch.identifier !== swipe.identifier) return;
    const x = touch.clientX - swipe.x;
    const y = Math.abs(touch.clientY - swipe.y);
    if (!swipe.axis && Math.max(Math.abs(x),y) >= 12) {
      swipe.axis = Math.abs(x) > 1.25 * y ? 'horizontal' : 'vertical';
    }
    if (swipe.axis === 'horizontal') {
      if (event.cancelable) event.preventDefault();
      if (!reducedMotion.matches) setSwipeOffset(swipe, x);
    }
  }, {passive:false});
  root.addEventListener('touchend', event => {
    const swipe = viewerSwipe;
    if (!swipe || swipe.animations) return;
    const touch = [...event.changedTouches].find(point => point.identifier === swipe.identifier);
    if (!touch) return;
    if (swipe.workId !== current?.id || swipe.filter !== current.filter || swipe.axis !== 'horizontal') {
      clearViewerSwipe();
      return;
    }
    if (event.cancelable) event.preventDefault();
    const x = touch.clientX - swipe.x;
    const y = touch.clientY - swipe.y;
    if (!reducedMotion.matches) setSwipeOffset(swipe, x);
    const direction = Math.abs(x) >= 40 && Math.abs(x) > 1.25 * Math.abs(y) ? (x < 0 ? 1 : -1) : 0;
    finishViewerSwipe(direction);
  }, {passive:false});
  root.addEventListener('touchcancel', () => finishViewerSwipe(), {passive:true});
  document.addEventListener('keydown', event => {
    if (page.hidden || !current || servicesDialog.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest('video, textarea, input, [contenteditable="true"]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      location.href = back.href;
    } else if (current.id && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      if (mobile.matches ? stepGrid(direction) : stepRelated(direction)) event.preventDefault();
    }
  });

  function stepRelated(direction) {
    const links = [...root.querySelectorAll('.index-related a[data-work-id]')];
    if (links.length > 1) {
      const index = links.findIndex(a => a.dataset.workId === current.id);
      const destination = links[index + direction];
      if (!destination) return false;
      pendingRelatedSlide = {id:destination.dataset.workId, left:destination.parentElement.scrollLeft};
      location.hash = destination.hash;
      return true;
    }
    return stepGrid(direction, true);
  }

  function gridWorks(filter) {
    if (!orderedWorks) {
      orderedWorks = [...catalog.works];
      for (let index = orderedWorks.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [orderedWorks[index], orderedWorks[other]] = [orderedWorks[other], orderedWorks[index]];
      }
    }
    return orderedWorks.filter(work => visibleInFilter(work, filter));
  }

  function viewerWorks(filter) {
    const works = gridWorks(filter);
    if (packedOrder?.filter !== filter) return works;
    const indexes = packedOrder.indexes;
    return works.sort((a, b) => (indexes.get(a.id) ?? Infinity) - (indexes.get(b.id) ?? Infinity));
  }

  function stepGrid(direction, wrap = false) {
    if (!catalog) return false;
    const {id, filter} = current;
    const works = wrap && !orderedWorks ? catalog.works.filter(work => visibleInFilter(work, filter)) : viewerWorks(filter);
    const index = works.findIndex(work => work.id === id);
    const next = wrap
      ? index < 0 ? works.at(direction > 0 ? 0 : -1) : works[(index + direction + works.length) % works.length]
      : index < 0 ? undefined : works[index + direction];
    if (!next || next.id === id) return false;
    const suffix = filter === 'All' ? '' : '?type=' + encodeURIComponent(filter);
    location.hash = '#/index/work/' + encodeURIComponent(next.id) + suffix;
    return true;
  }

  function workLabel(work) {
    const type = work.primary || 'Work';
    return Number.isInteger(work.seriesPosition) ? `${type}, part ${work.seriesPosition + 1}` : type;
  }

  function visibleInFilter(work, filter) {
    return filter === 'All' || work.types.includes(filter);
  }
  const visibleVideos = new Set();
  const playingVideos = new Set();
  let scrollEndTimer;
  let scrolling = false;
  root.addEventListener('scroll', () => {
    if (!mobile.matches || current?.id) return;
    if (!scrolling) {
      scrolling = true;
      stopPosterPrint?.();
    }
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(() => {
      scrolling = false;
    }, 140);
  }, {passive:true});
  function updateGridPlayback() {
    const next = new Set(current?.id || document.hidden || reducedMotion.matches ? [] :
      [...visibleVideos].filter(clip => clip.isConnected && clip !== zoom.surface)
        .slice(0, mobile.matches ? 3 : 6));
    for (const clip of playingVideos) {
      if (next.has(clip)) continue;
      if (clip !== zoom.surface) clip.pause();
      playingVideos.delete(clip);
    }
    for (const clip of next) {
      if (playingVideos.has(clip)) continue;
      playingVideos.add(clip);
      activateGridVideo(clip);
      clip.play().catch(() => {});
    }
  }
  const videoObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (isIntersecting && intersectionRatio >= 0.001) {
        if (target.dataset.poster && !target.poster) {
          const preview = new Image();
          preview.onload = () => {
            if (target.readyState < 2) target.poster = preview.src;
            delete target.dataset.loading;
          };
          preview.onerror = () => {
            if (!target.isConnected) return;
            target.preload = 'auto';
            activateGridVideo(target);
          };
          preview.src = target.dataset.poster;
          delete target.dataset.poster;
        }
        visibleVideos.add(target);
      } else visibleVideos.delete(target);
    }
    updateGridPlayback();
  }, {root, threshold: 0.001});
  function resetGridPlayback() {
    videoObserver.disconnect();
    visibleVideos.clear();
    updateGridPlayback();
  }
  document.addEventListener('visibilitychange', updateGridPlayback);
  reducedMotion.addEventListener('change', updateGridPlayback);
  let nextPosterPrint = 0;
  let printOnReturn = false;
  let stopPosterPrint;
  const posterObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || current?.id) continue;
      posterObserver.unobserve(target);
      if (reducedMotion.matches) continue;
      if (scrolling) continue;
      if (!printOnReturn && (Date.now() < nextPosterPrint || Math.random() >= 1 / 5)) continue;
      printOnReturn = false;
      nextPosterPrint = Date.now() + (5 + Math.random() * 3) * 1000;
      stopPosterPrint?.();
      stopPosterPrint = revealPoster(target, target.currentSrc || target.src, {restoreOnEnd: true});
    }
  }, {root, threshold: .6});

  function element(tag, value, parent) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    parent?.append(node);
    return node;
  }

  function link(label, href, parent) {
    const node = element('a', label, parent);
    node.href = href.startsWith('#') ? new URL(href, location.href).href : href;
    return node;
  }

  function previewUrl(source, width) {
    const localPreview = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    if (!localPreview && !/^(?:www\.)?vanokregular\.com$/.test(location.hostname)) return source;
    const url = new URL(source, document.baseURI);
    if (localPreview && url.origin !== 'https://vanokregular.com') return source;
    if (url.origin !== location.origin && url.origin !== 'https://vanokregular.com') return source;
    if (!/^\/scroll-hybrid\/(?:catalog\/assets|design\/case-covers)\//.test(url.pathname) ||
        !/\.(?:jpe?g|webp)$/i.test(url.pathname)) return source;
    const params = new URLSearchParams({url:url.pathname + url.search, w:String(width), fm:'webp', q:'82'});
    return url.origin + '/.netlify/images?' + params;
  }

  function derivative(src, variant) {
    if (!src || /[?#]/.test(src)) return;
    const hash = gridAssets[catalogAssetPath(src)];
    if (hash) return new URL('./grid/' + hash + variant, import.meta.url).href;
  }

  // At fullscreen use only losslessly encoded derivatives with enough
  // physical pixels for the contained artwork. Always keep the source fallback.
  function displaySizes(img, src) {
    const variants = responsive[gridAssets[catalogAssetPath(src)]];
    if (!variants || /[?#]/.test(src)) return;
    const [width,height,...sizes] = variants;
    const candidates = sizes.filter(w => w > 960).map(w => derivative(src, '-r1-'+w+'.webp')+' '+w+'w');
    if (!candidates.length) return;
    img.sizes = 'min(100vw, '+Math.ceil(width / height * 100)+'vh)';
    img.srcset = [...candidates, src+' '+width+'w'].join(', ');
  }

  const retinaGrid = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!target.isConnected || target.closest('[data-featured]')) continue;
      const img = target.querySelector('img');
      if (!img || contentRect.width * devicePixelRatio <= 480) continue;
      retinaGrid.unobserve(target);
      const large = new Image();
      large.fetchPriority = 'low';
      large.src = target.dataset.retina;
      large.decode().then(() => {
        if (target.isConnected && !target.closest('[data-featured]')) img.src = large.src;
      }).catch(() => {});
    }
  });

  // Keep the sharpest recently decoded preview. Never let a Related tile
  // downgrade a cached grid image, or retain an unbounded number of bitmaps.
  const available = new Map();
  function remember(key, img) {
    if (!key || !img.naturalWidth || img.naturalWidth * img.naturalHeight > 1200000) return;
    if (available.get(key)?.naturalWidth > img.naturalWidth) return;
    available.delete(key);
    available.set(key, img.isConnected ? {src:img.currentSrc || img.src, naturalWidth:img.naturalWidth} : img);
    if (available.size > 24) available.delete(available.keys().next().value);
  }
  function previewSource(file) {
    const key = artworkPreview(file);
    return available.get(key)?.src || derivative(key, '-480.webp') || file.display ||
      (key !== (file.webSrc || file.src) ? key : '');
  }
  let pendingStill;
  function showStill(file, media, alt) {
    const source = originalArtwork(file.webSrc || file.src);
    const img = image(source, media, alt, undefined, true);
    pendingStill = img;
    const frame = img.parentElement;
    const preview = previewSource(file);
    if (!preview || preview === source) return;
    const small = new Image();
    small.alt = '';
    small.className = 'index-low-res';
    small.src = preview;
    frame.prepend(small);
    small.decode().then(() => {
      if (frame.dataset.state === 'loading' && small.isConnected) frame.dataset.preview = '';
    }).catch(() => {});
  }

  const warming = new Map();
  function warmPreview(file) {
    if (!file || navigator.connection?.saveData || document.hidden) return;
    const key = artworkPreview(file);
    if (available.get(key)?.naturalWidth >= 480 || warming.has(key) || warming.size >= 2) return;
    const url = derivative(key, '-480.webp') || file.preview;
    if (!url || url === file.src) return;
    const img = new Image();
    warming.set(key, img);
    img.fetchPriority = 'low';
    img.src = url;
    img.decode().then(() => remember(key, img)).catch(() => {}).finally(() => warming.delete(key));
  }
  let warmTimer;
  function warmNeighbors(work) {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(() => {
      if (current?.id !== work.id) return;
      const siblings = work.caseId ? catalog.works.filter(w => w.caseId === work.caseId) : gridWorks(current.filter);
      const at = siblings.indexOf(work);
      if (at < 0) return;
      for (const step of [1,-1]) {
        const item = siblings[(at + step + siblings.length) % siblings.length];
        if (item !== work) warmPreview(item.media[item.previewIndex || 0]);
      }
    }, 250);
  }

  function upgradeZoom(surface, preview, file, id) {
    const source = originalArtwork(file.webSrc || file.src);
    if (preview.currentSrc === new URL(source, document.baseURI).href && preview.naturalWidth) return;
    const full = new Image();
    full.alt = '';
    full.className = preview.className;
    full.classList.add('index-full-image');
    full.fetchPriority = 'high';
    pendingStill = full;
    displaySizes(full, source);
    full.src = source;
    const active = () => zoom.surface === surface && current?.id === id && pendingStill === full;
    full.decode().then(() => {
      if (active()) surface.append(full);
    }).catch(() => {
      if (!active()) return;
      zoom.cancel();
      render();
    });
  }

  function image(src, parent, alt = '', previewWidth, priority = false) {
    const frame = element('span', '', parent);
    frame.className = 'index-image';
    frame.dataset.state = 'loading';
    const img = element('img', '', frame);
    img.alt = alt;
    img.loading = priority ? 'eager' : 'lazy';
    if (priority) img.fetchPriority = 'high';
    img.decoding = 'async';
    const asset = catalogAssetPath(src);
    img.classList.toggle('index-vinyl', vinylDiscs.has(asset));
    const source = originalArtwork(src);
    img.toggleAttribute('data-vector', isSvg(source));
    const thumb = previewWidth && previewWidth <= 480 && !isSvg(source)
      ? derivative(source, previewWidth <= 240 ? '-192.webp' : '-480.webp') : null;
    const avif = thumb && previewWidth === 480 && avifGrid.has(gridAssets[asset]);
    const optimized = avif ? thumb.replace(/webp$/, 'avif') : thumb || (previewWidth ? previewUrl(source, previewWidth) : source);
    img.addEventListener('load', async () => {
      if (!previewWidth) {
        try { await img.decode(); } catch { if (!img.naturalWidth) return; }
      }
      frame.dataset.state = 'ready';
      delete frame.dataset.preview;
      frame.querySelector('.index-low-res')?.remove();
      if (previewWidth && img.isConnected) remember(src, img);
    });
    img.addEventListener('error', () => {
      if (!img.hasAttribute('src')) return;
      if (!previewWidth && img.hasAttribute('srcset')) {
        img.removeAttribute('srcset');
        img.src = source;
        return;
      }
      if (avif && img.src === optimized) {
        img.src = thumb;
        return;
      }
      if (previewWidth && img.getAttribute('src') !== source) {
        img.removeAttribute('srcset');
        img.removeAttribute('sizes');
        img.src = source;
        return;
      }
      frame.dataset.state = 'error';
      if (!previewWidth) {
        const retry = element('button', 'Retry', frame);
        retry.type = 'button';
        retry.className = 'index-image-error';
        retry.onclick = () => {
          retry.remove();
          frame.dataset.state = 'loading';
          // WebKit can reuse the failed request for an unchanged URL.
          const url = new URL(source, document.baseURI);
          url.searchParams.set('retry', Date.now());
          img.src = url.href;
        };
        return;
      }
      if (!frame.querySelector('.index-image-error')) {
        element('span', 'Image unavailable', frame).className = 'index-image-error';
      }
    });
    if (!thumb && previewWidth === 480 && optimized !== source) {
      img.sizes = 'auto, (max-width: 700px) 48vw, 32vw';
      img.srcset = [240, 480, 800].map(width => `${previewUrl(source, width)} ${width}w`).join(', ');
    }
    if (!previewWidth) displaySizes(img, source);
    if (thumb && previewWidth === 480 && responsive[gridAssets[asset]]?.includes(960) &&
        parent.matches('.index-grid a, a[data-work-id]')) {
      frame.dataset.retina = derivative(source, '-r1-960.webp');
      retinaGrid.observe(frame);
    }
    img.src = optimized;
    return img;
  }

  function activateGridVideo(node) {
    if (!node.getAttribute('src') && node.dataset.source) node.src = node.dataset.source;
  }

  function video(file, parent, autoplay, grid = false) {
    const node = element('video', '', parent);
    node.muted = node.defaultMuted = node.playsInline = node.loop = true;
    node.preload = autoplay ? 'auto' : 'none';
    const source = file.webSrc || file.src;
    const poster = file.preview && (available.get(file.preview)?.src || derivative(file.preview, '-480.webp') || previewUrl(file.preview, grid ? 480 : 800));
    if (grid) {
      node.dataset.loading = '';
      if (!poster) node.preload = 'metadata';
      node.addEventListener('loadeddata', () => { delete node.dataset.loading; }, {once:true});
      node.dataset.source = file.clip || derivative(file.src, '.mp4') || source;
      if (node.dataset.source !== source) {
        node.addEventListener('error', () => {
          if (node.src === node.dataset.source) {
            node.dataset.source = source;
            node.src = source;
            if (playingVideos.has(node)) node.play().catch(() => {});
          }
        }, {once:true});
      }
      if (poster) node.dataset.poster = poster;
    } else {
      if (poster) {
        const still = new Image();
        still.onload = () => {
          if (node.readyState >= 2) return;
          node.poster = poster;
        };
        still.src = poster;
      }
      node.src = source;
    }
    node.autoplay = autoplay;
    return node;
  }

  function showPreview(type) {
    if (sidebar.hidden || mobile.matches) return;
    previewType = type;
    if (!catalog) return;
    let cached = filterPreviews.get(type);
    if (!cached || !catalog.works.some(work => work.id === cached.id && visibleInFilter(work, type))) {
      const choices = catalog.works
        .filter(work => visibleInFilter(work, type))
        .map(work => ({work, file: work.media[work.previewIndex || 0]}))
        .filter(({file}) => file && (file.kind === 'video' || file.kind === 'image' || file.preview));
      const choice = choices[Math.floor(Math.random() * choices.length)];
      if (!choice) {
        preview.querySelector('video')?.pause();
        preview.replaceChildren();
        filterPreviews.delete(type);
        return;
      }

      const {work, file} = choice;
      const staging = document.createDocumentFragment();
      if (file.kind === 'video' && (!reducedMotion.matches || !file.preview)) {
        const clip = video(file, staging, !reducedMotion.matches);
        if (clip.poster) clip.dataset.state = 'ready';
        else clip.addEventListener('loadeddata', () => { clip.dataset.state = 'ready'; }, {once: true});
      } else {
        image(artworkPreview(file), staging, '', 320).loading = 'eager';
      }
      cached = {id:work.id, element:staging.firstElementChild};
      filterPreviews.set(type, cached);
    }

    if (preview.firstElementChild === cached.element) return;
    preview.querySelector('video')?.pause();
    preview.replaceChildren(cached.element);
    if (cached.element.tagName === 'VIDEO' && !reducedMotion.matches) {
      cached.element.play().catch(() => {});
    }
  }

  function hidePreview() {
    previewType = undefined;
    preview.querySelector('video')?.pause();
    preview.replaceChildren();
  }

  function centerTile(nav, tile) {
    return tile.offsetLeft - (nav.clientWidth - tile.offsetWidth) / 2;
  }

  function relatedThumbnail(nav, tile, file, fallback) {
    const preview = artworkPreview(file);
    if (!preview) {
      tile.textContent = fallback;
      return;
    }
    tile.addEventListener('pointerenter', () => warmPreview(file), {passive:true});
    const img = image(file.small || preview, tile, '', 240);
    if (file.small) img.addEventListener('load', () => remember(preview, img));
    img.fetchPriority = 'low';
    if (tile.matches('a')) return;
    const ratio = mediaRatios[catalogAssetPath(preview)] || (file.width && file.height && file.width / file.height);
    if (ratio) tile.style.setProperty('--related-ratio', ratio);
    if (!ratio) img.addEventListener('load', () => {
      if (!img.naturalHeight) return;
      const measured = String(img.naturalWidth / img.naturalHeight);
      if (tile.style.getPropertyValue('--related-ratio') === measured) return;
      const bounds = nav.getBoundingClientRect();
      const center = bounds.left + bounds.width / 2;
      const centered = [...nav.children].find(item => {
        const rect = item.getBoundingClientRect();
        return rect.left <= center && rect.right >= center;
      });
      for (const match of nav.children) {
        if (match.dataset.slideId === tile.dataset.slideId) match.style.setProperty('--related-ratio', measured);
      }
      if (centered) nav.scrollLeft = centerTile(nav, centered);
    }, {once: true});
  }

  function createRelatedStrip(items, label, createTile, loop = false) {
    const nav = element('nav');
    nav.className = 'index-related index-related-strip';
    nav.setAttribute('aria-label', label);
    const originals = items.map((item, index) => createTile(nav, item, index));
    nav.append(...originals);
    if (loop && originals.length > 1) {
      function copies() {
        return items.map((item, index) => {
          const copy = createTile(nav, item, index);
          copy.dataset.loopCopy = '';
          copy.setAttribute('aria-hidden', 'true');
          copy.tabIndex = -1;
          return copy;
        });
      }
      nav.prepend(...copies());
      nav.append(...copies());
      let settleTimer;
      nav.addEventListener('scroll', () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          if (!nav.isConnected) return;
          const first = originals[0];
          const nextCycle = nav.children[originals.length * 2];
          const width = nextCycle.offsetLeft - first.offsetLeft;
          if (!width) return;
          const center = nav.scrollLeft + nav.clientWidth / 2;
          if (center < first.offsetLeft) nav.scrollLeft += width;
          else if (center >= nextCycle.offsetLeft) nav.scrollLeft -= width;
        }, 150);
      }, {passive: true});
    }
    return {nav, originals};
  }

  function detailText(text) {
    const value = text?.trim();
    return value === '—' ? '' : value;
  }

  function hasDetails(project) {
    return ['title', 'indexDescription', 'client', 'team', 'services', 'date'].some(key => detailText(project?.[key]));
  }

  function renderDetailsTable(aside, project, labels) {
    const fields = Object.entries(labels)
      .map(([label, key]) => ({label, key, value:detailText(project?.[key])}))
      .filter(({value}) => value);
    if (!fields.length) return;
    const table = element('dl', '', aside);
    for (const {label, key, value} of fields) {
      element('dt', label, table);
      const cell = element('dd', '', table);
      if (key === 'team') {
        for (const person of value.split(/\n\s*\n/)) {
          const [name, ...roles] = person.split(/\r?\n/);
          const entry = element('div', name, cell);
          entry.className = 'index-team-member';
          if (roles.length) element('div', roles.join('\n'), entry).className = 'index-team-role';
        }
      } else {
        cell.textContent = key === 'services' ? value.replace(/,\s*/g, '\n') : value;
      }
    }
  }

  function layoutPackedGrid(grid, columns) {
    grid.style.setProperty('--packed-columns', columns);
    const styles = getComputedStyle(grid);
    const width = grid.clientWidth;
    const gap = parseFloat(styles.columnGap);
    const rowHeight = parseFloat(styles.gridAutoRows);
    const trackWidth = Math.max(1, (width - (columns - 1) * gap) / columns);
    if (packedGrid?.grid !== grid) {
      packedGridObserver.disconnect();
      packedGridObserver.observe(grid);
    }
    packedGrid = {grid, columns, width};
    const tiles = [...grid.children];
    const wordmarkIndex = tiles.findIndex(tile => tile.dataset.workId === glukozaWordmarkId);
    const heights = Array(columns).fill(0);
    const accentInterval = 5;
    const openSpaces = [];
    let accent;

    function tileRows(index, size) {
      const ratio = Number(tiles[index].style.getPropertyValue('--media-ratio'));
      const artWidth = (trackWidth + gap) * size - gap;
      return Math.max(1, Math.ceil((artWidth / ratio + gap) / rowHeight));
    }

    function placeSingle(rows, skyline, spaces) {
      const available = spaces.find(space => space.end - space.row >= rows);
      if (available) {
        const {start, row} = available;
        available.row += rows;
        return {start, row};
      }
      const row = Math.min(...skyline);
      const start = skyline.indexOf(row);
      skyline[start] += rows;
      return {start, row};
    }

    function findWidePlacement(skyline, size) {
      let best;
      for (let start = 0; start + size <= columns; start++) {
        const neighbors = skyline.slice(start, start + size);
        const row = Math.max(...neighbors);
        const emptyRows = neighbors.reduce((total, height) => total + row - height, 0);
        if (!best || emptyRows < best.emptyRows || (emptyRows === best.emptyRows && row < best.row)) {
          best = {start, row, emptyRows};
        }
      }
      return best;
    }

    function chooseAccent(first) {
      const preview = [...heights];
      const spaces = openSpaces.map(space => ({...space}));
      let best;
      // Try each work in this group before placing it, keeping the tightest fit.
      for (let index = first; index < first + accentInterval; index++) {
        const placement = findWidePlacement(preview, 2);
        if (!best || placement.emptyRows <= best.emptyRows) best = {...placement, index};
        placeSingle(tileRows(index, 1), preview, spaces);
      }
      return best;
    }

    tiles.forEach((tile, index) => {
      if (columns > 1 && index % accentInterval === 0) {
        const groupEnd = index + accentInterval;
        const hasWordmark = wordmarkIndex >= index && wordmarkIndex < groupEnd;
        accent = !hasWordmark && groupEnd <= tiles.length ? chooseAccent(index) : undefined;
      }
      const isWordmark = index === wordmarkIndex;
      const size = isWordmark ? Math.min(3, columns) : accent?.index === index ? 2 : 1;
      const rows = tileRows(index, size);
      let start;
      let row;
      if (size === 1) {
        ({start, row} = placeSingle(rows, heights, openSpaces));
      } else {
        ({start, row} = isWordmark ? findWidePlacement(heights, size) : accent);
        for (let column = start; column < start + size; column++) {
          if (heights[column] < row) openSpaces.push({start: column, row: heights[column], end: row});
        }
        heights.fill(row + rows, start, start + size);
      }
      tile.style.gridColumn = `${start + 1} / span ${size}`;
      tile.style.gridRow = `${row + 1} / span ${rows}`;
    });
  }

  function queuePackedGridLayout() {
    if (packedLayoutFrame) return;
    packedLayoutFrame = requestAnimationFrame(() => {
      packedLayoutFrame = undefined;
      if (packedGrid?.grid.isConnected && !current?.id) {
        layoutPackedGrid(packedGrid.grid, packedGrid.columns);
      }
    });
  }

  function gridTile(item, suffix, priority, packed = false) {
    const tile = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix);
    tile.dataset.workId = item.id;
    tile.setAttribute('aria-label', workLabel(item));
    const file = item.media[item.previewIndex || 0];
    tile.addEventListener('pointerenter', () => warmPreview(file), {passive:true});
    if (file?.kind === 'font') tile.dataset.fontTester = '';
    const source = file?.kind === 'video' ? file.src : artworkPreview(file);
    const path = catalogAssetPath(source);
    const ratio = (packed ? measuredGridRatios.get(path) : undefined) ?? mediaRatios[path] ?? (file?.width && file.height ? file.width / file.height : 1);
    tile.style.setProperty('--media-ratio', ratio);

    function updateRatio(width, height) {
      if (!packed || !width || !height) return;
      const measured = width / height;
      if (Math.abs(measured - Number(tile.style.getPropertyValue('--media-ratio'))) < .001) return;
      measuredGridRatios.set(path, measured);
      tile.style.setProperty('--media-ratio', measured);
      if (tile.parentElement === packedGrid?.grid) queuePackedGridLayout();
    }

    function mountMedia() {
      if (file?.kind === 'video') {
        const clip = video(file, tile, false, true);
        if (packed) clip.addEventListener('loadedmetadata', () => updateRatio(clip.videoWidth, clip.videoHeight), {once:true});
        videoObserver.observe(clip);
      } else if (source && (file?.preview || file?.kind === 'image')) {
        const poster = image(source, tile, item.title || workLabel(item), 480, priority);
        if (packed) poster.addEventListener('load', () => updateRatio(poster.naturalWidth, poster.naturalHeight), {once:true});
        if (item.types.includes('Posters') && !isSvg(source)) {
          poster.dataset.posterArtwork = '';
          posterObserver.observe(poster);
        }
      } else {
        element('span', item.primary || 'Work', tile);
      }
    }
    mountTile.set(tile, mountMedia);
    if (priority) mountMedia();
    tileObserver.observe(tile);
    return tile;
  }

  // Anchors retain the exact flex/grid geometry, tab order and zoom targets.
  const mountTile = new WeakMap();
  const tileObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!target.isConnected || target.hasAttribute('data-featured')) continue;
      if (isIntersecting) {
        if (!target.hasChildNodes()) mountTile.get(target)?.();
      } else if (target.hasChildNodes() && !current?.id) {
        const clip = target.querySelector('video');
        if (clip) {
          videoObserver.unobserve(clip);
          visibleVideos.delete(clip);
          playingVideos.delete(clip);
          clip.pause();
          clip.removeAttribute('src');
          clip.load();
        }
        const responsiveFrame = target.querySelector('[data-retina]');
        if (responsiveFrame) retinaGrid.unobserve(responsiveFrame);
        const poster = target.querySelector('[data-poster-artwork]');
        if (poster) posterObserver.unobserve(poster);
        target.replaceChildren();
      }
    }
  }, {root, rootMargin:'100% 0px'});

  let viewerVideoEvents;
  function watchViewerVideo(clip, media) {
    const status = element('span', '', media);
    status.className = 'index-viewer-status';
    viewerVideoEvents = new AbortController();
    const options = {signal: viewerVideoEvents.signal};
    const previewRatio = Number(clip.closest('[data-work-id]')?.style.getPropertyValue('--media-ratio'));
    function alignBar() {
      const ratio = clip.videoWidth / clip.videoHeight || previewRatio;
      const width = media.clientWidth;
      const height = media.clientHeight;
      status.style.width = (ratio ? Math.min(width, height * ratio) : width) + 'px';
      status.style.bottom = (ratio ? Math.max(0, (height - width / ratio) / 2 - 2) : 0) + 'px';
    }
    const observer = new ResizeObserver(alignBar);
    observer.observe(media);
    options.signal.addEventListener('abort', () => observer.disconnect(), {once:true});
    clip.addEventListener('resize', alignBar, options);
    function loading() {
      status.replaceChildren();
      status.dataset.state = 'loading';
      status.setAttribute('role', 'progressbar');
      status.setAttribute('aria-label', 'Loading video');
      status.removeAttribute('aria-valuenow');
      status.style.removeProperty('--buffered');
      alignBar();
    }
    function updateProgress() {
      if (clip.error || status.dataset.state === 'error') return;
      const ranges = clip.buffered;
      const duration = clip.duration;
      const playable = clip.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;
      if (playable && clip.networkState === HTMLMediaElement.NETWORK_IDLE) {
        status.dataset.state = 'ready';
        return;
      }
      if (!Number.isFinite(duration) || duration <= 0 || !ranges.length) return;
      let seconds = 0;
      for (let i = 0; i < ranges.length; i++) seconds += ranges.end(i) - ranges.start(i);
      const fraction = Math.min(1, seconds / duration);
      status.style.setProperty('--buffered', fraction);
      status.setAttribute('aria-valuenow', Math.round(fraction * 100));
      status.dataset.state = playable && fraction >= .999 ? 'ready' : 'loading';
    }
    const failed = () => {
      status.dataset.state = 'error';
      status.removeAttribute('role');
      status.removeAttribute('aria-label');
      status.removeAttribute('aria-valuenow');
      status.replaceChildren();
      const retry = element('button', 'Retry', status);
      retry.type = 'button';
      retry.onclick = () => {
        loading();
        clip.load();
        clip.play().catch(() => {});
      };
    };
    for (const event of ['emptied', 'loadstart']) clip.addEventListener(event, loading, options);
    clip.addEventListener('waiting', () => {
      loading();
      updateProgress();
    }, options);
    for (const event of ['loadedmetadata', 'progress', 'loadeddata', 'playing', 'canplay', 'suspend']) {
      clip.addEventListener(event, updateProgress, options);
    }
    clip.addEventListener('error', failed, options);
    if (clip.error) failed();
    else {
      loading();
      updateProgress();
    }
  }

  function render(reuseTiles = false, transition) {
    if (!current || !catalog) return;
    clearViewerSwipe();
    if (pendingStill && !pendingStill.complete) {
      pendingStill.removeAttribute('srcset');
      pendingStill.removeAttribute('src');
    }
    pendingStill = undefined;
    viewerVideoEvents?.abort();
    const {id, filter} = current;
    const previousAside = root.querySelector('.index-viewer-info');
    const previousCase = previousAside?.dataset.caseId;
    const asideScroll = previousAside?.closest('.index-detail-rail')?.scrollTop ?? 0;
    if (transition) {
      root.querySelector('.index-detail')?.remove();
      if (transition.closing) {
        if (!mobile.matches) sidebar.prepend(dartStation);
        for (const clip of root.querySelectorAll('.index-grid video')) {
          if (clip === zoom.surface) continue;
          videoObserver.unobserve(clip);
          videoObserver.observe(clip);
        }
        return;
      }
      stopPosterPrint?.();
      stopPosterPrint = undefined;
      if (zoom.surface.tagName === 'VIDEO') videoObserver.unobserve(zoom.surface);
      for (const clip of root.querySelectorAll('video')) {
        if (clip !== zoom.surface) clip.pause();
      }
      playingVideos.clear();
    }
    const existingGrid = reuseTiles && root.querySelector('.index-grid');
    if (!existingGrid && !transition) {
      resetGridPlayback();
      posterObserver.disconnect();
      stopPosterPrint?.();
      stopPosterPrint = undefined;
      for (const clip of root.querySelectorAll('video')) clip.pause();
    }
    const suffix = filter === 'All' ? '' : '?type=' + encodeURIComponent(filter);
    if (!existingGrid && !transition) clearContent();
    if (id) {
      const work = catalog.works.find(item => item.id === id);
      if (!work) {
        element('p', 'Work unavailable.', root);
        return;
      }
      const view = element('div', '', root);
      view.className = 'index-detail';
      const close = link('', back.href, view);
      close.className = 'index-viewer-close';
      close.setAttribute('aria-label', 'Close work');
      const content = element('div', '', view);
      content.className = 'index-viewer-content';
      const media = element('div', '', content);
      media.className = 'index-viewer-media';
      const rail = element('div', '', content);
      rail.className = 'index-detail-rail';
      const aside = element('aside', '', rail);
      aside.className = 'index-viewer-info';
      const project = catalog.cases.find(item => item.id === work.caseId);
      if (project) aside.dataset.caseId = project.id;
      const projectName = detailText(project?.title);
      aside.setAttribute('aria-label', projectName || 'Work details');
      const description = detailText(project?.indexDescription);
      if (projectName || description) {
        const intro = element('header', '', aside);
        intro.className = 'index-project-intro';
        if (projectName) element('h2', projectName, intro);
        if (description) {
          const disclosure = element('button', '', intro);
          disclosure.className = 'index-project-description';
          disclosure.type = 'button';
          disclosure.setAttribute('aria-expanded', 'false');
          const copy = element('span', description, disclosure);
          disclosure.onclick = () => {
            const expanded = disclosure.getAttribute('aria-expanded') === 'true';
            if (!expanded && copy.scrollHeight <= copy.clientHeight) return;
            disclosure.setAttribute('aria-expanded', String(!expanded));
          };
        }
      }
      renderDetailsTable(aside, project, {Client:'client'});
      warmNeighbors(work);
      let activeFile = work.previewIndex || 0;
      function showMedia() {
        viewerVideoEvents?.abort();
        media.querySelector('video')?.pause();
        media.replaceChildren();
        const file = work.media[activeFile];
        if (transition && zoom.surface) {
          const preview = activeFile === (work.previewIndex || 0);
          zoom.surface.toggleAttribute('data-alternate', !preview);
          if (zoom.surface.tagName === 'VIDEO') {
            if (preview) {
              watchViewerVideo(zoom.surface, media);
              const full = file.webSrc || file.src;
              if (zoom.surface.dataset.source !== full) {
                const clip = zoom.surface;
                const time = clip.currentTime;
                clip.dataset.source = full;
                clip.src = full;
                clip.addEventListener('loadedmetadata', () => {
                  if (time && time < clip.duration) clip.currentTime = time;
                }, {once:true});
              } else activateGridVideo(zoom.surface);
              zoom.surface.play().catch(() => {});
            }
            else zoom.surface.pause();
          }
          if (preview) return;
        }
        if (!file) {
          element('p', 'Media unavailable.', media);
          return;
        }
        if (file.kind === 'video') {
          watchViewerVideo(video(file, media, true), media);
        } else if (file.kind === 'font') {
          const family = 'IndexTypeface-' + work.id;
          const tester = element('textarea', 'Type your text here', media);
          tester.setAttribute('aria-label', 'Typeface tester');
          const face = new FontFace(family, `url(${JSON.stringify(file.src)})`);
          face.load().then(font => {
            document.fonts.add(font);
            tester.style.fontFamily = family;
          }).catch(() => { tester.disabled = true; tester.value = 'Typeface unavailable.'; });
        } else {
          showStill(file, media, projectName || workLabel(work));
        }
      }
      showMedia();
      if (work.media.length > 1) {
        const {nav, originals} = createRelatedStrip(work.media, 'Files in this work', (strip, file, index) => {
          const button = element('button');
          button.type = 'button';
          button.dataset.slideId = String(index);
          button.setAttribute('aria-label', `File ${index + 1} of ${work.media.length}`);
          relatedThumbnail(strip, button, file, file.kind === 'video' ? 'Video' : file.kind === 'font' ? 'Typeface' : 'Image');
          button.onclick = () => selectFile(index, button);
          return button;
        }, true);
        function selectFile(index, target, animate = true) {
          if (index !== activeFile) {
            activeFile = index;
            showMedia();
          }
          for (const button of nav.children) {
            const selected = Number(button.dataset.slideId) === activeFile;
            button.toggleAttribute('data-selected', selected);
            if (!button.hasAttribute('data-loop-copy')) button.setAttribute('aria-pressed', String(selected));
          }
          nav.scrollTo({left:centerTile(nav, target), behavior:animate && !reducedMotion.matches ? 'smooth' : 'instant'});
        }
        nav.addEventListener('keydown', event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
              !['ArrowLeft','ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          const direction = event.key === 'ArrowLeft' ? -1 : 1;
          const index = (activeFile + direction + originals.length) % originals.length;
          originals[index].focus({preventScroll:true});
          selectFile(index, originals[index]);
        });
        aside.append(nav);
        selectFile(activeFile, originals[activeFile], false);
      }
      if (project || work.seriesId) {
        const key = (project ? 'case:' + project.id : 'series:' + work.seriesId) + suffix;
        if (relatedStrip?.key !== key) {
          const projectWorks = project ? catalog.works.filter(item => item.caseId === project.id) :
            catalog.works.filter(item => item.seriesId === work.seriesId)
              .sort((a, b) => a.seriesPosition - b.seriesPosition);
          const strip = createRelatedStrip(projectWorks, 'Related works', (nav, item) => {
            const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix);
            a.dataset.slideId = a.dataset.workId = item.id;
            a.setAttribute('aria-label', workLabel(item));
            relatedThumbnail(nav, a, item.media[item.previewIndex || 0], item.primary || 'Work');
            return a;
          });
          relatedStrip = {key, ...strip};
        }
        const {nav, originals} = relatedStrip;
        if (originals.length > 1) {
          for (const tile of nav.children) {
            const active = tile.dataset.workId === id;
            tile.toggleAttribute('data-selected', active);
            if (active) tile.setAttribute('aria-current', 'true');
            else tile.removeAttribute('aria-current');
          }
          aside.append(nav);
          const active = originals.find(tile => tile.dataset.workId === id);
          if (active) {
            const left = centerTile(nav, active);
            const slide = pendingRelatedSlide?.id === id && pendingRelatedSlide;
            if (slide && !reducedMotion.matches) {
              nav.scrollLeft = slide.left;
              nav.scrollTo({left, behavior:'smooth'});
            } else {
              nav.scrollLeft = left;
            }
          }
        }
      }
      pendingRelatedSlide = undefined;
      renderDetailsTable(aside, project, {Team:'team', Services:'services', Date:'date'});
      if (!aside.childElementCount) rail.remove();
      else if (!mobile.matches && project?.id && previousCase === project.id) rail.scrollTop = asideScroll;
      view.toggleAttribute('data-media-only', !hasDetails(project));
    } else {
      if (!mobile.matches && dartStation.parentElement !== sidebar) sidebar.prepend(dartStation);
      const items = gridWorks(filter);
      const compact = mobile.matches;
      const lettering = filter === 'Letterings';
      const packed = lettering || filter === 'Logotypes';
      const largestTiles = scale.value === scale.max;
      const columns = 28 - Math.floor(scale.valueAsNumber * 1.5);
      const compactColumns = largestTiles ? 1 : Math.max(2, Math.ceil(columns / 8));
      const grid = existingGrid || element('div', '', root);
      grid.className = 'index-grid';
      grid.toggleAttribute('data-packed', packed);
      if (packed && items.length) {
        const packedColumns = compact ? compactColumns : Math.max(2, Math.round(columns / (lettering ? 3.5 : 2)));
        if (!existingGrid) grid.append(...items.map((item, index) => gridTile(item, suffix, index < 8, true)));
        layoutPackedGrid(grid, packedColumns);
        root.scrollTop = positions.get(filter) || 0;
        return;
      }
      const rows = [];
      let row = [];
      let spans = 0;
      for (const entry of plan(items, catalog.settings, columns)) {
        row.push(entry);
        spans += entry.span;
        if (compact ? row.length === compactColumns : spans >= columns) {
          rows.push(row);
          row = [];
          spans = 0;
        }
      }
      if (row.length) {
        if (!compact && rows.length && spans < columns / 2) rows.at(-1).push(...row);
        else rows.push(row);
      }

      if (existingGrid) {
        const rowSizes = rows.map(entries => entries.length).join(',');
        if (grid.dataset.rowSizes === rowSizes) return;
        const tiles = grid.querySelectorAll('.index-grid-row > a');
        const oldRows = [...grid.children];
        let tileIndex = 0;
        rows.forEach((entries, rowIndex) => {
          const line = oldRows[rowIndex] || element('div', '', grid);
          line.className = 'index-grid-row';
          for (let column = 0; column < entries.length; column++) {
            const tile = tiles[tileIndex++];
            const reference = line.children[column] || null;
            if (tile === reference) continue;
            if (line.moveBefore) line.moveBefore(tile, reference);
            else line.insertBefore(tile, reference);
          }
        });
        for (const line of oldRows.slice(rows.length)) line.remove();
        grid.dataset.rowSizes = rowSizes;
        root.scrollTop = positions.get(filter) || 0;
        return;
      }
      grid.dataset.rowSizes = rows.map(entries => entries.length).join(',');
      for (const [rowIndex, entries] of rows.entries()) {
        const line = element('div', '', grid);
        line.className = 'index-grid-row';
        line.append(...entries.map(({item}) => gridTile(item, suffix, rowIndex < 2)));
      }
      if (!items.length) element('p', 'No works in this category yet.', root);
    }
    if (!transition) root.scrollTop = id ? 0 : positions.get(filter) || 0;
  }

  mobile.addEventListener('change', () => {
    placeSidebar();
    if (current) restoreGridSize(current.filter);
    if (current && !current.id) {
      positions.set(current.filter, root.scrollTop);
      render(true);
    }
  });
  return function show(active) {
    if (current && !current.id) positions.set(current.filter, root.scrollTop);
    root.hidden = !active;
    if (!active) {
      dismissServices(true);
      clearTimeout(warmTimer);
      tileObserver.disconnect();
      retinaGrid.disconnect();
      clearViewerSwipe();
      viewerVideoEvents?.abort();
      zoom.cancel();
      chrome.hidden = sidebar.hidden = filters.hidden = true;
      page.removeAttribute('data-index-work');
      resetDartThrow();
      resetGridPlayback();
      posterObserver.disconnect();
      stopPosterPrint?.();
      stopPosterPrint = undefined;
      for (const clip of root.querySelectorAll('video')) clip.pause();
      hidePreview();
      orderedWorks = null;
      packedOrder = null;
      packedGrid = null;
      packedGridObserver.disconnect();
      positions.clear();
      current = null;
      return;
    }
    const [path, query] = location.hash.split('?');
    const type = new URLSearchParams(query).get('type');
    const initialWork = !path &&
      document.querySelector('meta[name="initial-work"]')?.content;
    const raw = path.split('/')[3] || initialWork || undefined;
    let id = raw;
    try { if (raw) id = decodeURIComponent(raw); } catch {}
    const next = {id: duplicateWorks.get(id) ?? id, filter: types.includes(type) ? type : 'All'};
    if (next.id) dismissServices(true);
    const sameView = current?.id === next.id && current?.filter === next.filter;
    if (!sameView) {
      printOnReturn = !next.id && next.filter === 'Posters';
      if (printOnReturn) nextPosterPrint = 0;
    }
    if (!sameView && !current?.id && next.id) {
      stopPosterPrint?.();
      stopPosterPrint = undefined;
    }
    if (mobile.matches && !sidebar.hidden && next.id) {
      sidebar.style.setProperty('--index-mobile-sidebar-height', sidebar.offsetHeight + 'px');
    }
    if (!current?.id && next.id) {
      const grid = root.querySelector('.index-grid[data-packed]');
      if (grid && current?.filter === next.filter) {
        const tiles = [...grid.children].filter(tile => tile.dataset.workId);
        const ordered = tiles.map(tile => ({id:tile.dataset.workId, top:tile.offsetTop, left:tile.offsetLeft}))
          .sort((a, b) => a.top - b.top || a.left - b.left);
        packedOrder = {filter:next.filter, indexes:new Map(ordered.map(({id}, index) => [id, index]))};
      } else {
        packedOrder = null;
      }
    }
    const transition = !sameView && catalog ? zoom.capture(current, next) : null;
    const flyFilterDot = Boolean(current && !current.id && !next.id && current.filter !== next.filter);
    if (!current || current.filter !== next.filter) restoreGridSize(next.filter);
    current = next;
    servicesLabel.textContent = next.filter === 'All' ? 'Services' : `Services・${next.filter}`;
    page.toggleAttribute('data-index-work', Boolean(next.id));
    const filterQuery = next.filter === 'All' ? '' : '?type=' + encodeURIComponent(next.filter);
    back.textContent = next.id ? 'Index' : 'Vanök Regular';
    back.setAttribute('aria-label', next.id ? 'Index' : 'Vanök Regular — Board');
    back.href = next.id ? new URL('#/index' + filterQuery, location.href).href : boardUrl;
    chrome.hidden = sidebar.hidden = filters.hidden = Boolean(next.id);
    if (!sameView && next.id) {
      hidePreview();
      resetDartThrow();
    }
    if (!sameView || !servicesDialog.open) {
      setActiveFilter(current.filter);
      positionFilterDot(flyFilterDot);
    }
    if (catalog) {
      if (!sameView) {
        render(false, transition);
        zoom.play(transition, clip => videoObserver.observe(clip), () => {
          if (packedGrid?.grid.isConnected) queuePackedGridLayout();
          if (!printOnReturn) return;
          posterObserver.disconnect();
          for (const poster of root.querySelectorAll('[data-poster-artwork]')) posterObserver.observe(poster);
        });
        if (transition && !transition.closing) {
          const surface = zoom.surface;
          const preview = surface?.querySelector('img');
          const work = catalog.works.find(item => item.id === next.id);
          const file = work?.media[work.previewIndex || 0];
          if (preview && file?.kind === 'image') upgradeZoom(surface, preview, file, next.id);
        }
      }
      refreshCatalog();
      return;
    }
    const cached = cachedGrid();
    if (cached) {
      catalog = {...cached, works: withoutDuplicates(cached.works)};
      render();
      catalogChanged = true;
      refreshCatalog();
      return;
    }
    clearContent();
    root.setAttribute('aria-busy', 'true');
    request ??= fetchCatalog().then(data => {
      catalog = {...data, works: withoutDuplicates(data.works)};
      render();
      rememberCatalog(data);
      if (current && !current.id && previewType) showPreview(previewType);
      refreshCatalog();
    }).catch(() => {
      request = null;
      clearContent();
      element('p', 'The catalog could not be loaded.', root);
      element('button', 'Retry', root).onclick = () => show(true);
    }).finally(() => {
      root.removeAttribute('aria-busy');
    });
  };
}
