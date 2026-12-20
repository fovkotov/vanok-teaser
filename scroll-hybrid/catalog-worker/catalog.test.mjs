import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {publishedCatalog} from './catalog-cache.mjs';
import {discover,renderPage} from '../catalog/discovery.mjs';

test('publication, edits, variants and removal invalidate cached responses',async () => {
  const db = new DatabaseSync(':memory:');
  const schema = readFileSync(new URL('./schema.sql',import.meta.url),'utf8');
  db.exec(schema);
  db.exec(schema);
  const env = {DB:{prepare:q=>({first:()=>db.prepare(q).get()})}};
  const cache = new Map();
  const prior = globalThis.caches;
  globalThis.caches = {default:{match:async key=>cache.get(key)?.clone(),put:async(k,v)=>cache.set(k,v)}};
  let builds=0;
  const get = tag=>publishedCatalog(new Request('https://example.test/api/catalog',
    {headers:tag?{'If-None-Match':tag}:{}}),env,async()=>{
      builds++;
      return db.prepare("SELECT id FROM works WHERE status='published'").all();
    },{waitUntil:()=>{}});
  try {
    db.exec("INSERT INTO works VALUES('w',NULL,'published','{}')");
    const response=await get();
    assert.equal((await response.json()).length,1);
    let tag=response.headers.get('etag');
    assert.equal((await get(tag)).status,304);
    assert.equal((await (await get()).json()).length,1);
    assert.equal(builds,1);
    for(const sql of [
      "INSERT INTO settings VALUES(1,'{}')","INSERT INTO cases VALUES('case','{}')",
      "INSERT INTO media VALUES('w',0,'src',NULL,'{}')",
      "INSERT INTO media_web_variants VALUES('src','sm','lg')",
      "DELETE FROM media_web_variants","DELETE FROM media",
      "UPDATE works SET status='draft'"]) {
      db.exec(sql);
      const next=await get(tag);
      assert.equal(next.status,200);
      assert.notEqual(next.headers.get('etag'),tag);
      tag=next.headers.get('etag');
    }
    assert.deepEqual(await (await get()).json(),[]);
  } finally {globalThis.caches=prior;db.close()}
});

test('project pages contain public work only, encode text and keep unique canonical URLs',()=>{
  const data=JSON.parse(readFileSync(new URL('../catalog/published.json',import.meta.url)));
  const template=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  data.cases[0].title='</script><img src=x>';
  const result=discover(data);
  assert.ok(result.projects.length);
  for(const item of result.projects) {
    const html=renderPage(template,result,item);
    assert.equal(html.match(/rel="canonical"/g)?.length,1);
    assert.ok(html.includes('href="'+item.schema.url+'"'));
    assert.ok(result.sitemap.includes(item.schema.url));
    assert.ok(!html.includes('</script><img src=x>'));
    const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.url,item.schema.url);
  }
  for(const w of data.works) w.status='draft';
  assert.equal(discover(data).projects.length,0);
});
