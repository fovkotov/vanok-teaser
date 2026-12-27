import {smoothScroll} from './smooth-scroll.mjs';
const $ = s=>document.querySelector(s);
const {works,cases} = await fetch('/works.json').then(r=>r.json());
const art = $('#art'), rail = $('#rail'), info = $('aside'), filters = $('nav');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scroll = smoothScroll({
  wheelMultiplier: .78,
  prevent: el => (el===info || el===filters) && el.scrollHeight>el.clientHeight,
});
scroll.setActive(true);
let list, index, group, offsets, mid;
const cache = new Map();
function add(parent,tag,text) {
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  parent.append(node);
  return node;
}

function details(work) {
  const project=cases.find(c=>c.id===work.caseId);
  const key=project?.id || work.seriesId || work.id;
  if (key!==group) {
    group=key;
    info.replaceChildren();
    info.scrollTop=0;
    if(work.kind==='font' && work.title) {
      const table=add(info,'dl');
      add(table,'dt','Typeface');
      add(table,'dd',work.title);
    }
    const value=k=>project?.[k]?.trim()==='—' ? '' : project?.[k]?.trim();
    if(value('title') || value('indexDescription')) {
      const intro=add(info,'section');
      if(value('title')) add(intro,'h2',value('title'));
      if(value('indexDescription')) {
        const copy=add(intro,'button',value('indexDescription'));
        copy.className='description';
        copy.setAttribute('aria-expanded','false');
        copy.onclick=()=>copy.setAttribute('aria-expanded',copy.getAttribute('aria-expanded')!=='true');
      }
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
        thumbnail(button,item);
        button.onclick=()=> {
          if(!list.includes(item)) select('All',item);
          else jump(list.indexOf(item));
        };
      }
    }
    fields(['team','services','date']);
  }
  for(const button of info.querySelectorAll('.related button')) {
    if(button.dataset.id===work.id) {
      button.setAttribute('aria-current','true');
      const strip=button.parentElement;
      const bounds=strip.getBoundingClientRect();
      const tile=button.getBoundingClientRect();
      strip.scrollLeft+=(tile.left+tile.right-bounds.left-bounds.right)/2;
    }
    else button.removeAttribute('aria-current');
  }
}

function getMedia(work) {
  if(cache.has(work)) return cache.get(work);
  const video=work.kind==='video';
  const media=document.createElement(video?'video':'img');
  if(video) {
    media.muted=media.loop=media.playsInline=true;
    media.preload='metadata';
    if(work.preview && work.preview!==work.src) media.poster=work.preview;

  } else {
    media.alt=work.title||work.types.join(', ');
    media.onload=()=>media.classList.add('ready');

  }
  media.onerror=()=>{
    if(work.preview && work.preview!==work.src && !media.dataset.retry) {
      media.dataset.retry='true';
      media.src=work.preview;
    } else if(art.firstChild===media) art.replaceChildren('Media unavailable');
  };
  media.src=work.webSrc||work.src;
  cache.set(work,media);
  return media;
}
$('.email').onclick = async event => {
  event.preventDefault();
  const link = event.currentTarget;
  try {
    await navigator.clipboard.writeText('vanokregular@gmail.com');
    link.textContent = 'Copied';
    setTimeout(() => link.textContent = 'vanokregular@gmail.com', 1200);
  } catch { location.href = link.href; }
};

const fonts=works.filter(w=>w.kind==='font');
for(const work of fonts) {
  const face=new FontFace(work.id,'url('+work.src+')');
  document.fonts.add(face);
  face.load().then(()=>{ if(list?.[index]===work) fitType(); });
}

