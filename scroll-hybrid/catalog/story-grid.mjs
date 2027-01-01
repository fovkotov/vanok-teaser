import {videoSource} from './video-source.mjs';
import {gridAssets} from './grid.mjs?v=hero21';
import {responsive} from './responsive.mjs?v=hero21';
import {mediaRatios} from './media-ratios.mjs?v=asset-ratios';
import {feedColumns, sizeFeedTiles} from './packed-grid.mjs?v=pixel-gap';
import {columns, caseSpan} from './story-spans.mjs?v=case-gap';

const compact = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait) and (pointer: coarse)');

function tileSources(tile, img) {
  if (/\.svg(?:$|[?#])/i.test(tile.src)) return '';
  const hash=gridAssets[tile.src];
  const options=new Map();
  if (hash) {
    const [width,,...sizes]=responsive[hash] || [];
    const copy=suffix=>new URL('./grid/'+hash+suffix+'.webp',import.meta.url).href;
    const fullWidth=width || tile.width;
    if (!fullWidth) return '';
    if (fullWidth>192) options.set(192,copy('-192'));
    if (fullWidth>480) options.set(480,copy('-480'));
    for (const w of sizes) options.set(w,copy('-r1-'+w));
    // Large photo previews are for scrolling only. The viewer keeps the original.
    if (!sizes.includes(1920)) options.set(fullWidth,tile.src);
    else if (!compact.matches) {
      // Show the tiny photo while a large, lazy desktop candidate is in flight.
      img.style.background='center / contain no-repeat url("'+copy('-192')+'")';
      img.addEventListener('load',()=>img.style.removeProperty('background'),{once:true});
    }
  } else if (tile.width && tile.height) {
    const fit=(w,h)=>Math.max(1,Math.round(Math.min(w,tile.width,h*tile.width/tile.height)));
    if (tile.small) options.set(fit(192,576),tile.small);
    if (tile.preview && tile.preview!==tile.src) options.set(fit(480,1440),tile.preview);
    if (tile.display) options.set(tile.displayWidth || fit(1600,2400),tile.display);
    for (const w of tile.widths || []) options.set(w,tile.src+'?w='+w);
    if (options.size) options.set(tile.width,tile.src);
  }
  return Array.from(options,([w,url])=>url+' '+w+'w').join(', ');
}

function ratioFor(tile) {
  const [width,height=1]=String(tile.ratio).split('/').map(Number);
  const [w,h]=responsive[gridAssets[tile.src]] || [];
  return w/h || width/height || tile.width/tile.height || mediaRatios[tile.src] || 1;
}

const storageKey=id=>'vanok.story.v3.'+id;

// Keep custom widths from earlier layouts. An older image sequence must not
// override the new Figma order or push newly added works to the end.
function restore(id, originals, overrides) {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey(id)));
    const previous=saved || JSON.parse(localStorage.getItem('vanok.story.v2.'+id));
    const legacy=previous ? null : JSON.parse(localStorage.getItem('vanok.story.v1.'+id));
    if(!Array.isArray(previous || legacy))return originals.slice();
    const remaining=new Map(originals.map(t=>[t.id,t]));
    const ordered=[];
    for(const entry of (previous || legacy).flat()){
      const tile=remaining.get(entry?.id);
      if(!tile)continue;
      ordered.push(tile);
      remaining.delete(tile.id);
      if(!entry.custom || !Number.isInteger(entry.span) || entry.span<1)continue;
      if(legacy && entry.span===tile.span)continue;
      const span=legacy ? Math.max(1,Math.round(entry.span*columns/12)) : entry.span;
      if(span<=columns)overrides.set(tile.id,span);
    }
    return saved && !remaining.size ? ordered : originals.slice();
  } catch { return originals.slice(); }
}

