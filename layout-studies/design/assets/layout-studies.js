import { CASE_COVERS } from '../case-covers/cases.js';
import { preparePreviewVideos } from '../case-covers/video-preview.js';

const root = document.documentElement;
const requested = new URLSearchParams(location.search).get('layout');
const variants = ['grid', 'scroll', 'split'];
const page = location.pathname.split('/').pop()?.replace(/\.html$/, '');
const standalone = variants.includes(page);
const layout = standalone ? page : variants.find(variant => variant === requested) ?? 'grid';
const layoutHref = variant => standalone ? `${variant}.html` : `?layout=${variant}`;
root.dataset.variant = layout;
for (const link of document.querySelectorAll('.layouts [data-layout]')) link.href = layoutHref(link.dataset.layout);
document.querySelector(`.layouts [data-layout="${layout}"]`).setAttribute('aria-current', 'page');

const projects = document.querySelector('.projects');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const showVideo = preparePreviewVideos(projects, false);
const gridColumns = [
  ['euphoria', 'beach-rock-hotel', 'supermetal', 'sub-urban'],
  ['wild-east', 'karnaval-records', 'feduk'],
  ['kaik', 'glukoza', 'ooes'],
];
const hasExport = new Set([
  'euphoria', 'wild-east', 'beach-rock-hotel', 'karnaval-records',
  'glukoza', 'supermetal', 'feduk', 'ooes',
]);
const textDecoder = document.createElement('template');
const cases = new Map(CASE_COVERS.map((project, position) => {
  const template = document.createElement('template');
  template.innerHTML = project.html;
  const plane = template.content.querySelector('.case-cover-plane');
  const background = plane.querySelector('.case-cover-background');
  const previews = [...plane.querySelectorAll('[data-preview]')];
  textDecoder.innerHTML = project.caption;
  return [project.slug, { ...project, position, caption: textDecoder.content.textContent, plane, background, previews }];
}));

function artwork(source, eager = false, alt = '') {
  const image = new Image();
  image.alt = alt;
  image.decoding = 'async';
  image.loading = eager ? 'eager' : 'lazy';
  image.draggable = false;
  image.src = source;
  return image;
}

function coverArt(project, eager) {
  const { slug, background, plane } = project;
  if (layout === 'grid' && slug === 'wild-east') {
    return artwork(background.querySelector('img').dataset.src, eager, project.title);
  }
  if ((layout !== 'grid' && hasExport.has(slug)) || slug === 'feduk') {
    return artwork(`design/case-covers/scroll/${slug}.webp`, eager, project.title);
  }
  const motionCover = background.querySelector('video');
  if (motionCover) return artwork(motionCover.getAttribute('poster'), eager, project.title);

  const art = document.createElement('div');
  art.className = 'layered-art';
  art.style.background = plane.style.background;
  art.setAttribute('role', 'img');
  art.setAttribute('aria-label', project.title);
  const layers = background.cloneNode(true);
  for (const image of layers.querySelectorAll('img[data-src]')) {
    image.loading = eager ? 'eager' : 'lazy';
    image.src = image.dataset.src;
  }
  art.append(layers);
  return art;
}

function addPreviews(card, cover, project) {
  const overlay = document.createElement('div');
  overlay.className = 'preview';
  overlay.hidden = true;
  overlay.setAttribute('aria-hidden', 'true');
  cover.append(overlay);

  const controls = document.createElement('div');
  controls.className = layout === 'scroll' ? 'thumbs' : 'segments';
  controls.toggleAttribute('data-apple-underlay', layout === 'split');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', `${project.title} previews`);
  const buttons = project.previews.map((asset, index) => {
    const tile = asset.closest('[data-work-kind]');
    const title = tile.dataset.workKind;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `${project.title} — ${title}, ${index + 1} of ${project.previews.length}`);
    button.setAttribute('aria-pressed', 'false');
    if (layout === 'scroll') {
      button.title = title;
      button.append(artwork(asset.dataset.src));
    }
    return button;
  });
  controls.append(...buttons);
  (layout === 'scroll' ? card : cover).append(controls);

  let hovered, focused, selected, active, stopVideo;
  function showPreview() {
    const next = hovered ?? focused ?? selected;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
    if (next === active) return;
    active = next;
    stopVideo?.();
    stopVideo = undefined;
    overlay.replaceChildren();
    overlay.hidden = !next;
    if (!next) return;

    const asset = project.previews[buttons.indexOf(next)];
    const image = artwork(asset.dataset.preview, true);
    overlay.append(image);
    if (layout === 'scroll' && asset.dataset.previewVideo && !reducedMotion.matches) {
      const motion = document.createElement('div');
      overlay.append(motion);
      stopVideo = showVideo(asset, motion);
    }
  }

  for (const button of buttons) {
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hovered = button;
      showPreview();
    });
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;
      focused = button;
      showPreview();
    });
    button.addEventListener('click', () => {
      selected = selected === button ? undefined : button;
      showPreview();
    });
  }
  controls.addEventListener('pointerleave', () => {
    hovered = undefined;
    showPreview();
  });
  controls.addEventListener('focusout', () => {
    focused = undefined;
    showPreview();
  });
  controls.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    hovered = focused = selected = undefined;
    showPreview();
  });
}

