import { types, plan, desktopColumns } from './model.mjs?v=grid-18';
import { makeSeed } from './seed.mjs?v=grid-12';

const indexImages = new Map([
  ['design/case-covers/current/glukoza/3a6c7.svg', 'catalog/assets/glukoza-mark-black.svg'],
  ['design/case-covers/current/ooes/789d5-white.svg', 'design/case-covers/current/ooes/789d5.svg'],
  ['catalog/assets/figma-1054-25003.webp', 'catalog/assets/figma-1054-25003.svg'],
  ['catalog/assets/figma-1054-21049.webp', 'catalog/assets/figma-1054-21049.svg'],
]);
const duplicateWorks = new Map([
  ['figma-1054-21115', 'case-948-916'],
  ['figma-1054-25011', 'case-948-916'],
  ['figma-1054-21143', 'case-967-1751'],
  ['figma-1054-24908', 'figma-1054-21021'],
  ['figma-1054-24999', 'figma-1054-21113'],
  ['figma-1054-25002', 'figma-1054-21114'],
]);

export function mountIndex(dialog, closeWork) {
  const root = document.createElement('section');
  root.className = 'index-content';
  root.hidden = true;
  dialog.append(root);
  const filters = element('nav', '', dialog.querySelector('.route-dialog-head'));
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
  let catalog, request, current;
  let orderedWorks;
  let relatedStrip;
  const aspectRatios = new Map();
  const viewerControls = 'a, button, video, textarea, .index-related';
  dialog.addEventListener('click', event => {
    if (!current?.id || event.defaultPrevented || event.target.closest(viewerControls) ||
        document.getSelection()?.type === 'Range') return;
    closeWork();
  });
  document.addEventListener('keydown', event => {
    if (!dialog.open || !current?.id || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest('video, textarea, input, [contenteditable="true"]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (stepRelated(event.key === 'ArrowLeft' ? -1 : 1)) event.preventDefault();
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

  function video(file, parent, controls) {
    const node = element('video', '', parent);
    node.muted = node.defaultMuted = node.playsInline = node.loop = true;
    node.controls = controls;
    node.preload = controls ? 'auto' : 'none';
    if (file.preview) node.poster = file.preview;
    node.src = file.src;
    if (controls) node.autoplay = true;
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
      element('h3', project?.title || work.title?.trim() || '—', aside);
      element('p', project?.description || '—', aside);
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
        const controls = element('div', '', aside);
        controls.className = 'index-viewer-controls';
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Files');
        work.media.forEach((file, index) => {
          const button = element('button', String(index + 1), controls);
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
      const items = orderedWorks.filter(item => filter === 'All' || item.types.includes(filter));
      const compact = mobile.matches;
      const columns = compact ? 4 : desktopColumns;
      const grid = element('div', '', root);
      grid.className = 'index-grid';
      grid.style.setProperty('--index-gap', catalog.settings.gap + 'px');
      const rows = [];
      let row = [];
      let spans = 0;
      for (const entry of plan(items, catalog.settings, columns)) {
        row.push(entry);
        spans += entry.span;
        if (compact ? row.length === 2 : spans >= columns) {
          rows.push(row);
          row = [];
          spans = 0;
        }
      }
      if (row.length) {
        if (rows.length && (compact || spans < columns / 2)) rows.at(-1).push(...row);
        else rows.push(row);
      }

      for (const entries of rows) {
        const line = element('div', '', grid);
        line.className = 'index-grid-row';
        for (const {item} of entries) {
          const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, line);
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
    dialog.removeAttribute('data-index-work');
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
    current = {id: duplicateWorks.get(id) ?? id, filter: types.includes(type) ? type : 'All'};
    dialog.toggleAttribute('data-index-work', Boolean(id));
    filters.hidden = Boolean(id);
    for (const [label, filterLink] of filterLinks) {
      if (label === current.filter) filterLink.setAttribute('aria-current', 'page');
      else filterLink.removeAttribute('aria-current');
    }
    if (catalog) { render(); return; }
    root.textContent = 'Loading works…';
    request ??= (endpoint ? fetch(new URL('/api/catalog', new URL(endpoint, location.href))).then(response => {
      if (!response.ok) throw new Error('Catalog unavailable');
      return response.json();
    }) : Promise.resolve(makeSeed())).then(data => {
      const available = new Set(data.works.map(work => work.id));
      catalog = {...data, works: data.works.filter(work => !available.has(duplicateWorks.get(work.id)))};
      render();
    }).catch(() => {
      request = null;
      root.textContent = 'The catalog could not be loaded.';
      element('button', 'Retry', root).onclick = () => show(true);
    });
  };
}
