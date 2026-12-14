import { types, plan, desktopColumns, duplicateWorks, withoutDuplicates } from './model.mjs?v=trash';
import { makeSeed } from './seed.mjs?v=board-previews';

const indexImages = new Map([
  ['design/case-covers/current/glukoza/3a6c7.svg', 'catalog/assets/glukoza-mark-black.svg'],
  ['design/case-covers/current/ooes/789d5-white.svg', 'design/case-covers/current/ooes/789d5.svg'],
  ['catalog/assets/figma-1054-25003.webp', 'catalog/assets/figma-1054-25003.svg'],
  ['catalog/assets/figma-1054-21049.webp', 'catalog/assets/figma-1054-21049.svg'],
]);


export function mountIndex(page) {
  const back = page.querySelector('.index-back');
  const boardUrl = back.href;
  const startup = page.querySelector('.index-startup');
  const root = document.createElement('section');
  root.className = 'index-content';
  root.hidden = true;
  page.append(root);
  const filters = element('nav', '', page.querySelector('.route-dialog-head'));
  filters.className = 'index-filters';
  filters.setAttribute('aria-label', 'Work types');
  filters.hidden = true;
  const filterLinks = new Map();
  for (const type of ['All', 'Covers', 'Posters', 'Clothes', 'Letterings',
    'Typefaces', 'Logotypes', 'Titles', 'Video', 'Objects']) {
    const all = type === 'All';
    const href = all ? '#/index' : '#/index?type=' + encodeURIComponent(type);
    filterLinks.set(type, link(all ? 'Index' : type, href, filters));
  }
  const positions = new Map();
  const mobile = matchMedia('(max-width: 700px)');
  const endpoint = document.querySelector('meta[name="catalog-api"]')?.content;
  const snapshot = document.querySelector('meta[name="catalog-snapshot"]')?.content;
  let catalog, request, current;
  let orderedWorks;
  let relatedStrip;
  let catalogChanged = false;
  let refreshing = false;
  const updates = endpoint && typeof BroadcastChannel === 'function' ? new BroadcastChannel('vanok-index') : null;
  function fetchCatalog() {
    const url = endpoint ? new URL('/api/catalog', new URL(endpoint, location.href)) : new URL(snapshot, document.baseURI);
    return fetch(url, {cache:'no-store'}).then(response => {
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
      catalog = {...data, works: withoutDuplicates(data.works)};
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
      render();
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
  if (updates) document.addEventListener('visibilitychange', refreshCatalog);
  const aspectRatios = new Map();
  document.addEventListener('keydown', event => {
    if (page.hidden || !current || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest('video, textarea, input, [contenteditable="true"]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      location.href = back.href;
    } else if (current.id && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      if (stepRelated(event.key === 'ArrowLeft' ? -1 : 1)) event.preventDefault();
    }
  });

  function stepRelated(direction) {
    const links = [...root.querySelectorAll('.index-related a[data-work-id]')];
    if (links.length < 2) return false;
    const index = links.findIndex(a => a.dataset.workId === current.id);
    location.hash = links[(index + direction + links.length) % links.length].hash;
    return true;
  }
  const videoObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    }
  }, {root, threshold: 0.1});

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

  function image(src, parent, alt = '') {
    const frame = element('span', '', parent);
    frame.className = 'index-image';
    frame.dataset.state = 'loading';
    const img = element('img', '', frame);
    img.alt = alt;
    img.loading = 'lazy';
    img.addEventListener('load', () => { frame.dataset.state = 'ready'; }, {once: true});
    img.addEventListener('error', () => {
      frame.dataset.state = 'error';
      element('span', 'Image unavailable', frame).className = 'index-image-error';
    }, {once: true});
    img.src = indexImages.get(src.split(/[?#]/, 1)[0]) ?? src;
    return img;
  }

  function video(file, parent, autoplay) {
    const node = element('video', '', parent);
    node.muted = node.defaultMuted = node.playsInline = node.loop = true;
    node.preload = autoplay ? 'auto' : 'none';
    if (file.preview) node.poster = file.preview;
    node.src = file.src;
    node.autoplay = autoplay;
    return node;
  }

  function render() {
    if (!current || !catalog) return;
    const {id, filter} = current;
    videoObserver.disconnect();
    for (const clip of root.querySelectorAll('video')) clip.pause();
    const suffix = filter === 'All' ? '' : '?type=' + encodeURIComponent(filter);
    const previousAside = root.querySelector('.index-viewer-info');
    const previousCase = previousAside?.dataset.caseId;
    const asideScroll = previousAside?.scrollTop ?? 0;
    root.replaceChildren();
    if (id) {
      const work = catalog.works.find(item => item.id === id);
      if (!work) {
        element('p', 'Work unavailable.', root);
        return;
      }
      const view = element('div', '', root);
      view.className = 'index-detail';
      const media = element('div', '', view);
      media.className = 'index-viewer-media';
      const aside = element('aside', '', view);
      aside.className = 'index-viewer-info';
      const project = catalog.cases.find(item => item.id === work.caseId);
      if (project) aside.dataset.caseId = project.id;
      aside.setAttribute('aria-label', project?.title || work.title?.trim() || 'Work details');
      if (project?.indexDescription) element('p', project.indexDescription, aside);
      let activeFile = work.previewIndex || 0;
      function showMedia() {
        media.querySelector('video')?.pause();
        media.replaceChildren();
        const file = work.media[activeFile];
        if (!file) {
          element('p', 'Media unavailable.', media);
          return;
        }
        if (file.kind === 'video') {
          video(file, media, true);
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
          const img = image(file.src, media, work.title);
          img.loading = 'eager';
        }
      }
      showMedia();
      if (work.media.length > 1) {
        const showThumbnails = work.types.includes('Titles');
        const controls = element('div', '', aside);
        controls.className = showThumbnails ? 'index-related index-file-thumbnails' : 'index-viewer-controls';
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Files');
        work.media.forEach((file, index) => {
          const preview = showThumbnails && (file.preview || (file.kind === 'image' ? file.src : ''));
          const button = element('button', preview ? '' : String(index + 1), controls);
          if (preview) image(preview, button);
          button.setAttribute('aria-label', `File ${index + 1} of ${work.media.length}`);
          button.setAttribute('aria-pressed', String(index === activeFile));
          button.onclick = () => {
            if (index === activeFile) return;
            controls.children[activeFile].setAttribute('aria-pressed', 'false');
            activeFile = index;
            button.setAttribute('aria-pressed', 'true');
            showMedia();
          };
        });
      }
      if (project) {
        const key = project.id + suffix;
        if (relatedStrip?.key !== key) {
          const nav = element('nav');
          nav.className = 'index-related';
          nav.setAttribute('aria-label', 'Related works');
          for (const item of catalog.works.filter(item => item.caseId === project.id)) {
            const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, nav);
            a.dataset.workId = item.id;
            a.setAttribute('aria-label', item.title || item.primary);
            const file = item.media[item.previewIndex || 0];
            const preview = file?.preview || (file?.kind === 'image' ? file.src : '');
            if (preview) image(preview, a);
            else a.textContent = item.title || '—';
          }
          relatedStrip = {key,nav};
        }
        if (relatedStrip.nav.childElementCount > 1) {
          for (const a of relatedStrip.nav.children) {
            if (a.dataset.workId === id) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
          }
          aside.append(relatedStrip.nav);
        }
      }
      const info = element('dl', '', aside);
      for (const [label, key] of Object.entries({Client:'client', Team:'team', Services:'services', Date:'date'})) {
        element('dt', label, info);
        element('dd', project?.[key] || '—', info);
      }
      if (project?.id && previousCase === project.id) aside.scrollTop = asideScroll;
    } else {
      if (!orderedWorks) {
        orderedWorks = [...catalog.works];
        for (let index = orderedWorks.length - 1; index > 0; index--) {
          const other = Math.floor(Math.random() * (index + 1));
          [orderedWorks[index], orderedWorks[other]] = [orderedWorks[other], orderedWorks[index]];
        }
      }
      const items = orderedWorks.filter(item => {
        if (filter === 'Video' && item.id === 'case-965-1652') return false;
        return filter === 'All' || item.types.includes(filter);
      });
      const compact = mobile.matches;
      const featureEveryThird = filter === 'Logotypes' || filter === 'Letterings';
      const columns = compact ? 4 : desktopColumns;
      const grid = element('div', '', root);
      grid.className = 'index-grid';
      grid.style.setProperty('--index-gap', catalog.settings.gap + 'px');
      const rows = [];
      let row = [];
      let spans = 0;
      for (const [index, entry] of plan(items, catalog.settings, columns).entries()) {
        const emphasized = featureEveryThird && (index + 1) % 3 === 0;
        row.push({...entry, emphasized});
        spans += entry.span + (emphasized ? 1 : 0);
        if (compact ? row.length === 2 : spans >= columns) {
          rows.push(row);
          row = [];
          spans = 0;
        }
      }
      if (row.length) {
        if (!compact && rows.length && spans < columns / 2) rows.at(-1).push(...row);
        else rows.push(row);
      }

      for (const entries of rows) {
        const line = element('div', '', grid);
        line.className = 'index-grid-row';
        for (const {item, emphasized} of entries) {
          const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, line);
          a.toggleAttribute('data-emphasized', emphasized);
          a.setAttribute('aria-label', item.title || item.primary);
          const file = item.media[item.previewIndex || 0];
          const source = file?.kind === 'video' ? file.src : file?.preview || file?.src;
          const useRatio = (width, height) => {
            if (!width || !height) return;
            const ratio = width / height;
            aspectRatios.set(source, ratio);
            a.style.setProperty('--media-ratio', ratio);
          };
          a.style.setProperty('--media-ratio', aspectRatios.get(source) || 1);
          if (file?.kind === 'video') {
            const clip = video(file, a, false);
            clip.addEventListener('loadedmetadata', () => useRatio(clip.videoWidth, clip.videoHeight));
            videoObserver.observe(clip);
          } else if (source && (file?.preview || file?.kind === 'image')) {
            const img = image(source, a, item.title);
            img.addEventListener('load', () => useRatio(img.naturalWidth, img.naturalHeight));
          } else element('span', item.title || '—', a);
        }
      }
      if (!items.length) element('p', 'No works in this category yet.', root);
    }
    root.scrollTop = id ? 0 : positions.get(filter) || 0;
  }

  mobile.addEventListener('change', () => {
    if (current && !current.id) {
      positions.set(current.filter, root.scrollTop);
      render();
    }
  });
  return function show(active) {
    if (current && !current.id) positions.set(current.filter, root.scrollTop);
    root.hidden = !active;
    filters.hidden = true;
    page.removeAttribute('data-index-work');
    if (!active) {
      videoObserver.disconnect();
      for (const clip of root.querySelectorAll('video')) clip.pause();
      orderedWorks = null;
      positions.clear();
      current = null;
      return;
    }
    const [path, query] = location.hash.split('?');
    const type = new URLSearchParams(query).get('type');
    const raw = path.split('/')[3];
    let id = raw;
    try { if (raw) id = decodeURIComponent(raw); } catch {}
    const next = {id: duplicateWorks.get(id) ?? id, filter: types.includes(type) ? type : 'All'};
    const sameView = current?.id === next.id && current?.filter === next.filter;
    current = next;
    page.toggleAttribute('data-index-work', Boolean(next.id));
    const filterQuery = next.filter === 'All' ? '' : '?type=' + encodeURIComponent(next.filter);
    back.textContent = next.id ? 'Index' : 'Board';
    back.href = next.id ? new URL('#/index' + filterQuery, location.href).href : boardUrl;
    filters.hidden = Boolean(next.id);
    for (const [label, filterLink] of filterLinks) {
      if (label === current.filter) filterLink.setAttribute('aria-current', 'page');
      else filterLink.removeAttribute('aria-current');
    }
    if (catalog) {
      if (!sameView) render();
      refreshCatalog();
      return;
    }
    startup.hidden = false;
    root.replaceChildren();
    root.setAttribute('aria-busy', 'true');
    request ??= (endpoint || snapshot ? fetchCatalog() : makeSeed()).then(data => {
      catalog = {...data, works: withoutDuplicates(data.works)};
      render();
      refreshCatalog();
    }).catch(() => {
      request = null;
      root.textContent = 'The catalog could not be loaded.';
      element('button', 'Retry', root).onclick = () => show(true);
    }).finally(() => {
      startup.hidden = true;
      root.removeAttribute('aria-busy');
    });
  };
}
