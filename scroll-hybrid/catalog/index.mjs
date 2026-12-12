import { types, plan, desktopColumns } from './model.mjs?v=grid-18';
import { makeSeed } from './seed.mjs?v=grid-12';

export function mountIndex(dialog) {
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
  let gridObserver;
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
    node.href = href;
    return node;
  }

  function image(src, parent, alt = '') {
    const img = element('img', '', parent);
    img.src = src;
    img.alt = alt;
    img.loading = 'lazy';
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
    gridObserver?.disconnect();
    videoObserver.disconnect();
    for (const clip of root.querySelectorAll('video')) clip.pause();
    const suffix = filter === 'All' ? '' : '?type=' + encodeURIComponent(filter);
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
        const controls = element('div', '', view);
        controls.className = 'index-viewer-controls';
        const previous = element('button', '←', controls);
        previous.setAttribute('aria-label', 'Previous file');
        const counter = element('span', '', controls);
        counter.setAttribute('aria-live', 'polite');
        const next = element('button', '→', controls);
        next.setAttribute('aria-label', 'Next file');
        function updateCounter() {
          counter.textContent = `${activeFile + 1} / ${work.media.length}`;
        }
        function step(direction) {
          activeFile = (activeFile + direction + work.media.length) % work.media.length;
          showMedia();
          updateCounter();
        }
        previous.onclick = () => step(-1);
        next.onclick = () => step(1);
        updateCounter();
      }
      element('p', 'Project', aside);
      element('h3', project?.title || work.title, aside);
      element('p', project?.description || '—', aside);
      element('h4', 'Related', aside);
      const related = element('div', '', aside);
      related.className = 'index-related';
      for (const item of catalog.works.filter(item => project && item.caseId === project.id && item.id !== id)) {
        const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, related);
        a.setAttribute('aria-label', item.title);
        const preview = item.media[item.previewIndex || 0]?.preview;
        if (preview) image(preview, a);
        else a.textContent = item.title;
      }
      if (!related.children.length) related.textContent = '—';
      const info = element('dl', '', aside);
      for (const [label, key] of Object.entries({Client:'client', Team:'team', Services:'services', Date:'date'})) {
        element('dt', label, info);
        element('dd', project?.[key] || '—', info);
      }
    } else {
      if (!orderedWorks) {
        orderedWorks = [...catalog.works];
        for (let index = orderedWorks.length - 1; index > 0; index--) {
          const other = Math.floor(Math.random() * (index + 1));
          [orderedWorks[index], orderedWorks[other]] = [orderedWorks[other], orderedWorks[index]];
        }
      }
      const items = orderedWorks.filter(item => filter === 'All' || item.types.includes(filter));
      const columns = mobile.matches ? 4 : desktopColumns;
      const grid = element('div', '', root);
      grid.className = 'index-grid';
      const {gap, dense} = catalog.settings;
      const cards = [];
      let measuredWidth = 0;
      let layoutFrame = 0;

      function measureGrid() {
        layoutFrame = 0;
        if (!grid.isConnected || !grid.clientWidth) return;
        measuredWidth = grid.clientWidth;
        const track = (measuredWidth - gap * (columns - 1)) / columns;
        for (const {card, span} of cards) {
          card.style.width = `${span * track + (span - 1) * gap}px`;
        }
        const heights = cards.map(({card}) => card.getBoundingClientRect().height);
        const nextTop = Array(columns).fill(0);
        let previousTop = 0;
        for (const [index, {card, span}] of cards.entries()) {
          let column = 0;
          let top = Infinity;
          for (let start = 0; start + span <= columns; start++) {
            const candidate = Math.max(dense ? 0 : previousTop, ...nextTop.slice(start, start + span));
            if (candidate < top) {
              top = candidate;
              column = start;
            }
          }
          card.style.left = `${column * (track + gap)}px`;
          card.style.top = `${top}px`;
          nextTop.fill(top + heights[index] + gap, column, column + span);
          previousTop = top;
        }
        grid.style.height = `${Math.max(0, Math.max(...nextTop) - gap)}px`;
      }

      function scheduleGrid() {
        if (!layoutFrame) layoutFrame = requestAnimationFrame(measureGrid);
      }
      gridObserver = new ResizeObserver(() => {
        if (grid.clientWidth !== measuredWidth) scheduleGrid();
      });
      for (const {item, span} of plan(items, catalog.settings, columns)) {
        const a = link('', '#/index/work/' + encodeURIComponent(item.id) + suffix, grid);
        a.setAttribute('aria-label', item.title);
        cards.push({card: a, span});
        const file = item.media[item.previewIndex || 0];
        if (file?.kind === 'video') {
          const clip = video(file, a, false);
          clip.addEventListener('loadedmetadata', scheduleGrid);
          videoObserver.observe(clip);
        } else if (file?.preview || file?.kind === 'image') {
          const img = image(file.preview || file.src, a, item.title);
          img.addEventListener('load', scheduleGrid);
        } else element('span', item.title, a);
      }
      measureGrid();
      gridObserver.observe(grid);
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
      gridObserver?.disconnect();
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
    current = {id, filter: types.includes(type) ? type : 'All'};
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
      catalog = data;
      render();
    }).catch(() => {
      request = null;
      root.textContent = 'The catalog could not be loaded.';
      element('button', 'Retry', root).onclick = () => show(true);
    });
  };
}
