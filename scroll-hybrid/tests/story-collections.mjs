// Run with node tests/story-collections.mjs. No network or local server required.
import assert from 'node:assert/strict';
import {accessSync} from 'node:fs';
import {projects,credits,coverSource,fromCatalog} from '../catalog/story-data.mjs';
import {gridAssets} from '../catalog/grid.mjs';
import {responsive} from '../catalog/responsive.mjs';

const root=new URL('../',import.meta.url);
const empty={cases:[],works:[]};
const check=path=>accessSync(new URL(path,root));
const tiles=(id,catalog=empty)=>fromCatalog(catalog,id).blocks.flatMap(block=>block.tiles);

assert.equal(projects.length,21);
assert.equal(new Set(projects.map(([id])=>id)).size,projects.length);
for(const [id,title,bg,ink] of projects){
  for(const color of [bg,ink])assert.match(color,/^#[a-f0-9]{6}$/i);
  assert.ok(credits[id]?.length,title);
  check(id==='kaik'?'design/case-covers/current/kaik/freestyle.mp4':coverSource(id));
  assert.ok(fromCatalog(empty,id).lead.length>title.length,title);
  const media=tiles(id);
  assert.ok(media.length,title);
  assert.equal(new Set(media.map(item=>item.id)).size,media.length,title);
  for(const tile of media){
    check(tile.src);
    const hash=gridAssets[tile.src];
    if(!hash)continue;
    const [width,height,...sizes]=responsive[hash];
    assert.ok(width>0 && height>0,tile.src);
    for(const suffix of ['192','480',...sizes.map(size=>'r1-'+size)]){
      check('catalog/grid/'+hash+'-'+suffix+'.webp');
    }
  }
}

// An explicit film link may point to a published work with no case association.
// The still must remain in the same position if the work becomes unavailable.
const film={id:'local-9c551ae4aa758a87a18c',caseId:null,status:'published',
  media:[{kind:'video',src:'film.mp4'}]};
const id='dazed-stone-island';
const before=tiles(id);
const linked=tiles(id,{cases:[],works:[film]});
assert.deepEqual(linked.map(t=>t.id),before.map(t=>t.id));
assert.equal(linked[1].kind,'video');
assert.equal(linked[1].preview,before[1].src);
assert.deepEqual(tiles(id,{cases:[],works:[{...film,status:'draft'}]}),before);

// Different artwork heights in one Figma row must not reverse the reading order.
for(const [project,expected] of [
  ['0e5ae588-4faa-4c0e-affe-cc603722c0d9',[2999,3000,3001,3002,3003,3004,3005,3006]],
  ['kaik',[3137,3138,3139,3140,3141,3142,3143,3144,3145]],
  ['covers',[3457,3459,3469,3471,3479,3485,3483,3481]],
  ['posters',[4631,4633,4635,4637,4646,4648,4649,4651,4652,4654]],
]){
  assert.deepEqual(tiles(project).map(t=>Number(t.id)).filter(i=>expected.includes(i)),expected);
}