let typed='';
// These Regular cuts lack Russian glyphs. Map ЙЦУКЕН keys to US QWERTY.
const latinOnly=new Set(['font-KrattKaik','font-Berlin','font-Venice']);
const russianKeys='ёйцукенгшщзхъфывапролджэячсмитьбю';
const englishKeys="`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const shiftedKeys='~QWERTYUIOP{}ASDFGHJKL:"ZXCVBNM<>';
function forTypeface(value) {
  if(!latinOnly.has(list[index]?.id)) return value;
  return value.replace(/[а-яё]/gi,letter=>{
    const lower=letter.toLowerCase();
    return (letter===lower?englishKeys:shiftedKeys)[russianKeys.indexOf(lower)];
  });
}
const sample='Vanok Regular';
const tester=document.createElement('div');
tester.className='tester';
const textBox=add(tester,'span');
textBox.contentEditable='plaintext-only';
textBox.setAttribute('role','textbox');
textBox.setAttribute('aria-label','Try this typeface');
textBox.spellcheck=false;
textBox.dataset.sample=sample;
const marker=add(tester,'i');
function fitType() {
  if(!tester.isConnected) return;
  const maxSize=Math.min(innerHeight*.28,innerWidth*.22);
  tester.style.fontSize=maxSize+'px';
  const size=Math.min(maxSize, maxSize*(tester.clientWidth-8)/(textBox.getBoundingClientRect().width+4));
  tester.style.fontSize=size+'px';
  tester.style.top=mid-1-(marker.getBoundingClientRect().top-tester.getBoundingClientRect().top)+'px';
}
function focusType() {
  if(document.activeElement===textBox) return;
  textBox.focus({preventScroll:true});
  const sel=getSelection();
  sel.selectAllChildren(textBox);
  sel.collapseToEnd();
}
textBox.onfocus=fitType;
textBox.onblur=fitType;
textBox.onbeforeinput=e=>{
  if(['insertParagraph','insertLineBreak'].includes(e.inputType)) e.preventDefault();
  if(e.inputType!=='insertText'||!e.data||e.isComposing||!e.cancelable) return;
  const mapped=forTypeface(e.data);
  if(mapped!==e.data) {
    e.preventDefault();
    document.execCommand('insertText',false,mapped);
  }
};
textBox.oninput=()=>{
  typed=textBox.textContent;
  if(!typed) textBox.replaceChildren();
  fitType();
};
textBox.onpaste=e=>{
  e.preventDefault();
  document.execCommand('insertText',false,forTypeface(e.clipboardData.getData('text/plain').replace(/\s*[\r\n]+\s*/g,' ')));
};
function showType(work) {
  art.dataset.place='font';
  tester.style.fontFamily=work.id+', Arial, sans-serif';
  textBox.textContent=forTypeface(typed);
  art.replaceChildren(tester);
  if(matchMedia('(pointer:fine)').matches) focusType();
  fitType();
}
function thumbnail(button,item) {
  if(item.kind==='font') {
    const glyph=add(button,'span','Aa');
    glyph.style.fontFamily=item.id;
    glyph.className='glyph';
    return;
  }
  const img=add(button,'img');
  img.alt='';
  img.loading='lazy';
  img.decoding='async';
  const choices=[...new Set([item.small,item.preview,item.kind==='image' && item.src].filter(Boolean))];
  img.onerror=()=>{
    if(choices.length) img.src=choices.shift();
    else img.className='failed';
  };
  img.src=choices.shift();
}

