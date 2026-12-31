import {videoSource} from './video-source.mjs';
import {gridAssets} from './grid.mjs?v=g8-cover';
import {responsive} from './responsive.mjs?v=20';
import { feedColumns, sizeFeedTiles } from './packed-grid.mjs';
import { layoutFor } from './feed-spans.mjs?v=gap8';

const compact = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait) and (pointer: coarse)');
const desktopColumns = feedColumns(15,false);
function pack(grid) {
  const columns = compact.matches ? feedColumns(8,true) : desktopColumns;
  for (const tile of grid.children) {
    const span=Math.min(desktopColumns, Number(tile.dataset.span));
    // Keep complementary spans (5+3, 7+1) paired on four mobile tracks.
    tile.dataset.feedSpan=compact.matches ? [0,1,1,2,2,2,3,3,4][span] : span;
  }
  sizeFeedTiles(grid,columns);
}

function tileSources(tile) {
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
    options.set(fullWidth,tile.src);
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

// Layout storage only contains tile identifiers and spans. Media stays in the catalog.
export function mountGrid(root,id,blocks,open,local){
  const key='vanok.story.v1.'+id;
  const originals=blocks.map(b=>b.tiles);
  const byId=new Map(originals.flat().map(tile=>[tile.id,tile]));
  let editing=false,drag;
  const bar=document.createElement('div');
  bar.className='story-tools';
  bar.innerHTML='<button>Done (E)</button><button>Reset</button><button>Export JSON</button><output></output>';
  const status=bar.querySelector('output');
  const observer=new ResizeObserver(entries=>{
    for(const entry of entries){
      const grid=entry.target;
      if(grid.clientWidth && grid.clientWidth!==Number(grid.dataset.measured)){
        grid.dataset.measured=grid.clientWidth;
        pack(grid);
      }
    }
  });
  const sections=blocks.map((block,index)=>{
    const section=document.createElement('section');
    if(block.space)section.style.marginTop=block.space;
    if(block.text){
      const p=document.createElement('p');
      p.dataset.pin='paragraph-'+index;
      p.textContent=block.text;
      section.append(p);
    }
    const grid=document.createElement('div');
    grid.className='story-grid';
    if(block.packed){
      const {dense}=layoutFor('All').options;
      grid.classList.add('index-grid');
      grid.setAttribute('data-packed','');
      grid.setAttribute('data-feed','');
      grid.style.gridAutoFlow=dense?'row dense':'row';
      observer.observe(grid);
    }
    section.append(grid);
    root.append(section);
    return grid;
  });
  let rows=originals.map(row=>row.slice());
  function layout(){
    return rows.map(row=>row.map(({id,span,style})=>({id,span,custom:!style})));
  }
  if(local)try{
    const saved=JSON.parse(localStorage.getItem(key));
    // Merge previously separate post-lettering sections into one feed.
    if(id==='euphoria' && saved?.length>rows.length){
      const old=saved.splice(3).flat();
      saved.push(old.map(entry=>({...entry,span:entry.custom?
        Math.max(1,Math.round(entry.span*desktopColumns/12)):byId.get(entry.id)?.span})));
    }
    if(saved?.length===rows.length){
      const seen=new Set();
      const restored=saved.map(row=>row.map(({id,span,custom})=>{
        if(!byId.has(id)||seen.has(id)||!Number.isInteger(span)||span<1||span>12)return null;
        seen.add(id);
        const tile=byId.get(id);
        return {...tile,span,style:custom?'':tile.style};
      }).filter(Boolean));
      originals.forEach((row,i)=>restored[i].push(...row.filter(t=>!seen.has(t.id))));
      rows=restored;
    }
  }catch{}
  function save(){
    try{localStorage.setItem(key,JSON.stringify(layout()));status.value='Saved locally';}
    catch{status.value='Storage unavailable';}
  }
  function draw(){
    sections.forEach((section,i)=>{
      section.replaceChildren();
      rows[i].forEach(tile=>{
        const button=document.createElement('button');
        button.type='button';
        button.className='story-tile';
        button.style.cssText=tile.style||'';
        button.style.setProperty('--span',tile.span);
        button.style.aspectRatio=tile.ratio||'auto';
        button.dataset.span=tile.span;
        button.setAttribute('aria-label',tile.label||id+' '+tile.id);
        if(blocks[i].packed){
          const [width,height=1]=String(tile.ratio).split('/').map(Number);
          button.style.setProperty('--media-ratio',width/height);
        }
        const video=tile.kind==='video';
        const media=document.createElement(video?'video':'img');
        media.dataset.pin='tile-'+tile.id;
        let source=tile.src;
        if(video){
          media.muted=true;
          media.autoplay=media.loop=media.playsInline=true;
          media.preload='metadata';
          if(tile.preview) media.poster=tile.preview;
          const hash=gridAssets[tile.src];
          const clip=tile.clip || (hash && new URL('./grid/'+hash+'.mp4',import.meta.url).href);
          if(clip && innerWidth*devicePixelRatio*tile.span/12<=480) source=clip;
        } else {
          media.loading='lazy';
          media.alt=tile.label||'';
          const candidates=tileSources(tile);
          if(candidates) {
            media.sizes='auto, '+Math.ceil(100*tile.span/12)+'vw';
            media.srcset=candidates;
          }
        }
        media.draggable=false;
        media.onerror=()=>{
          media.onerror=null;
          media.removeAttribute('srcset');
          media.src=video ? videoSource(tile) : tile.original || tile.src;
        };
        media.src=video ? videoSource(tile,source) : source;
        button.append(media);
        for(const edge of [-1,1]){
          const handle=document.createElement('i');
          handle.dataset.edge=edge;
          button.append(handle);
        }
        button.onclick=()=>{if(!editing)open(tile,media);};
        button.onpointerdown=e=>{
          if(!editing||e.button!==0)return;
          e.preventDefault();
          button.setPointerCapture(e.pointerId);
          drag={tile,button,i,x:e.clientX,y:e.clientY,edge:Number(e.target.dataset.edge),span:tile.span};
          button.classList.add('picked');
        };
        button.onpointermove=e=>{
          if(drag?.button!==button)return;
          const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
          if(drag.edge){
            const columns=blocks[i].packed?desktopColumns:12;
            const span=Math.max(1,Math.min(columns,drag.span+Math.round(dx*drag.edge*columns/section.clientWidth)));
            button.style.width='100%';
            button.style.gridColumn='span '+span;
            button.dataset.span=span;
            if(blocks[i].packed)pack(section);
          }else{
            button.style.translate=dx+'px '+dy+'px';
            const hit=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n!==button&&n.matches('.story-tile'));
            drag.target?.classList.remove('drop');
            drag.target=hit;
            hit?.classList.add('drop');
            if(e.clientY<65||e.clientY>innerHeight-65)root.parentNode.scrollBy(0,e.clientY<65?-30:30);
          }
        };
        button.onpointercancel=()=>{drag=null;draw();};
        button.onpointerup=()=>{
          if(drag?.button!==button)return;
          const {edge,target}=drag;
          drag=null;
          const dest=target?sections.indexOf(target.parentElement):i;
          const index=target?[...target.parentNode.children].indexOf(target):-1;
          if(target){
            rows[i].splice(rows[i].indexOf(tile),1);
            rows[dest].splice(index,0,tile);
          }
          if(target||edge){
            // Authored row positions would otherwise collide after a move.
            for(const r of new Set([dest,i]))rows[r]=rows[r].map(t=>({...t,style:'',span:t===tile?Number(button.dataset.span):t.span}));
            save();
          }
          draw();
        };
        section.append(button);
      });
      if(blocks[i].packed)pack(section);
    });
  }
  function toggle(){
    editing=!editing;
    root.classList.toggle('editing',editing);
    if(editing)root.closest('.story').append(bar);
    else bar.remove();
  }
  bar.children[0].onclick=toggle;
  bar.children[1].onclick=()=>{rows=originals.map(row=>row.slice());save();draw();};
  bar.children[2].onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(layout(),null,2)],{type:'application/json'}));
    a.download=id+'-layout.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  draw();
  return {destroy(){observer.disconnect();if(editing)toggle();},toggle,get editing(){return editing;},tiles:()=>rows.flat()};
}
