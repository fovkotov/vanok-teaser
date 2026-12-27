const $ = s=>document.querySelector(s);
const {works,cases} = await fetch('/works.json').then(r=>r.json());
const art = $('#art'), lines = $('#lines'), info = $('aside'), filters = $('nav');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let list, index, position, destination, frame, group;
const cache = new Map();
function add(parent,tag,text) {
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  parent.append(node);
  return node;
}

function details(work) {
  const project=cases.find(c=>c.id===work.caseId);
  const key=project?.id || work.seriesId || '';
  if (key!==group) {
    group=key;
    info.replaceChildren();
    info.scrollTop=0;
    const value=k=>project?.[k]?.trim()==='—' ? '' : project?.[k]?.trim();
    if(value('title') || value('indexDescription')) {
      const intro=add(info,'section');
      if(value('title')) add(intro,'h2',value('title'));
      if(value('indexDescription')) add(intro,'p',value('indexDescription'));
    }
    function fields(keys) {
      let table;
      for(const field of keys) {
        if(!value(field)) continue;
        table ||= add(info,'dl');
        add(table,'dt',field[0].toUpperCase()+field.slice(1));
        add(table,'dd',field==='services'?value(field).replace(/,\s*/g,'\n'):value(field));
      }
    }
    fields(['client']);
    const related=project ? works.filter(w=>w.caseId===project.id) : work.seriesId ?
      works.filter(w=>w.seriesId===work.seriesId).sort((a,b)=>a.seriesPosition-b.seriesPosition) : [];
    if(related.length>1) {
      const grid=add(info,'div');
      grid.className='related';
      grid.setAttribute('role','group');
      grid.setAttribute('aria-label','Related works');
      for(const item of related) {
        const button=add(grid,'button');
        button.dataset.id=item.id;
        button.title=item.title || item.types.join(', ');
        button.setAttribute('aria-label',button.title);
        const clip=item.kind==='video' && (!item.preview || item.preview===item.src);
        const thumb=add(button,clip?'video':'img');
        thumb.alt='';
        thumb.muted=true;
        thumb.src=clip?item.src+'#t=0.1':item.preview||item.src;
        button.onclick=()=> {
          if(!list.includes(item)) select('All',item);
          else jump(list.indexOf(item));
        };
      }
    }
    fields(['team','services','date']);
  }
  for(const button of info.querySelectorAll('button')) {
    if(button.dataset.id===work.id) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
}

// Match the line field to the fitted media, including portrait and panoramic work.
function fit() {
  const media=art.firstChild;
  if(!media) return;
  const w=media.naturalWidth||media.videoWidth, h=media.naturalHeight||media.videoHeight;
  if(!w || !h) return;
  const ratio=Math.min(art.clientWidth/w,art.clientHeight/h);
  lines.style.width=w*ratio+'px';
  lines.style.top=art.offsetTop+(art.clientHeight+h*ratio)/2+10+'px';
}
new ResizeObserver(fit).observe(art);
function getMedia(work) {
  if(cache.has(work)) return cache.get(work);
  const video=work.kind==='video';
  const media=document.createElement(video?'video':'img');
  if(video) {
    media.muted=media.loop=media.playsInline=true;
    media.preload='metadata';
    if(work.preview && work.preview!==work.src) media.poster=work.preview;
    media.onloadedmetadata=fit;
  } else {
    media.alt=work.title||work.types.join(', ');
    media.onload=fit;
  }
  media.src=work.src;
  cache.set(work,media);
  return media;
}
function show(i) {
  if(index===i) return;
  index=i;
  const work=list[i], media=getMedia(work);
  art.firstChild?.pause?.();
  art.replaceChildren(media);
  if(!reduced.matches) media.play?.().catch(()=>{});
  fit();
  details(work);
  $('#caption').textContent=work.title||work.types.join(', ');
  $('#position').textContent=[i+1,list.length].map(n=>String(n).padStart(3,'0')).join(' / ');
  $('#prev').disabled=i===0;
  $('#next').disabled=i===list.length-1;
  const near=list.slice(Math.max(0,i-1),i+2);
  for(const item of cache.keys()) if(!near.includes(item)) cache.delete(item);
  near.forEach(getMedia);
}

const bars=Array.from({length:10},()=>add(lines,'i'));
function paint() {
  show(Math.round(position));
  const pitch=lines.clientHeight/bars.length;
  bars.forEach((bar,i)=>{
    const phase=((i-position*bars.length)%bars.length+bars.length)%bars.length;
    const height=1+Math.pow(Math.cos(Math.PI*i/bars.length),2)*(pitch*.74-1);
    bar.style.height=height+'px';
    bar.style.transform='translateY('+phase*pitch+'px)';
  });
}
new ResizeObserver(paint).observe(lines);
const bound=n=>Math.min(list.length-1,Math.max(0,n));
function jump(i) {
  cancelAnimationFrame(frame);
  frame=0;
  position=destination=bound(i);
  paint();
}
function tick() {
  position+=(destination-position)*.19;
  if(Math.abs(destination-position)<.002) position=destination;
  paint();
  frame=position===destination?0:requestAnimationFrame(tick);
}
function move(to) {
  destination=bound(to);
  if(reduced.matches) jump(destination);
  else if(!frame) frame=requestAnimationFrame(tick);
}
function select(type,item) {
  list=type==='All'?works:works.filter(w=>w.types.includes(type));
  for(const button of filters.children) button.setAttribute('aria-pressed',button.textContent===type);
  index=-1;
  jump(item?list.indexOf(item):0);
}
for(const type of ['All','Covers','Posters','Clothes','Letterings','Typefaces','Logotypes','Titles','Objects','Tools','Art-Direction']) {
  add(filters,'button',type).onclick=()=>select(type);
}
select('All');
$('#start').onclick=()=>select('All');
$('#prev').onclick=()=>move(index-1);
$('#next').onclick=()=>move(index+1);
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey) return;
  const i={ArrowDown:index+1,ArrowRight:index+1,ArrowUp:index-1,ArrowLeft:index-1,Home:0,End:list.length-1}[e.key];
  if(i===undefined) return;
  e.preventDefault();
  if(Math.abs(i-index)>1) jump(i); else move(i);
});

let settle;
function scrollByPixels(delta) {
  move(destination+delta/Math.min(190,Math.max(145,innerHeight*.22)));
  clearTimeout(settle);
  settle=setTimeout(()=>move(Math.round(destination)),160);
}
addEventListener('wheel',e=>{
  if(e.ctrlKey || !e.deltaY || (info.contains(e.target) && info.scrollHeight>info.clientHeight)) return;
  e.preventDefault();
  scrollByPixels(e.deltaY*[1,16,innerHeight][e.deltaMode]);
},{passive:false});
let drag;
addEventListener('pointerdown',e=>{
  if(e.target.closest('header,nav,aside,button') || !e.isPrimary) return;
  drag=e.clientY;
  e.target.setPointerCapture(e.pointerId);
});
addEventListener('pointermove',e=>{
  if(drag===undefined || !e.isPrimary) return;
  scrollByPixels(drag-e.clientY);
  drag=e.clientY;
});
for(const event of ['pointerup','pointercancel']) addEventListener(event,()=>drag=undefined);
$('#theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = (Number(root.dataset.theme || 0) + 1) % 4;
};
$('.email').onclick = async event => {
  event.preventDefault();
  const link = event.currentTarget;
  try {
    await navigator.clipboard.writeText('vanokregular@gmail.com');
    link.textContent = 'Copied';
    setTimeout(() => link.textContent = 'vanokregular@gmail.com', 1200);
  } catch { location.href = link.href; }
};
