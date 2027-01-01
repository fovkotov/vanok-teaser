import {videoSource} from './video-source.mjs';
import { createTypeGallery } from './type-gallery.mjs';
import { mountSpecimen } from './specimen-view.mjs';
import { specimens } from './kaik-specimens/families.mjs';
import { createDrift } from './drift.mjs';
import { filterMotion } from './filter-motion.mjs';
import { feedColumns, sizeFeedTiles } from './packed-grid.mjs?v=pixel-gap';
import { loadStill } from './still-progress.mjs';
import { feedSpans, layoutFor, mountFeedSettings } from './feed-spans.mjs?v=gap8';
import { mountFlag, flagRatio } from './flags.mjs?v=folds';
import { smoothScroll, scrollSettings, mountScrollSettings } from './smooth-scroll.mjs?v=tuning';
import { responsive } from './responsive.mjs?v=hero21';
import { gridAssets, avifGrid } from './grid.mjs?v=hero21';
import { types, duplicateWorks, withoutDuplicates } from './model.mjs?v=tag-list-22';
import { mediaRatios } from './media-ratios.mjs?v=asset-ratios';
import { boardPin, mountDarts } from './index-darts.mjs?v=board-insets';
import { mountDartThrow, dartButton } from './index-dart-throw.mjs?v=case-aim';
import { mountIndexZoom } from './index-zoom.mjs?v=hero21';
import { revealPoster } from '../design/case-covers/poster-reveal.js?v=feed-quality';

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
    ${dartButton}
  </div>
  <div class="index-sidebar-controls">
    <div class="index-category-preview" aria-hidden="true"></div>
    <label class="index-scale">
      <span class="index-scale-track"><input type="range" min="0" max="15" value="15"><i aria-hidden="true"></i></span>
      <span>Grid size</span>
    </label>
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
  scale.closest('.index-scale').before(filters);
  filters.className = 'index-filters';
  filters.setAttribute('aria-label', 'Work types');
  filters.hidden = true;
  const filterLinks = new Map();
  chrome.querySelector('.index-all').href = new URL('#/index', location.href).href;
  for (const type of ['All', ...types]) {
    const filterLink = link(type, type === 'All' ? '#/index' : '#/index?type=' + encodeURIComponent(type), filters);
    const caption = document.createElement('span');
    caption.append(...filterLink.childNodes);
    filterLink.append(caption);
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
  const moveDot = filterMotion(filters, filterDot);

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
    sidebar.style.setProperty('--mode-size', thumbSize + 'px');
    const shift = thumbSize + (mobile.matches ? 4 : parseFloat(getComputedStyle(active).fontSize) * .286);
    return moveDot(filterLinks.values(), active, thumbSize, shift, animate);
  }

  new ResizeObserver(() => positionFilterDot()).observe(filters);
  const imagePositions = new Map(), textPositions = new Map();
  let positions = imagePositions;
  const mobile = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait) and (pointer: coarse)');
  const desktopGridSizes = {All:15, Logotypes:15, Letterings:14};
  const gridSizes = new Map();
  function gridSizeKey(filter) {
    if (mobile.matches) return 'mobile:' + filter;
    return filter;
  }
  function restoreGridSize(filter) {
    const key = gridSizeKey(filter);
    scale.value = gridSizes.get(key) ?? (filter === 'Typefaces' ? scale.max : desktopGridSizes[key] ?? (mobile.matches ? 8 : 12));
    syncThumb();
  }
  function syncThumb() {
    scale.parentElement.style.setProperty('--zoom', scale.valueAsNumber / scale.max);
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
    if (requestFeedTop(type)) return;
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
  let dartsReady;
  services.addEventListener('click', () => {
    if (servicesDialog.open) return;
    setActiveFilter(current?.filter);
    servicesDialog.showModal();
    positionFilterDot();
    servicesDialog.focus({preventScroll:true});
    const board = dartStation.querySelector('.index-darts');
    dartsReady ??= mountDarts(board, root).catch(error => {
      console.warn('Could not animate the darts artwork.', error);
    });
    board.dispatchEvent(new Event('refresh-darts'));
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
    filterDot.getAnimations().forEach(animation => animation.cancel());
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
      scale.closest('.index-scale').before(filters);
      sidebar.prepend(dartStation);
    }
    const order = mobile.matches ? mobileFilterOrder : ['All', ...types];
    for (const label of order) filters.insertBefore(filterLinks.get(label), filterDot);
  }
  let textObserver;
  const typeGallery = createTypeGallery(root, specimens, scale, reducedMotion);
  function clearContent() {
    typeGallery.clear();
    textObserver?.disconnect();
    textObserver = null;
    tileObserver.disconnect();
    gridQuality.disconnect();
    nearbyImages.disconnect();
    if (packedGrid) {
      packedGridObserver.disconnect();
      drift?.clear();
      packedGrid = null;
    }
    root.replaceChildren(...(mobile.matches ? [header, sidebar] : []));
  }
  placeSidebar();
  const endpoint = document.querySelector('meta[name="catalog-api"]')?.content;
  const snapshot = document.querySelector('meta[name="catalog-snapshot"]')?.content;
  let catalog, request, current;
  // Case slides are scoped to this viewer session and never enter the Index feed.
  let story;
  const viewerCatalog = () => story || catalog;
  let orderedWorks;
  const drift = createDrift(root, reducedMotion);
  let textView = false;
  if (drift) {
    scale.step = '0.01';
    sidebar.dataset.driftSidebar = '';
    const credits = document.querySelector('.chrome .site-credits');
    if (credits) sidebar.append(credits.cloneNode(true));
    const modes = element('div');
    modes.className = 'index-modes';
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Display mode');
    controls.before(modes);
    for (const label of ['Gallery','List']) {
      const button = element('button', label, modes);
      button.dataset.dartFilter = '';
      button.type = 'button';
      button.setAttribute('aria-pressed', String(label === 'Gallery'));
      button.addEventListener('click', () => {
        if (!catalog || !current || current.id || textView === (label === 'List')) return;
        positions.set(current.filter, root.scrollTop);
        textView = label === 'List';
        positions = textView ? textPositions : imagePositions;
        for (const item of modes.children) item.setAttribute('aria-pressed', String(item === button));
        positionModeDot();
        packedOrder = null;
        hidePreview();
        render();
        if (textView && !reducedMotion.matches) {
          const bounds = root.getBoundingClientRect();
          const visible = [...root.querySelectorAll('.index-text-list a')].filter(row => {
            const rect = row.getBoundingClientRect();
            return rect.bottom > bounds.top && rect.top < bounds.bottom;
          });
          const delay = Math.min(32, 540 / visible.length);
          visible.forEach((row, i) => row.animate(
            {visibility:['hidden', 'visible']},
            {duration:delay*i, easing:'step-end'}
          ));
        }
      });
    }
    function positionModeDot() {
      const active = modes.querySelector('[aria-pressed=true]');
      const rect = active.getBoundingClientRect();
      const dot = parseFloat(getComputedStyle(modes, '::before').width);
      const x = active === modes.firstElementChild ? rect.right - dot : rect.left;
      modes.style.setProperty('--mode-x', (x - modes.getBoundingClientRect().left) + 'px');
    }
    new ResizeObserver(positionModeDot).observe(modes);
  }
  let packedGrid;
  if (drift) new ResizeObserver(() => {
    if (packedGrid && !current?.id && root.clientHeight) queuePackedGridLayout();
  }).observe(root);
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
  const gridScroll = smoothScroll({ wrapper: root, content: root, eventsTarget: page });
  let pendingFeedTop;
  function scrollFeedTop() {
    const scroller = gridScroll.current;
    if (scroller && !reducedMotion.matches) {
      scroller.resize();
      scroller.scrollTo(0, {duration: scrollSettings.duration, easing: t => 1 - (1 - t) ** 3});
    } else {
      root.scrollTo({top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }
  }

  function requestFeedTop(filter) {
    if (current.filter === filter) {
      pendingFeedTop = undefined;
      scrollFeedTop();
      return true;
    }
    pendingFeedTop = {filter, from: root.scrollTop};
    return false;
  }

  document.addEventListener('click', event => {
    if (!current || current.id || page.hidden || servicesDialog.open || settings.open ||
        event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    const link = event.target.closest('.index-filters a, .index-all, #mobile-portfolio-nav a:first-child');
    if (!link) return;
    const filter = new URLSearchParams(link.hash.split('?')[1]).get('type') || 'All';
    if (requestFeedTop(filter)) event.preventDefault();
  }, true);

  page.addEventListener('wheel', event => {
    if (gridScroll.current || event.target.closest('.feed-settings')) return;
    if (!current || current.id || servicesDialog.open || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        root.contains(event.target) || !event.deltaY) return;
    const pixelsPerUnit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? root.clientHeight : 1;
    if (event.cancelable) event.preventDefault();
    root.scrollTop += event.deltaY * pixelsPerUnit;
  }, {passive: false});
  const resetDartThrow = mountDartThrow(page, dartStation.querySelector('.index-dart-launch'), boardPin);
  scale.addEventListener('input', () => {
    syncThumb();
    if (current && !current.id) gridSizes.set(gridSizeKey(current.filter), scale.valueAsNumber);
    if (root.querySelector('.type-gallery')) return typeGallery.resize();
    if (textView && !current?.id) {
      root.style.setProperty('--preview-scale', .6 + scale.valueAsNumber / 37.5);
      return;
    }
    if (!current || current.id || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      if (!current || current.id) return;
      if (drift && packedGrid) {
        drift.resize(packedGrid.grid, scale.valueAsNumber);
        positions.set(current.filter, root.scrollTop);
        return;
      }
      positions.set(current.filter, root.scrollTop);
      render(true);
    });
  });
  let catalogChanged = false;
  let refreshing = false;
  const updates = endpoint && typeof BroadcastChannel === 'function' ? new BroadcastChannel('vanok-index') : null;
  const localPreviewCatalog = !endpoint && snapshot && ['localhost', '127.0.0.1'].includes(location.hostname);
  const catalogCacheKey = 'index-catalog:' + (endpoint || snapshot);
  function rememberCatalog(data) {
    try {
      sessionStorage.setItem(catalogCacheKey, JSON.stringify({saved:Date.now(),data}));
    } catch {
      // Storage can be disabled or full.
    }
  }

  function cachedGrid() {
    if (localPreviewCatalog || current?.id || !initialCatalog) return;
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
      const updated = {...data, works: withoutDuplicates(data.works).concat(specimens)};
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
  if (endpoint || localPreviewCatalog) {
    const sync = () => {
      if (document.hidden || !current || !catalog || refreshing) return;
      catalogChanged = true;
      refreshCatalog();
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    window.setInterval(sync, localPreviewCatalog ? 10000 : 60000);
  }
  root.addEventListener('click', event => {
    if (!current?.id || event.defaultPrevented ||
        event.target.closest('.specimen-panel, .index-related, .index-dart-station, a, button, input, textarea, select, [contenteditable="true"]') ||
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
        const project = viewerCatalog().cases.find(item => item.id === work.caseId);
        const title = detailText(project?.title) || detailText(work.displayTitle);
        if (!title && !hasDetails(project)) {
          preview.setAttribute('data-media-only', '');
          const group = project ? 'caseId' : 'seriesId';
          const related = work[group] && viewerCatalog().works.some(item => item.id !== work.id && item[group] === work[group]);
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
  const settings = mountFeedSettings(page, () => {
    if (!current || current.id) return;
    positions.set(current.filter, root.scrollTop);
    if (current.filter === 'Typefaces' && !textView && typeGallery.enabled) return typeGallery.resize();
    render(true);
  }, specimens.length);
  mountScrollSettings(settings);
  document.addEventListener('keydown', event => {
    if (page.hidden || !current || servicesDialog.open || event.defaultPrevented ||
        event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (event.code === 'KeyM' && !current.id &&
        (settings.open || !event.target.closest('input, textarea, [contenteditable="true"]'))) {
      event.preventDefault();
      if (!event.repeat) settings.open ? settings.close() : settings.openFor(current.filter);
      return;
    }
    if (settings.open) {
      if (event.key === 'Escape') {
        event.preventDefault();
        settings.close();
      }
      return;
    }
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
      for (let index = orderedWorks.length - 1; !catalog.manualOrder && index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [orderedWorks[index], orderedWorks[other]] = [orderedWorks[other], orderedWorks[index]];
      }
    }
    return orderedWorks.filter(work => visibleInFilter(work, filter));
  }

  function viewerWorks(filter) {
    if (story) return story.works;
    const works = gridWorks(filter);
    if (packedOrder?.filter !== filter) return works;
    const indexes = packedOrder.indexes;
    return works.sort((a, b) => (indexes.get(a.id) ?? Infinity) - (indexes.get(b.id) ?? Infinity));
  }

  function stepGrid(direction, wrap = false) {
    if (!viewerCatalog()) return false;
    const {id, filter} = current;
    const works = wrap && !orderedWorks && !story ? catalog.works.filter(work => visibleInFilter(work, filter)) : viewerWorks(filter);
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
    if (!work.caseId && work.displayTitle) return work.displayTitle;
    if (work.specimen) return work.title;
    const type = work.primary || 'Work';
    return Number.isInteger(work.seriesPosition) ? `${type}, part ${work.seriesPosition + 1}` : type;
  }

  function visibleInFilter(work, filter) {
    return filter === 'All' || work.types.includes(filter);
  }
  const visibleVideos = new Set();
  const playingVideos = new Set();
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
      activateGridVideo(clip);
      playingVideos.add(clip);
      clip.play().catch(() => {});
    }
  }
  const videoObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio, boundingClientRect} of entries) {
      if (!target.isConnected) continue;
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
          preview.src = boundingClientRect.width * devicePixelRatio > 480
            ? target.dataset.fullPoster : target.dataset.poster;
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
  const visiblePosters = new Map();
  let returningToGrid = false;
  function resumePosters() {
    // Treat posters already on screen as seen until they leave the viewport.
    const bounds = root.getBoundingClientRect();
    for (const poster of root.querySelectorAll('[data-poster-artwork]')) {
      const rect = poster.getBoundingClientRect();
      if (rect.bottom > bounds.top && rect.top < bounds.bottom) visiblePosters.set(poster, null);
    }
    returningToGrid = false;
  }
  function stopPoster(target) {
    visiblePosters.get(target)?.();
    visiblePosters.delete(target);
  }
  function stopPosterPrint() {
    for (const target of visiblePosters.keys()) stopPoster(target);
  }
  const posterObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (!isIntersecting || !target.isConnected || current?.id || root.hidden) {
        stopPoster(target);
        continue;
      }
      if (returningToGrid || !intersectionRatio || reducedMotion.matches || visiblePosters.has(target)) continue;
      const source = target.currentSrc || target.src;
      if (source) visiblePosters.set(target, revealPoster(target, source, {restoreOnEnd: true}));
    }
  }, {root, threshold: [0, .01]});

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
  let stillRequest;
  function viewerCopy(file, pixels) {
    const width = file?.widths?.find(w => w >= pixels);
    if (!width) return;
    const url = new URL(file.src, document.baseURI);
    url.searchParams.set('w', width);
    return url.href;
  }

  function fetchStill(img, src, media, ratio, file) {
    stillRequest?.abort();
    stillRequest = new AbortController();
    const variants = responsive[gridAssets[catalogAssetPath(src)]];
    let url = src;
    if (file?.widths?.length) {
      ratio ||= file.width / file.height;
      url = viewerCopy(file, Math.min(innerWidth, innerHeight * ratio) * devicePixelRatio) || src;
    }
    if (variants && !/[?#]/.test(src)) {
      const [width, height, ...sizes] = variants;
      ratio ||= width / height;
      const needed = Math.min(innerWidth, innerHeight * ratio) * devicePixelRatio;
      const size = sizes.filter(w => [1280,1600,2048].includes(w) && w >= needed && w < width).sort((a,b) => a-b)[0];
      if (size) url = derivative(src, '-r1-' + size + '.webp');
    }
    const local = catalogAssetPath(url);
    if (localPreviewCatalog && local !== url && /^(catalog|design)\//.test(local)) url = local;
    return loadStill(img, url, src, media, ratio || mediaRatios[catalogAssetPath(src)], stillRequest.signal);
  }

  // Only decode larger images near the viewport. The grid mounts lightweight
  // previews a full screen ahead, including tiles that may never be seen.
  const gridFiles = new WeakMap();
  const gridQuality = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!target.isConnected || target.closest('[data-featured]') || !contentRect.width) continue;
      if (target.tagName === 'VIDEO') {
        if (playingVideos.has(target)) activateGridVideo(target, contentRect);
        continue;
      }
      const img = target.querySelector('img');
      const file = gridFiles.get(target);
      if (!img || !file) continue;
      const pixels = Math.ceil(contentRect.width * devicePixelRatio);
      if (pixels <= 480 || pixels <= Number(img.dataset.gridPixels)) continue;
      const full = originalArtwork(file.webSrc || file.src);
      if (isSvg(full)) continue;
      const variants = responsive[gridAssets[catalogAssetPath(full)]];
      const width = variants?.slice(2).find(w => w >= pixels);
      const displayWidth = file.displayWidth || Math.min(1600, 2400 * file.width / file.height);
      const display = file.display && pixels <= displayWidth ? file.display : viewerCopy(file, pixels) || full;
      const url = (width && derivative(full, '-r1-' + width + '.webp')) || display;
      if (img.dataset.upgrade === url) continue;
      if (img.currentSrc === new URL(full, document.baseURI).href && img.naturalWidth) continue;
      img.dataset.upgrade = url;
      const large = new Image();
      large.fetchPriority = 'auto';
      large.src = url;
      const valid = () => target.isConnected && img.dataset.upgrade === url;
      large.decode().catch(error => {
        if (!valid() || url === full) throw error;
        large.src = full;
        return large.decode();
      }).then(() => {
        if (!valid()) return;
        img.dataset.gridPixels = large.naturalWidth;
        img.removeAttribute('srcset');
        img.src = large.src;
      }).catch(() => {
        if (valid()) delete img.dataset.upgrade;
      });
    }
  });
  const nearbyImages = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting && target.isConnected) gridQuality.observe(target);
      else gridQuality.unobserve(target);
    }
  }, {root, rootMargin:'25% 0px'});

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
  function relatedPreview(id) {
    const thumb = relatedStrip?.nav.querySelector(`[data-work-id="${CSS.escape(id)}"] img`);
    return thumb?.naturalWidth ? thumb.currentSrc || thumb.src : '';
  }
  let pendingStill;
  function showStill(file, media, alt, id) {
    const source = originalArtwork(file.webSrc || file.src);
    const img = image(source, media, alt, undefined, true, file);
    mountFlag(img, id);
    pendingStill = img;
    const frame = img.parentElement;
    const selected = viewerCatalog().works.find(work => work.id === id);
    const isCover = selected?.media[selected.previewIndex || 0] === file;
    const preview = story?.zoom?.id === id ? file.src :
      (isCover && relatedPreview(id)) || previewSource(file);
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
      const siblings = work.caseId ? viewerCatalog().works.filter(w => w.caseId === work.caseId) : gridWorks(current.filter);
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
    if (surface.dataset.state === 'loading') {
      const thumb = relatedPreview(id) || previewSource(file);
      if (thumb) {
        const small = new Image();
        small.className = 'index-low-res';
        small.alt = '';
        small.src = thumb;
        surface.append(small);
      }
    }
    const full = new Image();
    full.alt = '';
    full.className = preview.className;
    full.classList.add('index-full-image');
    full.fetchPriority = 'high';
    pendingStill = full;
    const media = root.querySelector('.index-detail .index-viewer-media');
    if (!media) return;
    const loaded = fetchStill(full, source, media, preview.naturalWidth / preview.naturalHeight, file);
    const active = () => zoom.surface === surface && current?.id === id && pendingStill === full;
    loaded.then(ok => {
      if (ok && active()) {
        surface.querySelector('.index-low-res')?.remove();
        return surface.append(full);
      }
      if (!active()) return;
      zoom.cancel();
      render();
    });
  }

  function image(src, parent, alt = '', previewWidth, priority = false, file) {
    const frame = element('span', '', parent);
    frame.className = 'index-image';
    frame.dataset.state = 'loading';
    const img = element('img', '', frame);
    if(file?.darkPanel)img.dataset.darkPanel='';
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
          fetchStill(img, url.href, parent);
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
    if (!previewWidth) fetchStill(img, source, parent, undefined, file);
    else img.src = optimized;
    return img;
  }

  function activateGridVideo(node, bounds = node.getBoundingClientRect()) {
    const {full, source} = node.dataset;
    const large = bounds.width * devicePixelRatio > 480 || bounds.height * devicePixelRatio > 600;
    if (large && full && source !== full && !node.hasAttribute('data-full-failed')) {
      const time = node.currentTime;
      node.dataset.source = full;
      node.src = full;
      if (time) node.addEventListener('loadedmetadata', () => {
        if (time < node.duration) node.currentTime = time;
      }, {once:true});
      if (playingVideos.has(node)) node.play().catch(() => {});
    } else if (!node.getAttribute('src') && source) node.src = source;
  }

  function video(file, parent, autoplay, grid = false) {
    const node = element('video', '', parent);
    node.muted = node.defaultMuted = node.playsInline = node.loop = true;
    node.preload = autoplay ? 'auto' : 'none';
    const source = videoSource(file);
    const poster = file.preview && (available.get(file.preview)?.src || derivative(file.preview, '-480.webp') || previewUrl(file.preview, grid ? 480 : 800));
    if (grid) {
      node.dataset.loading = '';
      if (!poster) node.preload = 'metadata';
      node.addEventListener('loadeddata', () => { delete node.dataset.loading; }, {once:true});
      const clip = file.clip ? videoSource(file,file.clip) : derivative(file.src, '.mp4') || source;
      node.dataset.full = source;
      node.dataset.source = clip;
      if (clip !== source) {
        node.addEventListener('error', () => {
          if (!node.isConnected || !node.getAttribute('src')) return;
          const failedFull = node.dataset.source === source;
          if (failedFull) node.dataset.fullFailed = '';
          node.dataset.source = failedFull ? clip : source;
          node.src = node.dataset.source;
          if (playingVideos.has(node) || node === zoom.surface) node.play().catch(() => {});
        }, {once:true});
      }
      if (poster) {
        node.dataset.poster = poster;
        node.dataset.fullPoster = file.preview;
      }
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
    const small = !isSvg(preview) && file.small;
    const img = image(small || preview, tile, '', 240);
    if (small) img.addEventListener('load', () => remember(preview, img));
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
    const width = drift ? drift.layout(grid, scale.valueAsNumber) : sizeFeedTiles(grid, columns);
    if (packedGrid?.grid !== grid) {
      packedGridObserver.disconnect();
      packedGridObserver.observe(grid);
    }
    packedGrid = {grid, columns, width};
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

  let posterCatalog;
  let animatedPosterIds;
  function animatesPoster(item) {
    if (!item.types.includes('Posters')) return false;
    if (posterCatalog !== catalog.works) {
      posterCatalog = catalog.works;
      const eligible = posterCatalog.filter(work => {
        if (!work.types.includes('Posters')) return false;
        const file = work.media[work.previewIndex || 0];
        if (!file || file.kind === 'video' || !(file.preview || file.kind === 'image')) return false;
        const source = artworkPreview(file);
        return source && !isSvg(source);
      });
      // Keep the existing selection and restore one in three skipped candidates.
      const candidates = eligible.filter((_, i) => Math.round((i + 1) * .3) > Math.round(i * .3));
      animatedPosterIds = new Set(candidates.filter((_, i) => i % 2 === 0 || i % 6 === 1)
        .slice(0, Math.round(eligible.length * .20)).map(work => work.id));
    }
    return animatedPosterIds.has(item.id);
  }

  function gridTile(item, suffix, priority, packed = false) {
    const tile = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix);
    tile.dataset.workId = item.id;
    tile.setAttribute('aria-label', workLabel(item));
    const file = item.media[item.previewIndex || 0];
    tile.addEventListener('pointerenter', () => warmPreview(file), {passive:true});
    if (item.specimen || file?.kind === 'font') tile.dataset.fontTester = '';
    const source = file?.kind === 'video' ? file.src : artworkPreview(file);
    const path = catalogAssetPath(source);
    const ratio = (packed ? measuredGridRatios.get(path) : undefined) ?? mediaRatios[path] ?? (file?.width && file.height ? file.width / file.height : 1);
    tile.style.setProperty('--media-ratio', flagRatio(item.id, ratio));

    function updateRatio(width, height) {
      if (!packed || !width || !height) return;
      const measured = flagRatio(item.id, width / height);
      if (Math.abs(measured - Number(tile.style.getPropertyValue('--media-ratio'))) < .001) return;
      measuredGridRatios.set(path, width / height);
      tile.style.setProperty('--media-ratio', measured);
      if (tile.parentElement === packedGrid?.grid) queuePackedGridLayout();
    }

    function mountMedia() {
      if (file?.kind === 'video') {
        const clip = video(file, tile, false, true);
        if (packed) clip.addEventListener('loadedmetadata', () => updateRatio(clip.videoWidth, clip.videoHeight), {once:true});
        gridQuality.observe(clip);
        videoObserver.observe(clip);
      } else if (source && (file?.preview || file?.kind === 'image')) {
        const poster = image(source, tile, workLabel(item), 480, priority);
        if (file.kind === 'image' && !isSvg(source)) {
          gridFiles.set(poster.parentElement, file);
          nearbyImages.observe(poster.parentElement);
        }
        mountFlag(poster, item.id);
        if (packed) poster.addEventListener('load', () => updateRatio(poster.naturalWidth, poster.naturalHeight), {once:true});
        if (animatesPoster(item)) {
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
          gridQuality.unobserve(clip);
          visibleVideos.delete(clip);
          playingVideos.delete(clip);
          clip.pause();
          clip.removeAttribute('src');
          clip.load();
        }
        const frame = target.querySelector('.index-image');
        if (frame) {
          nearbyImages.unobserve(frame);
          gridQuality.unobserve(frame);
        }
        const poster = target.querySelector('[data-poster-artwork]');
        if (poster) { stopPoster(poster); posterObserver.unobserve(poster); }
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

  function renderTextIndex(items, suffix) {
    root.style.setProperty('--preview-scale', .6 + scale.valueAsNumber / 37.5);
    const list = element('div', '', root);
    list.className = 'index-text-list';
    const layer = element('div', '', root);
    layer.className = 'index-text-preview';
    layer.setAttribute('aria-hidden', 'true');
    const projects = new Map(catalog.cases.map(project => [project.id, project]));
    const groupKey = work => work.caseId ? 'case:' + work.caseId : work.seriesId ? 'series:' + work.seriesId : 'work:' + work.id;
    const groups = new Map();
    for (const work of catalog.works) {
      const key = groupKey(work);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(work);
    }
    const seen = new Set();
    const choices = new Map();
    const cache = new Map();
    let active, generation = 0;
    function prepare(file) {
      if (!file || mobile.matches) return;
      if (cache.has(file)) return cache.get(file);
      const source = artworkPreview(file);
      if (!source) return;
      const frame = document.createDocumentFragment();
      const img = image(source, frame, '', 480);
      img.loading = 'eager';
      img.fetchPriority = 'low';
      const ready = new Promise(resolve => {
        img.addEventListener('load', () => img.decode().catch(() => {}).then(() => resolve(img)), {once:true});
        img.addEventListener('error', () => {
          if (img.parentElement?.dataset.state === 'error') resolve(null);
        });
      });
      const entry = {img, ready};
      cache.set(file, entry);
      return entry;
    }
    textObserver = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        const files = choices.get(target);
        if (!files) continue;
        if (isIntersecting) prepare(files[0]);
        else if (target !== active) files.forEach(file => cache.delete(file));
      }
    }, {root,rootMargin:'35% 0px'});
    function hide() {
      generation++;
      active = null;
      layer.replaceChildren();
    }
    function show(row) {
      if (mobile.matches || row === active) return;
      const files = choices.get(row);
      if (!files) return hide();
      active = row;
      const token = ++generation;
      // Keep the previous preview until the new one is decoded.
      let index = 0;
      function display(node) {
        if (token !== generation || !layer.isConnected) return;
        if (node) {
          layer.replaceChildren(node);
          return;
        }
        const file = files[index++];
        if (!file) return hide();
        const entry = prepare(file);
        if (entry) {
          entry.img.fetchPriority = 'high';
          entry.ready.then(display);
        } else {
          const clip = video(file, document.createDocumentFragment(), !reducedMotion.matches);
          clip.addEventListener('loadeddata', () => display(clip), {once:true});
          clip.addEventListener('error', () => display(null), {once:true});
          clip.preload = 'auto';
        }
      }
      display(null);
    }
    list.addEventListener('pointerleave', hide);
    list.addEventListener('focusout', event => {
      if (!list.contains(event.relatedTarget)) hide();
    });
    for (const item of items) {
      const key = groupKey(item);
      if (seen.has(key)) continue;
      seen.add(key);
      const project = projects.get(item.caseId);
      const works = groups.get(key);
      const types = [...new Set(works.flatMap(work => work.types || [work.primary]))];
      const row = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, list);
      element('span', detailText(project?.date) || '—', row);
      element('span', detailText(project?.title) || detailText(item.displayTitle) || detailText(project?.client) || workLabel(item), row);
      element('span', detailText(project?.services) || types.join(', '), row);
      const sources = new Set();
      const files = [item, ...works.filter(w => w !== item)].flatMap(w => w.media).filter(file => {
        const src = artworkPreview(file) || (file.kind === 'video' && file.src);
        if (!src || sources.has(src)) return false;
        sources.add(src);
        return true;
      });
      const stills = files.filter(file => artworkPreview(file));
      const pool = stills.length ? stills : files;
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      if (pool.length) choices.set(row, pool);
      textObserver.observe(row);
      row.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') show(row);
      });
      row.addEventListener('focus', () => { if (row.matches(':focus-visible')) show(row); });
    }
    if (!items.length) element('p', 'No works in this category yet.', list);
  }

  function render(reuseTiles = false, transition) {
    if (!current || !viewerCatalog()) return;
    clearViewerSwipe();
    stillRequest?.abort();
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
      stopPosterPrint();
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
      stopPosterPrint();
      for (const clip of root.querySelectorAll('video')) clip.pause();
    }
    const suffix = filter === 'All' ? '' : '?type=' + encodeURIComponent(filter);
    if (!existingGrid && !transition) clearContent();
    if (id) {
      const work = viewerCatalog().works.find(item => item.id === id);
      if (!work) {
        element('p', 'Work unavailable.', root);
        return;
      }
      const view = element('div', '', root);
      view.className = 'index-detail';
      if (story) view.dataset.storyWork = id;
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
      const project = viewerCatalog().cases.find(item => item.id === work.caseId);
      if (project) aside.dataset.caseId = project.id;
      const projectName = work.specimen ? work.title : detailText(project?.title) || detailText(work.displayTitle);
      aside.setAttribute('aria-label', projectName || 'Work details');
      const description = detailText(project?.indexDescription);
      if (!work.specimen && (projectName || description)) {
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
      if (!work.specimen) renderDetailsTable(aside, project, {Client:'client'});
      warmNeighbors(work);
      let activeFile = work.previewIndex || 0;
      function showMedia() {
        stillRequest?.abort();
        pendingStill = undefined;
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
              const full = videoSource(file);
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
          element('p', 'Typeface preview unavailable.', media);
        } else {
          showStill(file, media, projectName || workLabel(work), work.id);
        }
      }
      if (work.specimen) mountSpecimen(work, media, aside);
      else showMedia();
      if (!work.specimen && work.media.length > 1) {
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
      if (!work.specimen && (project || work.seriesId)) {
        const key = (project ? 'case:' + project.id : 'series:' + work.seriesId) + suffix;
        if (relatedStrip?.key !== key) {
          const projectWorks = project ? viewerCatalog().works.filter(item => item.caseId === project.id) :
            viewerCatalog().works.filter(item => item.seriesId === work.seriesId)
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
      if (!work.specimen) renderDetailsTable(aside, project, {Team:'team', Services:'services', Date:'date'});
      if (!aside.childElementCount) rail.remove();
      else if (!mobile.matches && project?.id && previousCase === project.id) rail.scrollTop = asideScroll;
      view.toggleAttribute('data-media-only', !projectName && !hasDetails(project));
      if (story?.zoom) {
        const opening = story.zoom;
        story.zoom = null;
        if (opening.id === id) {
          const started = opening.open(media, () => {
            if (!rail.isConnected) return;
            rail.style.removeProperty('opacity');
            rail.animate({opacity:[0,1]}, fadeTiming);
          });
          if (started) rail.style.opacity = '0';
        }
      }
    } else {
      if (!mobile.matches && dartStation.parentElement !== sidebar) sidebar.prepend(dartStation);
      if (!textView && filter === 'Typefaces' && typeGallery.enabled) {
        typeGallery.mount(positions.get(filter));
        return;
      }
      const items = gridWorks(filter);
      if (textView) {
        renderTextIndex(items, suffix);
        root.scrollTop = positions.get(filter) || 0;
        return;
      }
      const compact = mobile.matches;
      const columns = feedColumns(scale.valueAsNumber, compact);
      const grid = existingGrid || element('div', '', root);
      grid.className = 'index-grid';
      if (items.length) {
        grid.setAttribute('data-packed', '');
        grid.setAttribute('data-feed', '');
        if (!existingGrid) grid.append(...items.map((item, index) => gridTile(item, suffix, index < 8, true)));
        const {options:feedOptions} = layoutFor(filter);
        grid.style.setProperty('--packed-gap', feedOptions.gap + 'px');
        grid.style.gridAutoFlow = feedOptions.dense ? 'row dense' : 'row';
        const spans = feedSpans(items, filter);
        Array.from(grid.children).forEach((tile, index) => {
          tile.dataset.feedSpan = items[index].id === glukozaWordmarkId ? 4 : spans[index];
        });
        layoutPackedGrid(grid, columns);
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
  const fadeTiming = {duration:180, easing:'ease-out'};
  let panelMotion, outgoingInfo;
  function clearPanelMotion() {
    sidebar.style.removeProperty('opacity');
    panelMotion?.cancel();
    panelMotion = null;
    outgoingInfo?.remove();
    outgoingInfo = null;
    sidebar.inert = false;
  }

  function fadeOutInfo() {
    const rail = root.querySelector('.index-detail-rail');
    if (!rail) return;
    const opacity = Number(getComputedStyle(rail).opacity);
    if (!opacity) return;
    const top = rail.scrollTop;
    const holder = outgoingInfo = element('div', '', page);
    holder.className = 'index-detail';
    holder.inert = true;
    holder.style.cssText = 'position:fixed;z-index:4;pointer-events:none';
    rail.style.gridColumn = '2';
    holder.append(rail);
    rail.scrollTop = top;
    holder.animate({opacity:[opacity,0]}, fadeTiming).onfinish = () => holder.remove();
  }

  function fadeControls(opening) {
    sidebar.inert = opening;
    panelMotion = sidebar.animate({opacity:opening ? [1,0] : [0,1]}, fadeTiming);
    panelMotion.onfinish = () => {
      panelMotion = null;
      sidebar.inert = false;
      sidebar.hidden = filters.hidden = Boolean(current?.id);
    };
  }

  return function show(active) {
    if (settings.open) settings.close();
    if (!active) {
      story = null;
      relatedStrip = null;
      pendingFeedTop = undefined;
      stillRequest?.abort();
      pendingStill = undefined;
      gridScroll.setActive(false);
    }
    if (current && !current.id) positions.set(current.filter, root.scrollTop);
    root.hidden = !active;
    if (!active) {
      dismissServices(true);
      clearTimeout(warmTimer);
      tileObserver.disconnect();
      gridQuality.disconnect();
      nearbyImages.disconnect();
      clearViewerSwipe();
      viewerVideoEvents?.abort();
      zoom.cancel();
      clearPanelMotion();
      chrome.hidden = sidebar.hidden = filters.hidden = true;
      page.removeAttribute('data-index-work');
      resetDartThrow();
      resetGridPlayback();
      posterObserver.disconnect();
      stopPosterPrint();
      for (const clip of root.querySelectorAll('video')) clip.pause();
      hidePreview();
      orderedWorks = null;
      packedOrder = null;
      drift?.clear();
      packedGrid = null;
      packedGridObserver.disconnect();
      textObserver?.disconnect();
      typeGallery.clear();
      imagePositions.clear();
      textPositions.clear();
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
    const collection = page.story?.works.some(w => w.id === id) ? page.story : null;
    if (story !== collection) relatedStrip = null;
    story = collection;
    const next = {id: duplicateWorks.get(id) ?? id, filter: types.includes(type) ? type : 'All'};
    if (next.id) dismissServices(true);
    const sameView = current?.id === next.id && current?.filter === next.filter;
    if (!sameView && !current?.id && next.id) {
      stopPosterPrint();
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
    if (localPreviewCatalog && !current && catalog) catalogChanged = true;
    const transition = !sameView && catalog ? zoom.capture(current, next) : null;
    const switchingMode = current && Boolean(current.id) !== Boolean(next.id);
    const flyFilterDot = Boolean(current && !current.id && !next.id && current.filter !== next.filter);
    if (!current || current.filter !== next.filter) restoreGridSize(next.filter);
    if (!sameView) {
      returningToGrid = Boolean(current?.id && !next.id);
      gridScroll.setActive(false);
    }
    // Carry the current offset into the new grid only for explicit menu actions.
    const toTop = !next.id && pendingFeedTop?.filter === next.filter;
    if (toTop) positions.set(next.filter, pendingFeedTop.from);
    pendingFeedTop = undefined;
    current = next;
    servicesLabel.textContent = next.filter === 'All' ? 'Services' : `Services・${next.filter}`;
    page.toggleAttribute('data-index-work', Boolean(next.id));
    const filterQuery = next.filter === 'All' ? '' : '?type=' + encodeURIComponent(next.filter);
    back.textContent = next.id ? 'Index' : 'Vanök Regular';
    back.setAttribute('aria-label', next.id ? 'Index' : 'Vanök Regular — Board');
    back.href = next.id ? new URL('#/index' + filterQuery, location.href).href : boardUrl;
    if (story) {
      back.href = new URL(story.back, location.href).href;
      back.textContent = story.name;
      back.setAttribute('aria-label', story.name);
    }
    const swapPanels = catalog && !mobile.matches && !reducedMotion.matches &&
      switchingMode;
    if (!sameView) clearPanelMotion();
    chrome.hidden = Boolean(next.id);
    if (!sameView || !panelMotion) sidebar.hidden = filters.hidden = Boolean(next.id && !swapPanels);
    if (swapPanels && !next.id) fadeOutInfo();
    if (!sameView && next.id) {
      hidePreview();
      resetDartThrow();
    }
    if (!sameView || !servicesDialog.open) {
      setActiveFilter(current.filter);
      positionFilterDot(flyFilterDot);
    }
    if (!next.id) gridScroll.setActive(true);
    if (viewerCatalog()) {
      if (!sameView) {
        render(false, transition);
        const rail = swapPanels && next.id && root.querySelector('.index-detail-rail');
        if (swapPanels && next.id) fadeControls(true);
        if (rail) rail.style.opacity = '0';
        if (swapPanels && !next.id) sidebar.style.opacity = '0';
        const revealPanel = () => {
          if (!swapPanels || current?.id !== next.id) return;
          if (rail) {
            rail.style.removeProperty('opacity');
            rail.animate({opacity:[0,1]}, fadeTiming);
          } else if (!next.id) {
            sidebar.style.removeProperty('opacity');
            fadeControls(false);
          }
        };
        if (toTop) scrollFeedTop();
        if (returningToGrid && !transition?.closing) resumePosters();
        zoom.play(transition, clip => videoObserver.observe(clip), () => {
          if (packedGrid?.grid.isConnected) queuePackedGridLayout();
          if (returningToGrid && transition?.closing) resumePosters();
          revealPanel();
        }, revealPanel);
        if (!transition) revealPanel();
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
      catalog = {...cached, works: withoutDuplicates(cached.works).concat(specimens)};
      render();
      catalogChanged = true;
      refreshCatalog();
      return;
    }
    clearContent();
    root.setAttribute('aria-busy', 'true');
    request ??= fetchCatalog().then(data => {
      catalog = {...data, works: withoutDuplicates(data.works).concat(specimens)};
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
