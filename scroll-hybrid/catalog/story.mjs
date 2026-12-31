import {smoothScroll} from './smooth-scroll.mjs?v=tuning';
import {storyZoom} from './index-zoom.mjs?v=panel-fade';
import {dartButton,mountDartThrow} from './index-dart-throw.mjs?v=shared-button';
import {filterMotion} from './filter-motion.mjs';
import {projects,euphoria,fromCatalog,caseIds} from './story-data.mjs?v=g8-cover';
import {gridAssets} from './grid.mjs?v=g8-cover';
import {mountGrid} from './story-grid.mjs?v=g8-cover';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const projectFor = id => projects.find(p=>p[0]===id);
// Keep the catalog ID for artwork, credits and existing links.
const caseSlugs = new Map(Object.entries(caseIds).map(([slug,id])=>[id,slug]));
const route = id => '#/case/'+(caseSlugs.get(id) || id);

export function mountStories(indexPage, loadCatalog, centerBoardCase, navigateBoard) {
  const panel = document.createElement('section');
  panel.className='story';
  panel.hidden=true;
  panel.innerHTML=`
    <div class="story-scroll">
      <div class="story-controls">
        <aside>
          ${dartButton}
          <button class="story-dot" aria-label="Cases" aria-expanded="true"></button>
          <nav aria-label="Cases"></nav>
          <div class="index-category-preview" aria-hidden="true"></div>
        </aside>
      </div>
      <section class="story-hero">
        <h1 data-pin="title"></h1>
        <button class="story-cover" aria-label="View cover"></button>
      </section>
      <div class="story-body"></div>
    </div>`;
  document.body.append(panel);
  const get = selector=>panel.querySelector(selector);
  const header=document.querySelector('.hybrid-header');
  const home=header.querySelector('.intro-name');
  const theme=document.querySelector('.intro-theme-toggle');
  const root=document.documentElement;
  let headerEntry;
  function setInk(){
    root.style.setProperty('--story-ink',panel.style.color);
  }
  function showHeader(){
    // The cover can be clicked mid-push. Its offset is only an entrance frame.
    const start = source ? header.getBoundingClientRect().top : 0;
    root.classList.add('reading-story');
    if(start > 0 && !reduced.matches && document.body.dataset.layout !== 'mobile'){
      headerEntry = header.animate(
        [{transform:`translateY(${start}px)`}, {transform:'translateY(0)'}],
        {duration:260, easing:'cubic-bezier(.22,.75,.19,1)'}
      );
    }
  }
  function hideHeader(){
    headerEntry?.cancel();
    root.classList.remove('reading-story');
    root.style.removeProperty('--story-ink');
  }
  const scroll=get('.story-scroll'), body=get('.story-body'), menu=get('aside nav');
  const caseScroll=smoothScroll({wrapper:scroll,content:scroll,eventsTarget:panel});
  function resetScroll(){
    if(caseScroll.current)caseScroll.current.scrollTo(0,{immediate:true,force:true});
    else scroll.scrollTop=0;
  }
  const cover=get('.story-cover'), title=get('h1'), dot=get('.story-dot');
  const local=['localhost','127.0.0.1'].includes(location.hostname);
  let current, source, data, grid, revision=0, pinned=false;
  const catalog=()=>data ||= loadCatalog().then(result=>result || fetch('catalog/published.json').then(r=>r.json()));
  const preview=get('.index-category-preview');
  const previousPreview=new Map();
  let previewRequest=0;
  function hidePreview(){
    previewRequest++;
    preview.replaceChildren();
  }
  async function showPreview(id){
    if(panel.hidden || panel.classList.contains('compact') || matchMedia('(hover:none)').matches)return;
    const request=++previewRequest;
    // Only the case body supplies candidates. The banner is a separate asset.
    const content=id==='euphoria'?euphoria():fromCatalog(await catalog(),id);
    const images=content.blocks.flatMap(block=>block.tiles).filter(tile=>tile.kind==='image');
    const choices=images.length>1?images.filter(tile=>tile.src!==previousPreview.get(id)):images;
    while(choices.length && request===previewRequest){
      const [tile]=choices.splice(Math.floor(Math.random()*choices.length),1);
      const hash=gridAssets[tile.src.split(/[?#]/,1)[0]];
      const img=new Image();
      img.alt='';
      img.src=hash?new URL('./grid/'+hash+'-480.webp',import.meta.url).href:(tile.preview || tile.src);
      try{await img.decode();}catch{continue;}
      if(request!==previewRequest)return;
      previousPreview.set(id,tile.src);
      const frame=document.createElement('span');
      frame.className='index-image';
      frame.dataset.state='ready';
      frame.append(img);
      preview.replaceChildren(frame);
      return;
    }
  }
  const items=projects.map(([id,name],index)=>{
    const a=document.createElement('a');
    a.href=new URL(route(id),location.href);
    a.setAttribute('aria-label',name);
    a.setAttribute('data-dart-filter','');
    const caption=document.createElement('span');
    a.style.setProperty('--row',index);
    const label=document.createElement('span');
    label.className='story-label';
    caption.append(label);
    a.append(caption);
    Array.from(name).forEach((letter,i)=>{
      const glyph=document.createElement('span');
      glyph.textContent=letter;
      glyph.style.setProperty('--in',i*11+'ms');
      glyph.style.setProperty('--out',(name.length-i-1)*11+'ms');
      label.append(glyph);
    });
    const reveal=()=>showPreview(id).catch(()=>{});
    a.onpointerenter=e=>{if(e.pointerType!=='touch')reveal();};
    a.onpointerleave=hidePreview;
    a.onfocus=()=>{if(a.matches(':focus-visible'))reveal();};
    a.onblur=hidePreview;
    a.onclick=e=>{e.preventDefault();select(id);};
    menu.append(a);
    return a;
  });
  // Keep the flight in viewport coordinates while the sidebar slides.
  const launcher=get('.index-dart-launch');
  const resetDart=mountDartThrow(panel,launcher,null,panel);
  // Follow the moving content until the menu finishes opening or closing.
  panel.addEventListener('transitionrun',e=>{
    if(e.propertyName==='translate' && (e.target===body||e.target===menu)){
      panel.dispatchEvent(new Event('filtermotion'));
    }
  });
  launcher.addEventListener('pointerdown',()=>{
    if(scroll.scrollTop>10)expand(true);
  });
  const indicator=document.createElement('span');
  indicator.className='index-filter-dot';
  indicator.setAttribute('aria-hidden','true');
  menu.append(indicator);
  const moveDot=filterMotion(menu,indicator);
  function positionDot(animate){
    if(panel.hidden||!current)return;
    const compact=panel.classList.contains('compact');
    const active=compact?null:menu.querySelector('[aria-current]');
    const size=parseFloat(getComputedStyle(menu).fontSize)*1.15;
    moveDot(items,active,size,size+4,animate);
  }
  new ResizeObserver(()=>positionDot(false)).observe(menu);
  function select(id){
    if(id===current)return resetScroll();
    history.replaceState(history.state,'',route(id));
    render(id);
  }
  function expand(value){
    pinned=value;
    collapse();
  }
  function collapse(){
    const down=scroll.scrollTop>10;
    const atEnd=down && scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<=12;
    const open=pinned || atEnd;
    const changed=panel.classList.contains('compact')!==(down&&!open);
    panel.classList.toggle('peek',open);
    panel.classList.toggle('compact',down&&!open);
    if(changed){
      if(!open && down)hidePreview();
      positionDot(true);
    }
    panel.classList.toggle('shift',down&&open);
    dot.setAttribute('aria-expanded',String(!down||open));
  }
  scroll.addEventListener('scroll',collapse,{passive:true});
  const endObserver=new ResizeObserver(()=>{if(!panel.hidden)collapse();});
  endObserver.observe(body);
  endObserver.observe(scroll);
  dot.onpointerenter=e=>{if(e.pointerType==='mouse'&&scroll.scrollTop>10)expand(true);};
  dot.onclick=()=>expand(!pinned);
  get('aside').onpointerleave=()=>expand(false);
  menu.onfocusin=()=>expand(true);
  get('aside').onfocusout=e=>{if(!get('aside').contains(e.relatedTarget))expand(false);};
  scroll.onpointerdown=e=>{if(!e.target.closest('aside'))expand(false);};
  theme.addEventListener('click',event=>{
    if(panel.hidden)return;
    event.stopPropagation();
    const bg=panel.style.backgroundColor;
    panel.style.backgroundColor=panel.style.color;
    panel.style.color=bg;
    setInk();
  });

  let imageZoom;
  function showImage(tile,media){
    imageZoom?.dispose();
    imageZoom=null;
    const tiles=grid?.tiles() || [];
    const images=tiles.includes(tile)?tiles:[tile,...tiles];
    const name=projectFor(current)[1];
    const works=images.map(item=>({
      id:'story-'+current+'-'+item.id,caseId:current,title:item.label||name,
      primary:'Artwork',types:['Artwork'],status:'published',previewIndex:0,media:[item],
    }));
    indexPage.story={works,name,back:route(current),cases:records?.cases||[{id:current,title:name,indexDescription:title.textContent}]};
    const id=works[images.indexOf(tile)].id;
    indexPage.story.palette={background:panel.style.backgroundColor,ink:panel.style.color};
    if(!reduced.matches && media instanceof HTMLImageElement && media.naturalWidth){
      imageZoom=storyZoom(id,media);
      indexPage.story.zoom=imageZoom;
    }
    location.hash='#/index/work/'+id;
  }
  function closeImage(){
    const view=indexPage.querySelector('.index-detail[data-story-work]');
    const work=indexPage.story?.works.find(item=>item.id===view?.dataset.storyWork);
    if(!work || reduced.matches)return imageZoom?.dispose();
    const file=work.media[0];
    const key=file.id==='cover'?'cover':'tile-'+file.id;
    const target=get('img[data-pin="'+CSS.escape(key)+'"]');
    if(!target)return imageZoom?.dispose();
    const viewer=view.querySelector('.index-viewer-media');
    const visible=[...viewer.querySelectorAll('img')].find(img=>img.naturalWidth && getComputedStyle(img).visibility==='visible');
    if(!target.naturalWidth && !visible)return imageZoom?.dispose();

    // Keep the original scroll offset unless the selected slide is outside it.
    const rect=target.getBoundingClientRect();
    if(rect.bottom<=0 || rect.top>=scroll.clientHeight){
      scroll.scrollTop+=rect.top+(rect.height-scroll.clientHeight)/2;
      collapse();
    }
    if(imageZoom?.id!==work.id){
      imageZoom?.dispose();
      imageZoom=storyZoom(work.id,target,target.naturalWidth ? target : visible);
    }
    imageZoom.close(viewer,panel.style.backgroundColor);
  }

  let records;
  function setGrid(content){
    title.textContent=content.lead;
    grid=mountGrid(body,current,content.blocks,showImage,local);

  }
  function render(id){
    if(current)panel.dispatchEvent(new Event('storychange'));
    grid?.destroy();
    cover.getAnimations().forEach(animation=>animation.finish());
    const ticket=++revision;
    const [,name,bg,ink]=projectFor(id);
    current=id;
    panel.dataset.project=id;
    panel.style.backgroundColor=bg;
    panel.style.color=ink;
    setInk();
    panel.setAttribute('aria-label',name);
    items.forEach((item,i)=>{
      if(projects[i][0]===id)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    });
    resetScroll();
    expand(false);
    positionDot(!source);
    const video=id==='kaik';
    const art=document.createElement(video?'video':'img');
    art.dataset.pin='cover';
    if(video){
      const boardVideo=source?.querySelector('.case-cover-background video');
      const path='design/case-covers/current/kaik/freestyle';
      art.muted=art.loop=art.playsInline=art.autoplay=true;
      art.poster=boardVideo?.dataset.poster || path+'-poster.webp';
      art.src=boardVideo?.currentSrc || boardVideo?.dataset.src || path+'.mp4?v=grain';
      if(boardVideo?.currentTime)art.currentTime=boardVideo.currentTime;
    }else{
      art.alt=name;
      art.src='design/case-covers/scroll/'+id+(id==='sub-urban'?'.preview':'.1600')+'.webp';
    }
    cover.replaceChildren(art);
    cover.onclick=()=>showImage({kind:video?'video':'image',src:art.src,id:'cover'},art);
    grid=null;
    body.replaceChildren();
    title.textContent=name;
    if(id==='euphoria')title.textContent=euphoria().lead;
    if(!source&&!reduced.matches){
      cover.animate([{transform:'scale(.965)'},{transform:'scale(1.0125)',offset:.65},{transform:'none'}],{duration:270,easing:'ease-out'});
      title.animate([{opacity:0},{opacity:1}],160);
    }
    catalog().then(result=>{
      records=result;
      if(revision===ticket)setGrid(fromCatalog(result,id));
    }).catch(()=>{if(revision===ticket&&!grid){data=null;if(id==='euphoria')setGrid(euphoria());else body.textContent='Catalog unavailable';}});
  }

  const zoomTiming={duration:600,easing:'cubic-bezier(.22,.75,.19,1)',fill:'both'};

  // Freeze sticky text and scroll-driven thumbnails in banner coordinates.
  // The overlay travels inside the cover, including on the way back.
  function bannerMotion(card,board,hero,opening){
    const layers=document.createElement('div');
    layers.className='story-banner-layers flat-cases';
    layers.inert=true;
    layers.setAttribute('aria-hidden','true');
    const cardBox=card.getBoundingClientRect();
    layers.style.width=cardBox.width+'px';
    layers.style.height=board.height+'px';
    const group=card.cloneNode(false);
    group.removeAttribute('id');
    group.classList.remove('case');
    layers.append(group);
    cover.append(layers);
    // A homepage-only composition fades with the caption over the case's own cover.
    for(const node of card.querySelectorAll('[data-banner-art],.flat-caption,.flat-thumb-band')){
      const rect=node.getBoundingClientRect();
      if(!rect.width||!rect.height)continue;
      const copy=node.cloneNode(true);
      Object.assign(copy.style,{
        position:'absolute',inset:'auto',left:(rect.left-board.left)+'px',top:(rect.top-board.top)+'px',
        width:rect.width+'px',height:rect.height+'px',margin:'0',maxWidth:'none',
        translate:'none',transform:'none',animation:'none',visibility:'visible',
      });
      for(const img of copy.querySelectorAll('img[data-src]'))img.src=img.dataset.src;
      group.append(copy);
      copy.scrollLeft=node.scrollLeft;
    }
    const frames=(full,small)=>opening?[full,small]:[small,full];
    const box=r=>({position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',transform:'none'});
    const motion=cover.animate(frames(box(board),box(hero)),zoomTiming);
    layers.animate(frames(
      {transform:'scale(1)',opacity:1},
      {transform:'scale('+(hero.width/board.width)+','+(hero.height/board.height)+')',opacity:0}
    ),zoomTiming);
    const dispose=()=>{
      layers.remove();
      motion.cancel();
    };
    return {motion,dispose};
  }

  function enter(card){
    const start=card.querySelector('.case-cover').getBoundingClientRect();
    const end=cover.getBoundingClientRect();
    const img=card.querySelector('.flat-background-plane:not([data-banner-art]) img');
    const art=cover.firstChild;
    const slot=art instanceof HTMLImageElement && img?.naturalWidth?document.createComment('board artwork'):null;
    if(slot){
      img.replaceWith(slot);
      cover.replaceChildren(img);
    }
    const {motion,dispose}=bannerMotion(card,start,end,true);
    for(const node of [title,get('aside'),body,get('.index-dart-flight')]){
      node.animate([{opacity:0,visibility:'hidden'},{opacity:1,visibility:'visible'}],{
        delay:zoomTiming.duration, duration:220, easing:'ease-out', fill:'backwards',
      });
    }
    motion.oncancel=motion.onfinish=()=>{
      motion.oncancel=motion.onfinish=null;
      dispose();
      if(slot){
        if(img.parentNode===cover)cover.replaceChildren(art);
        slot.replaceWith(img);
      }
    };
  }
  let returning=false;
  async function returnToBoard(){
    if(returning||panel.hidden)return;
    const url=new URL(home.href);
    if(reduced.matches){location.hash=url.hash;return;}
    const start=cover.getBoundingClientRect();
    const onHero=start.top>=0 && start.top<innerHeight;
    returning=true;
    const animations=[];
    let cleanup;
    const original=location.href;
    try{
      if(!onHero){
        await navigateBoard(url,true);
        return;
      }
      const end=centerBoardCase(current);
      if(!end){location.hash=url.hash;return;}
      panel.inert=true;
      resetDart();
      const banner=document.querySelector(`.flat-cases [data-case="${current}"]`);
      // Let the board settle its sticky caption and scroll-linked rail.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(location.href!==original)return;
      const {motion,dispose}=bannerMotion(banner,end,start,false);
      cleanup=dispose;
      const targetImage=banner?.querySelector('.flat-background-plane img');
      const image=cover.querySelector('img');
      if(image && targetImage){
        animations.push(image.animate([
          {objectPosition:getComputedStyle(image).objectPosition},
          {objectPosition:getComputedStyle(targetImage).objectPosition}
        ],zoomTiming));
      }
      for(const node of [title,get('aside'),body,get('.index-dart-flight')]){
        animations.push(node.animate([{opacity:1},{opacity:0}],{duration:170,fill:'forwards'}));
      }
      await motion.finished;
      if(location.href===original)navigateBoard(url,false);
    }finally{
      cleanup?.();
      animations.forEach(a=>a.cancel());
      panel.inert=false;
      returning=false;
    }
  }
  function sync(){
    // A standalone reload has no temporary slide collection. Restore its case.
    if(!indexPage.story&&location.hash.startsWith('#/index/work/story-')){
      const project=projects.find(([id])=>location.hash.startsWith('#/index/work/story-'+id+'-'));
      if(project)history.replaceState(null,'',route(project[0]));
    }
    const [,section,slug]=location.hash.split('/');
    const id=section==='case' ? (caseIds[slug] || slug) : '';
    const viewing=location.hash.startsWith('#/index/work/story-')&&indexPage.story;
    const active=!!projectFor(id);
    if(viewing){
      indexPage.style.setProperty('--board-bg',viewing.palette.background);
      indexPage.style.setProperty('--blue',viewing.palette.ink);
      // A native SVG cursor cannot inherit currentColor from the viewer.
      const cross=`<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 13 13"><path d="M.5 .5l12 12M12.5 .5l-12 12" stroke="${viewing.palette.ink}"/></svg>`;
      indexPage.style.setProperty('--story-close',`url("data:image/svg+xml,${encodeURIComponent(cross)}")`);
    }else{
      indexPage.style.removeProperty('--board-bg');
      indexPage.style.removeProperty('--blue');
      indexPage.style.removeProperty('--story-close');
      if(indexPage.story)indexPage.story.zoom=null;
    }
    if(!active&&!panel.hidden){
      hidePreview();
      if(!returning)panel.dispatchEvent(new Event('storyleave'));
      resetDart();
      if(location.hash==='#/board')centerBoardCase(current);
    }
    if(active && panel.hidden)showHeader();
    if(!active && !panel.hidden)hideHeader();
    const returningFromImage=active && panel.hidden && current===id;
    panel.hidden=!active;
    if(returningFromImage)closeImage();
    // popstate and hashchange can both paint the same case during a return.
    else if(imageZoom && !(active && current===id) && (!viewing || location.hash!=='#/index/work/'+imageZoom.id)){
      imageZoom.dispose();
      imageZoom=null;
    }
    if(active && current===id)setInk();
    if(active){
      if(current!==id)render(id);
      if(source&&!reduced.matches)enter(source);
      source=null;
    }else if(!viewing){
      grid?.destroy();
      current=null;
      indexPage.story=null;
      grid=null;
      body.replaceChildren();
      revision++;
    }
    caseScroll.setActive(active);
    for(const video of panel.querySelectorAll('video')) active?video.play().catch(()=>{}):video.pause();
  }
  addEventListener('keydown',e=>{
    if(panel.hidden||e.defaultPrevented)return;
    if(e.key==='Escape'){
      if(grid?.editing)grid.toggle();
      else if(pinned)expand(false);
      else returnToBoard();
    }
    if(local&&e.code==='KeyE'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat)grid?.toggle();
  });
  return {sync,scroll,returnToBoard,get active(){return !panel.hidden;},bind(card,target){
    target.tabIndex=0;
    target.setAttribute('role','link');
    target.setAttribute('aria-label',card.getAttribute('aria-label')||card.dataset.case);
    function open(e){
      if(e.target.closest('[data-preview], [data-preview-group],a,button')||getSelection()?.type==='Range')return;
      source=card;
      location.hash=route(card.dataset.case);
    }
    target.onclick=open;
    target.onkeydown=e=>{if(e.key==='Enter')open(e);};
    target.onpointerenter=()=>catalog().catch(()=>{data=null;});
  }};
}