function mountProject(project, eager = false) {
  const card = document.createElement('article');
  card.id = project.slug;
  card.setAttribute('aria-label', project.caption);
  if (layout === 'grid') card.style.setProperty('--project-order', project.position);
  const cover = document.createElement(layout === 'grid' ? 'a' : 'div');
  cover.className = 'cover';
  if (layout === 'grid') {
    cover.href = `${layoutHref('split')}#${project.slug}`;
    cover.setAttribute('aria-label', `View ${project.title}`);
  }
  const art = coverArt(project, eager);
  cover.append(art);
  if (layout === 'scroll') {
    art.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h2');
    title.className = 'cover-title';
    title.textContent = project.title;
    cover.append(title);
  }
  card.append(cover);
  if (layout !== 'grid') addPreviews(card, cover, project);
  return card;
}

const order = [...cases.values()];
if (layout === 'scroll') order.unshift(order.splice(order.findIndex(project => project.slug === 'wild-east'), 1)[0]);
if (layout === 'grid') {
  for (const column of gridColumns) {
    const group = document.createElement('div');
    group.className = 'grid-column';
    group.append(...column.map((slug, index) => mountProject(cases.get(slug), index < 2)));
    projects.append(group);
  }
} else {
  projects.append(...order.map((project, index) => mountProject(project, index < 2)));
}

const index = document.querySelector('#index');
for (const project of order) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = `#${project.slug}`;
  link.textContent = project.title;
  link.addEventListener('click', () => index.close());
  item.append(link);
  index.querySelector('ol').append(item);
}
for (const button of document.querySelectorAll('[data-dialog]')) {
  button.addEventListener('click', () => document.getElementById(button.dataset.dialog).showModal());
}

const destination = document.getElementById(location.hash.slice(1));
if (destination?.matches('.projects article')) destination.scrollIntoView();

if (layout === 'scroll') {
  const besideCover = matchMedia('(min-width: 701px)');
  const rails = [...projects.querySelectorAll('.thumbs')];
  let frame = 0;

  function updateScrollMotion() {
    frame = 0;
    const height = innerHeight;
    const motion = !reducedMotion.matches;
    const offsets = rails.map(rail => {
      if (!motion || !besideCover.matches) return 0;
      const { top, height: coverHeight } = rail.parentElement.getBoundingClientRect();
      const room = Math.max(0, (coverHeight - rail.offsetHeight) / 2);
      const drift = (height / 2 - top - coverHeight / 2) * .55;
      return Math.max(-room, Math.min(room, drift));
    });

    rails.forEach((rail, index) => rail.style.setProperty('--thumb-drift', `${offsets[index]}px`));
  }

  function scheduleScrollMotion() {
    if (!frame) frame = requestAnimationFrame(updateScrollMotion);
  }

  addEventListener('scroll', scheduleScrollMotion, { passive: true });
  addEventListener('resize', scheduleScrollMotion);
  reducedMotion.addEventListener('change', scheduleScrollMotion);
  updateScrollMotion();
} else {
  const apple = document.querySelector('.apple');
  const split = layout === 'split';

  function updateAppleDescent() {
    const pageTravel = root.scrollHeight - innerHeight;
    const progress = Math.min(1, Math.max(0, window.scrollY) / Math.max(1, pageTravel));
    const travel = Math.max(0, innerHeight - apple.offsetTop - apple.offsetHeight - 12);
    apple.style.setProperty('--apple-descent', `${progress * travel}px`);
  }

  if (split) {
    addEventListener('scroll', updateAppleDescent, { passive: true });
    addEventListener('resize', updateAppleDescent);
    updateAppleDescent();
  }

  function getPlacement() {
    const bounds = apple.getBoundingClientRect();
    return {
      x: bounds.left + bounds.width * .46,
      y: bounds.top + bounds.height * .49,
      size: bounds.width / innerWidth * 9.4,
    };
  }

  function getScrollRollDistance() {
    return reducedMotion.matches ? 0 : Math.max(0, window.scrollY);
  }

  import('./header-apple.js').then(({ mountHeaderApple }) => {
    mountHeaderApple(() => 0, {
      animateIntro: false,
      getPlacement,
      getScrollRollDistance: split ? getScrollRollDistance : undefined,
      keepInViewport: split,
    });
  }).catch(error => console.warn('Using the still image for the header apple.', error));
}