// Mix the index once. Each work keeps its grid position when scrolling back or filtering.
const order=[...works];
for(let i=order.length-1;i>0;i--) {
  const j=Math.floor(Math.random()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
}
const start=works[0];
order.splice(order.indexOf(start),1);
order.splice(7,0,start);
const placements=[
  'upper','right','low','high','lower','left',
  'above-table','left-edge','left-wide','top-middle','top-right',
  'bottom-middle','bottom-left','mid-right','mid-left','below-line'
];
const recent=[];
const lastByFilter=new Map();
let deck=[];
function nextPlace(work) {
  const tags=[...work.types];
  if(work.kind==='video') tags.push('Video');
  if(!deck.length) deck=[...placements];
  const options=deck.filter(place=>!recent.includes(place) &&
    tags.every(tag=>lastByFilter.get(tag)!==place));
  const pool=options.length ? options : placements.filter(place=>!recent.includes(place) &&
    tags.every(tag=>lastByFilter.get(tag)!==place));
  const place=pool[Math.floor(Math.random()*pool.length)];
  if(deck.includes(place)) deck.splice(deck.indexOf(place),1);
  recent.push(place);
  if(recent.length>8) recent.shift();
  tags.forEach(tag=>lastByFilter.set(tag,place));
  return place;
}
// Reserve the baseline first, then fill the remaining offset slots.
const lastColumn=new Map();
let previousColumn;
const free=order.filter(work=>{
  if(!work.types.some(t=>t==='Logotypes'||t==='Letterings') && !/\.svg(?:$|[?#])/i.test(work.src)) return true;
  const choices=[1,2,3,4,5,6,7,8].filter(col=>
    Math.abs(col-(previousColumn??-2))>=2 && work.types.every(tag=>lastColumn.get(tag)!==col));
  work.column=choices[Math.floor(Math.random()*choices.length)];
  work.place='baseline';
  previousColumn=work.column;
  work.types.forEach(tag=>lastColumn.set(tag,work.column));
  return false;
});
const count=Math.round(order.length*.30)-(order.length-free.length);
for(let i=0;i<count;i++) {
  const block=free.slice(Math.floor(i*free.length/count),Math.floor((i+1)*free.length/count))
    .filter(w=>w!==start);
  const small=block[Math.floor(Math.random()*block.length)];
  small.place=nextPlace(small);
}

function show(i) {
  if(index===i) return;
  rail.children[index]?.removeAttribute('aria-current');
  index=i;
  const work=list[i];
  rail.children[i].setAttribute('aria-current','true');
  art.dataset.place=work.place||'center';
  art.style.setProperty('--column',work.column||1);
  art.firstChild?.pause?.();
  if(work.kind==='font') showType(work);
  else {
    const media=getMedia(work);
    art.replaceChildren(media);
    if(!reduced.matches) media.play?.().catch(()=>{});
  }
  details(work);
  const close=list.slice(Math.max(0,i-1),i+2);
  for(const item of cache.keys()) if(!close.includes(item)) cache.delete(item);
  close.filter(w=>w.kind!=='font').forEach(getMedia);
}
function track() {
  // Row boundaries include half of the white space on either side of a thumbnail.
  const y=scrollY+mid;
  let lo=0, hi=offsets.length-1;
  while(lo<hi) {
    const m=Math.ceil((lo+hi)/2);
    if(offsets[m]<=y) lo=m; else hi=m-1;
  }
  show(lo);
}
function jump(i) {
  i=Math.max(0,Math.min(i,list.length-1));
  const row=rail.children[i];
  const target=offsets[i]+row.offsetHeight/2-mid;
  if(scroll.current) scroll.current.scrollTo(target,{immediate:true,force:true});
  else window.scrollTo(0,target);
  track();
}
function measure(i=index) {
  mid=$('#line').getBoundingClientRect().bottom;
  const railWidth=rail.clientWidth;
  const unit=Math.max(48,Math.min(railWidth,innerHeight*.15));
  for(const [j,row] of [...rail.children].entries()) {
    const factor=[.68,.95,.6,.82,1,.71,.9][j%7];
    const {width,height}=list[j];
    const maxHeight=width && height ? railWidth*height/width : Infinity;
    row.style.height=Math.round(Math.min(unit*factor-10,maxHeight)+4)+'px';
  }
  rail.style.paddingTop=Math.max(0,mid-rail.firstChild.offsetHeight/2)+'px';
  rail.style.paddingBottom=Math.max(0,innerHeight-mid-rail.lastChild.offsetHeight/2)+'px';
  offsets=[...rail.children].map(row=>row.offsetTop);
  scroll.current?.resize();
  jump(i);
  fitType();
}
function select(type,item) {
  list=order.filter(w=>type==='All'||(type==='Video'?w.kind==='video':w.types.includes(type)));
  if(type==='Typefaces' && fonts.length) {
    list=[...fonts,...list.filter(w=>w.kind!=='font')];
    if(item?.kind!=='font') item=fonts[0];
  }
  for(const button of filters.children) button.setAttribute('aria-pressed',button.textContent===type);
  rail.replaceChildren();
  index=-1;
  for(const [i,work] of list.entries()) {
    const button=add(rail,'button');
    button.setAttribute('aria-label',work.title||work.types.join(', '));
    button.dataset.id=work.id;
    thumbnail(button,work);
    button.onclick=()=>jump(i);
  }
  measure(list.includes(item)?list.indexOf(item):Math.min(5,Math.floor(list.length/2)));
}
for(const type of ['All','Covers','Posters','Clothes','Art-Direction','Logotypes','Letterings','Typefaces','Titles','Video','Objects','Tools']) {
  add(filters,'button',type).onclick=()=>select(type,list[index]);
}
$('#start').onclick=()=>select('All',start);
history.scrollRestoration='manual';
select('All',start);
addEventListener('scroll',track,{passive:true});
addEventListener('resize',()=>measure());
addEventListener('keydown',e=>{
  if(tester.isConnected && !e.isComposing) {
    if(e.key==='Escape') { textBox.blur(); return; }
    if(e.key.length===1 && !e.ctrlKey && !e.metaKey && !e.altKey) focusType();
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
  }
  if(e.ctrlKey||e.altKey||e.metaKey) return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
    const active=info.querySelector('.related [aria-current]');
    if(!active) return;
    e.preventDefault();
    const strip=active.parentElement;
    const next=e.key==='ArrowLeft'
      ? active.previousElementSibling || strip.lastElementChild
      : active.nextElementSibling || strip.firstElementChild;
    next.click();
    if(strip.contains(document.activeElement)) next.focus({preventScroll:true});
    return;
  }
  const to={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:list.length-1}[e.key];
  if(to!==undefined) {e.preventDefault();jump(to)}
});
