import {smoothScroll} from './smooth-scroll.mjs?v=tuning';
import {storyZoom} from './index-zoom.mjs?v=hero21';
import {dartButton,mountDartThrow} from './index-dart-throw.mjs?v=case-aim';
import {filterMotion} from './filter-motion.mjs';
import {projects,credits,coverSource,introduction,fromCatalog,caseIds} from './story-data.mjs?v=g8-cover';
import {gridAssets} from './grid.mjs?v=hero21';
import {mountGrid} from './story-grid.mjs?v=case-captions';
import {mountCaseSettings} from './story-spans.mjs?v=case-gap';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const projectFor = id => projects.find(p=>p[0]===id);
// Keep the catalog ID for artwork, credits and existing links.
const caseSlugs = new Map(Object.entries(caseIds).map(([slug,id])=>[id,slug]));
const route = id => '#/case/'+(caseSlugs.get(id) || id);

function creditRows(id){
  const {Client,Discipline,Work,Year,'Full film':film,...team}=Object.fromEntries(credits[id] || []);
  const roles=Object.entries(team).map(([role,name])=>role+': '+name);
  const services=(Discipline || Work || '').split(', ').map(s=>s.charAt(0).toUpperCase()+s.slice(1));
  return [
    ['Client',Client],['Team',roles.join('\n')],['Services',services.join('\n')],
    ['Date',Year],['Full film',film],
  ].filter(([,value])=>value);
}

