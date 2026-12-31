import {createScene, paintCard, kickBall} from './letter-motion.mjs';
import {layoutFor, specimenLayout} from './feed-spans.mjs?v=gap8';
import {resizeGrid, stopGridMotion} from './grid-motion.mjs';

const resources = new Map();
function read(name) {
  if (!resources.has(name)) {
    const url = new URL('./type-cards/'+name+'.json',import.meta.url);
    resources.set(name,fetch(url).then(r => {
      if (!r.ok) throw Error('Missing lettering: '+name);
      return r.json();
    }).catch(error => {resources.delete(name); throw error;}));
  }
  return resources.get(name);
}

export function mountTypeCards(root,families,scale,reduced,scroll) {
  const gallery = document.createElement('div');
  gallery.className = 'type-gallery';
  gallery.dataset.view = 'cards';
  const cards = new Map(), visible = new Set();
  const sorted = [...families].sort((a,b) => a.title.localeCompare(b.title,'en'));
  const {options} = layoutFor('Typefaces');
  let frame, last, columns, lastWidth, lastSettings, disposed = false;
  let moving = !reduced.matches;

  function schedule() {
    if (!disposed && !frame && visible.size) frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = null;
    const dt = last ? Math.min((now-last)/1000,.05) : 0;
    last = now;
    let playing = false;
    for (const card of visible) {
      if (!card.scene) continue;
      const scene = card.scene;
      if (moving || scene.bouncing) scene.time += dt;
      // Use the same visible-card clock for paths and transforms. Dynamically
      // inserted SMIL can otherwise stay on its first frame after a fast scroll.
      if (scene.animated) card.svg.setCurrentTime(moving ? scene.time : 0);
      const scripted = paintCard(scene,scene.time,moving)!==false;
      playing ||= (moving && (scripted || scene.animated)) || scene.bouncing;
    }
    if (playing) schedule();
  }
  function play(card) {
    const scene = card.scene;
    if (!scene) return;
    if (moving && scene.animate && !scene.animationRequested) {
      scene.animationRequested = true;
      read(card.id).then(frames => {
        if (disposed) return;
        scene.animate(frames);
        scene.animated = true;
        scene.time = 0;
        schedule();
      }).catch(error => {
        scene.animationRequested = false;
        console.warn(error);
      });
    }
    schedule();
  }
  function motionChanged(event) {
    moving = !event.matches;
    for (const card of visible) play(card);
  }
  function attachBall(scene) {
    const kick = e => {
      e.preventDefault();
      e.stopPropagation();
      kickBall(scene);
      schedule();
    };
    scene.ball.addEventListener('pointerenter',e => { if (e.pointerType==='mouse') kick(e); });
    scene.ball.addEventListener('pointerdown',kick);
    scene.ball.addEventListener('click',kick);
    scene.ball.addEventListener('keydown',e => { if (e.key==='Enter'||e.key===' ') kick(e); });
  }
  function show(card) {
    if (!card.art || card.scene) return;
    const {word,poses,axes} = card.art;
    const scene = card.scene = createScene(card.svg,word,poses,axes);
    if (scene.animate) {
      card.svg.pauseAnimations();
      card.svg.setCurrentTime(0);
    }
    scene.time = 0;
    card.label.remove();
    if (scene.ball) attachBall(scene);
    play(card);
  }
  const preload = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target);
      card.near = entry.isIntersecting;
      if (card.near) show(card);
    }
  },{root,rootMargin:'70% 0px'});
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target);
      if (entry.isIntersecting) visible.add(card);
      else visible.delete(card);
      play(card);
    }
  },{root});

  sorted.forEach((family,index) => {
    const word = family.title.split(' Kaik')[0];
    const box = document.createElement('div');
    box.className = 'type-card';
    box.dataset.word = word;
    const link = document.createElement('a');
    link.href = new URL('#/index/work/' + encodeURIComponent(family.id) + '?type=Typefaces',location.href).href;
    const name = document.createElement('span');
    name.textContent = /\bKaik\b/i.test(family.title) ? family.title : family.title + ' Kaik';
    const count = document.createElement('span');
    const n = family.media.length;
    count.textContent = n + (n === 1 ? ' Style' : ' Styles');
    link.append(name,count);
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 175 600 450');
    svg.setAttribute('fill','currentColor');
    const label = document.createElementNS(svg.namespaceURI,'text');
    label.setAttribute('x',300);
    label.setAttribute('y',410);
    label.setAttribute('text-anchor','middle');
    label.setAttribute('font-size',36);
    label.textContent = word;
    svg.append(label);
    box.append(link,svg);
    gallery.append(box);
    cards.set(box,{box,label,svg,index,id:family.id.slice('kaik-font-'.length)});
    preload.observe(box);
    visibility.observe(box);
  });
  root.append(gallery);
  read('names').then(names => {
    if (disposed) return;
    for (const card of cards.values()) {
      card.art = names[card.id];
      if (card.near || visible.has(card)) show(card);
    }
  }).catch(console.warn);

  function resize() {
    const width = gallery.clientWidth;
    if (!width || disposed) return;
    const base = width < 640 ? 5 : 10;
    const max = Math.min(20, Math.max(base + 2, Math.floor(width / 58)));
    const next = base + Math.round((1-scale.valueAsNumber/scale.max) * (max-base));
    const settings = JSON.stringify(options);
    if (columns === next && lastWidth === width && settings === lastSettings) return;
    lastSettings = settings;
    if (columns && lastWidth === width) resizeGrid(root,gallery,reduced,() => pack(next,width));
    else {
      stopGridMotion(gallery);
      pack(next,width);
    }
  }
  function pack(next,width) {
    const {sizes,pattern} = specimenLayout(cards.size, options.cardCounts);
    const [small, normal, large] = options.cardSpans;
    gallery.style.gridAutoFlow = options.dense ? 'row dense' : 'row';
    gallery.style.setProperty('--card-columns',next);
    for (const {box,index} of cards.values()) {
      const span = Math.min(next,options.cardSpans[sizes[index]]);
      // The narrow stack switches sides every other row in the default layout.
      const swap = pattern && options.dense && next === small+normal+large && index % pattern === 5;
      box.style.gridColumn = (swap ? normal + 1 : 'auto') + ' / span ' + span;
    }
    columns = next;
    lastWidth = width;
    // Measure captions as well as artwork. Long names can wrap at small sizes.
    const boxes = [...cards.keys()];
    const rows = boxes.map(box => Math.ceil(box.getBoundingClientRect().height + options.gap));
    boxes.forEach((box,i) => box.style.gridRowEnd = 'span ' + rows[i]);
  }
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      if (entry.target === gallery) resize();
      else entry.target.style.gridRowEnd = 'span ' + Math.ceil(entry.contentRect.height + options.gap);
    }
  });
  observer.observe(gallery);
  for (const box of cards.keys()) observer.observe(box);
  reduced.addEventListener('change',motionChanged);
  resize();
  root.scrollTop = scroll ?? 0;
  return {resize,clear() {
    disposed=true;
    stopGridMotion(gallery);
    cancelAnimationFrame(frame);
    reduced.removeEventListener('change',motionChanged);
    observer.disconnect();
    preload.disconnect();
    visibility.disconnect();
    gallery.remove();
  }};
}