export function mountGrid(root,id,blocks,open,local,settings){
  const scroller=root.closest('.story-scroll');
  const grid=document.createElement('div');
  grid.className='story-grid index-grid';
  grid.dataset.packed=grid.dataset.feed='';
  root.append(grid);
  const captions=new Map();
  blocks.forEach(({text,tiles},i)=>{
    if(text && tiles.length)captions.set(tiles[0].id,{text,i});
  });
  const originals=blocks.flatMap(block=>block.tiles);
  const overrides=new Map();
  const tiles=local ? restore(id,originals,overrides) : originals.slice();
  const buttons=new Map();
  let editing=false, drag, frame, lastWidth;
  const bar=document.createElement('div');
  bar.className='story-tools';
  bar.innerHTML='<button>Done (E)</button><button>Grid (M)</button><button>Reset</button><button>Export JSON</button><output></output>';
  const status=bar.querySelector('output');

  function spanFor(tile,i){
    return overrides.get(tile.id) ?? caseSpan(i+1,settings.layout);
  }
  function layout(){
    return [tiles.map((tile,i)=>({id:tile.id,span:spanFor(tile,i),custom:overrides.has(tile.id)}))];
  }
  function save(){
    try{localStorage.setItem(storageKey(id),JSON.stringify(layout()));status.value='Saved locally';}
    catch{status.value='Storage unavailable';}
  }
  function pack(){
    if(!grid.clientWidth)return;
    // Measuring captions temporarily shortens the grid. Keep the final screen
    // aligned if a late image or video size triggers another layout pass.
    const atEnd=scroller.scrollTop>0 && scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<=1;
    const tracks=compact.matches ? feedColumns(8,true) : columns;
    const {gap,flow}=settings.layout;
    grid.style.setProperty('--packed-gap',gap+'px');
    grid.style.gridAutoFlow=flow;
    tiles.forEach((tile,i)=>{
      const button=buttons.get(tile);
      const span=drag?.tile===tile && drag.edge ? drag.current : spanFor(tile,i);
      const size=Math.max(1,Math.round(span*tracks/columns));
      button.dataset.span=span;
      button.dataset.feedSpan=size;
      const media=button.querySelector('img,video');
      if(media.srcset)media.sizes='auto, '+Math.ceil(100*size/tracks)+'vw';
    });
    lastWidth=sizeFeedTiles(grid,tracks);
    // Captions travel with the first artwork of their group. Include wrapped
    // lines in the 1px row count without starting a new grid for each title.
    const measured=Array.from(grid.querySelectorAll('.story-caption'),caption=>{
      const button=caption.parentElement;
      return [button,button.offsetHeight+gap];
    });
    for(const [button,rows] of measured)button.style.gridRow='span '+rows;
    if(atEnd)scroller.scrollTop=scroller.scrollHeight;
  }
  function queuePack(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;pack();});
  }
  const observer=new ResizeObserver(entries=>{
    if(entries.some(({target})=>target!==grid || grid.clientWidth!==lastWidth))queuePack();
  });
  // A case can contain many films. Prime only the ones near the viewport.
  const playback=new IntersectionObserver(entries=>{
    for(const {target:video,isIntersecting} of entries){
      if(!isIntersecting || !grid.isConnected){
        video.pause();
        continue;
      }
      if(!video.hasAttribute('src')){
        if(video.dataset.poster)video.poster=video.dataset.poster;
        video.src=video.dataset.src;
      }
      video.play().catch(()=>{});
    }
  },{root:scroller,rootMargin:'320px 0px'});
  function makeTile(tile,i){
    const button=document.createElement('button');
    button.type='button';
    button.className='story-tile';
    button.setAttribute('aria-label',tile.label || id+' '+tile.id);
    button.style.setProperty('--media-ratio',ratioFor(tile));
    const video=tile.kind==='video';
    const media=document.createElement(video?'video':'img');
    media.dataset.pin='tile-'+tile.id;
    if(tile.darkPanel)media.dataset.darkPanel='';
    let source=video ? (tile.webSrc || tile.src) : tile.src;
    const fraction=spanFor(tile,i)/columns;
    if(video){
      media.muted=true;
      media.loop=media.playsInline=true;
      media.preload='none';
      const poster=gridAssets[tile.preview];
      if(tile.preview)media.dataset.poster=poster
        ? new URL('./grid/'+poster+'-480.webp',import.meta.url).href
        : tile.preview;
      const hash=gridAssets[source];
      const clip=tile.clip || (hash && new URL('./grid/'+hash+'.mp4',import.meta.url).href);
      // Full-length grid encodes of the ProRes films work at every span.
      const fullGridFilm=tile.webSrc && hash && !tile.clip;
      if(clip && (fullGridFilm || innerWidth*devicePixelRatio*fraction<=480))source=clip;
    }else{
      media.loading='lazy';
      media.decoding='async';
      media.alt=tile.label || '';
      const candidates=tileSources(tile,media);
      if(candidates){
        media.sizes='auto, '+Math.ceil(100*fraction)+'vw';
        media.srcset=candidates;
      }
    }
    if(!tile.ratio){
      media.addEventListener(video?'loadedmetadata':'load',()=>{
        const ratio=video ? media.videoWidth/media.videoHeight : media.naturalWidth/media.naturalHeight;
        if(!grid.isConnected || !ratio || Math.abs(ratio-ratioFor(tile))<.001)return;
        button.style.setProperty('--media-ratio',ratio);
        queuePack();
      },{once:true});
    }
    media.draggable=false;
    media.onerror=()=>{
      media.onerror=null;
      media.removeAttribute('srcset');
      media.src=video ? videoSource(tile) : tile.original || tile.src;
    };
    if(video){
      media.dataset.src=videoSource(tile,source);
      playback.observe(media);
    }else media.src=source;
    const label=captions.get(tile.id);
    if(label){
      const caption=document.createElement('span');
      caption.className='story-caption';
      caption.dataset.pin='paragraph-'+label.i;
      caption.textContent=label.text;
      button.append(caption);
      observer.observe(caption);
    }
    button.append(media);
    button.onclick=()=>{if(!editing)open(tile,media);};
    if(local)enableEditing(tile,button);
    buttons.set(tile,button);
    grid.append(button);
  }

  function enableEditing(tile,button){
    for(const edge of [-1,1]){
      const handle=document.createElement('i');
      handle.dataset.edge=edge;
      button.append(handle);
    }
    button.onpointerdown=e=>{
      if(!editing || e.button!==0 || drag)return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      const span=Number(button.dataset.span);
      drag={tile,button,x:e.clientX,y:e.clientY,edge:Number(e.target.dataset.edge),span,current:span};
      button.classList.add('picked');
    };
    button.onpointermove=e=>{
      if(drag?.button!==button)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(drag.edge){
        drag.current=Math.max(1,Math.min(columns,drag.span+Math.round(dx*drag.edge*columns/grid.clientWidth)));
        queuePack();
      }else{
        button.style.translate=dx+'px '+dy+'px';
        const hit=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n!==button && n.matches('.story-tile'));
        drag.target?.classList.remove('drop');
        drag.target=hit;
        hit?.classList.add('drop');
        if(e.clientY<65||e.clientY>innerHeight-65)root.parentNode.scrollBy(0,e.clientY<65?-30:30);
      }
    };
    button.onpointercancel=()=>finishDrag(false);
    button.onpointerup=()=>finishDrag(true);
  }
  function finishDrag(commit){
    if(!drag)return;
    const {tile,button,edge,current,span,target}=drag;
    drag=null;
    button.classList.remove('picked');
    button.style.translate='';
    target?.classList.remove('drop');
    if(commit && target){
      const dest=Array.from(grid.children).indexOf(target);
      tiles.splice(tiles.indexOf(tile),1);
      tiles.splice(dest,0,tile);
      grid.insertBefore(button,buttons.get(tiles[dest+1]) || null);
      save();
    }else if(commit && edge && current!==span){
      overrides.set(tile.id,current);
      save();
    }
    pack();
  }
  function toggle(){
    finishDrag(false);
    editing=!editing;
    root.classList.toggle('editing',editing);
    if(editing)root.closest('.story').append(bar);
    else bar.remove();
  }
  bar.children[0].onclick=toggle;
  bar.children[1].onclick=settings.toggle;
  bar.children[2].onclick=()=>{
    overrides.clear();
    tiles.splice(0,tiles.length,...originals);
    grid.replaceChildren(...tiles.map(tile=>buttons.get(tile)));
    pack();
    save();
  };
  bar.children[3].onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(layout(),null,2)],{type:'application/json'}));
    a.download=id+'-layout.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  tiles.forEach(makeTile);
  pack();
  observer.observe(grid);
  compact.addEventListener('change',queuePack);
  return {
    destroy(){
      if(editing)toggle();
      observer.disconnect();
      playback.disconnect();
      for(const video of grid.querySelectorAll('video'))video.pause();
      compact.removeEventListener('change',queuePack);
      cancelAnimationFrame(frame);
    },
    toggle,pack,get editing(){return editing;},tiles:()=>tiles,
  };
}