export function mountStories(indexPage, loadCatalog, centerBoardCase, navigateBoard) {
  const panel = document.createElement('section');
  panel.className='story';
  panel.style.setProperty('--case-count',projects.length);
  panel.hidden=true;
  panel.innerHTML=`
    <div class="story-scroll">
      <section class="story-hero">
        <aside>${dartButton}</aside>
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
  const scroll=get('.story-scroll'), body=get('.story-body');
  const caseScroll=smoothScroll({wrapper:scroll,content:scroll,eventsTarget:panel});
  function resetScroll(){
    if(caseScroll.current)caseScroll.current.scrollTo(0,{immediate:true,force:true});
    else scroll.scrollTop=0;
  }
  const cover=get('.story-cover'), title=get('h1');
  const local=['localhost','127.0.0.1'].includes(location.hostname);
  let current, source, data, grid, revision=0;
  const settings=mountCaseSettings(()=>{
    // Keep the artwork being inspected in view while previewing new rules.
    const anchor=document.elementFromPoint(innerWidth*.36,innerHeight*.5)?.closest('.story-tile');
    const before=anchor?.getBoundingClientRect().top;
    grid?.pack();
    if(anchor){
      const top=scroll.scrollTop+anchor.getBoundingClientRect().top-before;
      if(caseScroll.current)caseScroll.current.scrollTo(top,{immediate:true,force:true});
      else scroll.scrollTop=top;
    }
  });
  const catalog=()=>data ||= Promise.resolve(loadCatalog()).catch(()=>null)
    .then(result=>result || fetch('catalog/published.json').then(r=>r.json()))
    .catch(()=>{data=null;return {cases:[],works:[]};});
  const previousPreview=new Map();
  let previewRequest=0;
  function hidePreview(){
    previewRequest++;
    for(const preview of panel.querySelectorAll('.index-category-preview'))preview.replaceChildren();
  }
  async function showPreview(id,preview){
    if(panel.hidden || matchMedia('(hover:none)').matches)return;
    const request=++previewRequest;
    // Only the case body supplies candidates. The banner is a separate asset.
    const content=fromCatalog(await catalog(),id);
    const images=content.blocks.flatMap(block=>block.tiles).filter(tile=>tile.kind==='image' && tile.src!==coverSource(id));
    const choices=images.length>1?images.filter(tile=>tile.src!==previousPreview.get(id)):images;
    while(choices.length && request===previewRequest){
      const [tile]=choices.splice(Math.floor(Math.random()*choices.length),1);
      const hash=gridAssets[tile.src.split(/[?#]/,1)[0]];
      const img=new Image();
      img.alt='';
      if(tile.darkPanel)img.dataset.darkPanel='';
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
  // Both lists live in the document flow, alongside their own preview.
  function mountMenu(aside){
    const menu=document.createElement('nav');
    menu.setAttribute('aria-label','Cases');
    const preview=document.createElement('div');
    preview.className='index-category-preview';
    preview.setAttribute('aria-hidden','true');
    aside.append(menu,preview);
    const items=projects.map(([id,name])=>{
      const a=document.createElement('a');
      a.href=new URL(route(id),location.href);
      a.setAttribute('aria-label',name);
      a.setAttribute('data-dart-filter','');
      const caption=document.createElement('span');
      caption.textContent=name;
      a.append(caption);
      const reveal=()=>showPreview(id,preview).catch(()=>{});
      a.onpointerenter=e=>{if(e.pointerType!=='touch')reveal();};
      a.onpointerleave=hidePreview;
      a.onfocus=()=>{if(a.matches(':focus-visible'))reveal();};
      a.onblur=hidePreview;
      a.onclick=e=>{e.preventDefault();select(id);};
      menu.append(a);
      return a;
    });
    const indicator=document.createElement('span');
    indicator.className='index-filter-dot';
    indicator.setAttribute('aria-hidden','true');
    menu.append(indicator);
    const moveDot=filterMotion(menu,indicator);
    function positionDot(animate){
      if(panel.hidden||!menu.isConnected||!current)return;
      const active=menu.querySelector('[aria-current]');
      const size=parseFloat(getComputedStyle(menu).lineHeight);
      moveDot(items,active,size,size+4,animate);
    }
    new ResizeObserver(()=>positionDot(false)).observe(menu);
    return function markCurrent(animate){
      items.forEach((item,i)=>{
        if(projects[i][0]===current)item.setAttribute('aria-current','page');
        else item.removeAttribute('aria-current');
      });
      positionDot(animate);
    };
  }
  const endAside=document.createElement('aside');
  const markIntro=mountMenu(get('.story-hero aside'));
  const markEnd=mountMenu(endAside);
  const resetDart=mountDartThrow(panel,get('.index-dart-launch'),null,panel);
  function select(id){
    if(id===current)return resetScroll();
    history.replaceState(history.state,'',route(id));
    render(id);
  }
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
    const project=records?.cases.find(item=>item.id===current);
    const cases=[{id:current,title:name,...project,indexDescription:title.textContent}];
    indexPage.story={works,name,back:route(current),cases};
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
    grid=mountGrid(body,current,content.blocks,showImage,local,settings);
    const finale=document.createElement('footer');
    finale.className='story-end';
    const table=document.createElement('dl');
    table.className='story-credits';
    for(const [label,value] of creditRows(current)){
      const pair=document.createElement('div');
      const term=document.createElement('dt'), description=document.createElement('dd');
      term.dataset.pin='credit-label-'+label;
      description.dataset.pin='credit-value-'+label;
      term.textContent=label;
      if(label==='Full film' && value.startsWith('vimeo.com/')){
        const link=document.createElement('a');
        link.href='https://'+value;
        link.textContent=value;
        description.append(link);
      }else description.textContent=value;
      pair.append(term,description);
      table.append(pair);
    }
    finale.append(table,endAside);
    body.append(finale);
    markEnd(false);
  }
  function render(id){
    hidePreview();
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
    resetScroll();
    markIntro(!source);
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
      art.src=coverSource(id);
    }
    cover.replaceChildren(art);
    cover.onclick=()=>showImage({kind:video?'video':'image',src:art.src,id:'cover'},art);
    grid=null;
    body.replaceChildren();
    title.textContent=introduction(id);
    if(!source&&!reduced.matches){
      cover.animate([{transform:'scale(.965)'},{transform:'scale(1.0125)',offset:.65},{transform:'none'}],{duration:270,easing:'ease-out'});
      title.animate([{opacity:0},{opacity:1}],160);
    }
    catalog().then(result=>{
      records=result;
      if(revision===ticket)setGrid(fromCatalog(result,id));
    });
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
      settings.panel.close();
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
    const film=cover.querySelector('video');
    if(film)active?film.play().catch(()=>{}):film.pause();
  }
  // The previous view may still be mounted while board assets are loading.
  // Let the visible case claim its shortcut before the other views handle it.
  addEventListener('keydown',e=>{
    if(panel.hidden||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.repeat||document.querySelector(':modal'))return;
    if(e.code==='KeyM' && (settings.panel.open || !e.target.closest?.('input, textarea, [contenteditable=true]'))){
      e.preventDefault();
      settings.toggle();
      return;
    }
    if(settings.panel.open && e.key==='Escape'){
      e.preventDefault();
      settings.panel.close();
    }
  },{capture:true});
  addEventListener('keydown',e=>{
    if(panel.hidden||settings.panel.open||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.key==='Escape'){
      if(grid?.editing)grid.toggle();
      else returnToBoard();
    }
    if(local&&e.code==='KeyE')grid?.toggle();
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
