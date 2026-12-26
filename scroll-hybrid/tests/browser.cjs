// Run from scroll-hybrid with playwright-core available. All requests stay local.
const {chromium,webkit} = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const data = JSON.parse(fs.readFileSync('catalog/published.json'));
const origin = 'https://vanokregular.com';
async function run(engine) {
  const browser = await engine.launch(engine===chromium ? {args:['--enable-unsafe-swiftshader']} : {});
  try {
    for(const width of [1440,390]) {
      const page = await browser.newPage({viewport:{width,height:850},deviceScaleFactor:2,isMobile:width<500,hasTouch:width<500});
      const errors=[];
      page.setDefaultTimeout(7500);
      page.on('pageerror',e=>errors.push(e.message));
      const applePosters = [];
      page.on('request', request => {
        if (/mobile-apple(?:-intro)?\.(webp|png)/.test(request.url())) applePosters.push(request.url());
      });
      let qualityTest=false, rejectFull=false;
      let delay=false, fail=false, railTest=false, attempts=0, offline=false, failures=0;
      const warmed=new Set();
      const testWork={id:'slow',status:'published',caseId:null,primary:'Covers',types:['Covers'],media:[{kind:'image',src:origin+'/slow.webp'}]};
      await page.route('**/*',async r=>{
        const url=new URL(r.request().url());
        if(url.protocol==='blob:') return r.continue();
        if(qualityTest && url.pathname==='/api/catalog'){
          const works=data.works.filter(w=>/\/(89c58.webp|vedma.mp4)$/.test(w.media[w.previewIndex||0]?.src));
          return r.fulfill({json:{...data,works},headers:{'Access-Control-Allow-Origin':'*'}});
        }
        if(url.pathname==='/api/catalog')return r.fulfill({json:{...data,works:[...data.works,testWork,{...testWork,id:'broken',caseId:null,media:[{kind:'image',src:origin+'/broken.webp'}]}]},headers:{'Access-Control-Allow-Origin':'*'}});
        if(url.origin!==origin)return r.abort();
        const route=url.pathname;
        if(rejectFull && /\/(89c58.webp|vedma.mp4)$/.test(route))return r.abort();
        if(qualityTest && route==='/index')return r.fulfill({
          contentType:'text/html',body:fs.readFileSync('index.html','utf8').replace('</head>','<style>.index-grid[data-feed] > a {width:var(--test-size,145px)!important;height:145px!important;grid-column:1/-1!important;grid-row:auto!important} .index-grid[data-feed]{grid-auto-rows:150px!important}</style></head>')
        });
        if(route==='/slow.webp'||route==='/broken.webp'){
          if(fail)return r.abort();
          await new Promise(resolve=>setTimeout(resolve,700));
          return r.fulfill({path:'design/case-covers/scroll/euphoria.1600.webp'});
        }
        let file=decodeURIComponent(route).replace(/^\/scroll-hybrid\//,'').replace(/^\/(main|index)$/,'index.html');
        if(route.startsWith('/work/'))file='../'+route.slice(1)+'/index.html';
        if(file.startsWith('/') || !fs.existsSync(file))return r.abort();
        if(railTest && file.includes('preview-assets/euphoria/')){
          warmed.add(file.split('/').pop());
          if(offline && file.endsWith('/a521a.webp')){
            failures++;
            return r.abort();
          }
          if(file.endsWith('/89c58.webp') && ++attempts===1)return r.abort();
          if(file.endsWith('/008da.webp'))await new Promise(resolve=>setTimeout(resolve,700));
        }
        if(delay && /preview-assets/.test(file))await new Promise(resolve=>setTimeout(resolve,550));
        return r.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
      });
      const open=route=>page.goto(origin+route,{waitUntil:'domcontentloaded'});
      const ready='.index-viewer-media .index-image[data-state="ready"]';
      await open('/work/euphoria');
      await page.waitForSelector(ready);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),origin+'/work/euphoria');
      delay=true;
      await page.locator('.index-related a[data-work-id="case-948-578"]').first().evaluate(a=>a.click());
      await page.waitForSelector('.index-viewer-media [data-preview] img.index-low-res');
      await page.waitForSelector(ready);
      await page.evaluate(()=>location.hash='/index/work/slow');
      await page.waitForSelector('.index-viewer-media [data-state=loading]');
      assert.match(await page.locator('.index-viewer-media .index-image').evaluate(n=>getComputedStyle(n).backgroundImage),/gradient/);
      await page.waitForSelector(ready);
      await page.evaluate(()=>location.hash='/index/work/case-948-576');
      await page.waitForSelector('.index-viewer-media img:not(.index-low-res)[src*="89c58"]',{state:'attached'});
      fail=true;
      await page.evaluate(()=>location.hash='/index/work/broken');
      await page.waitForSelector('.index-image-error:is(button)');
      fail=false;
      await page.locator('.index-image-error:is(button)').click();
      await page.waitForSelector(ready);
      delay=false;
      await open('/index');
      await page.waitForSelector('.index-grid .index-image[data-state=ready]');
      const count=()=>page.locator('.index-grid img,.index-grid video').count();
      assert.ok(await count()<150);
      for(const pos of [1,.5,0]){
        await page.locator('.index-content').evaluate((n,p)=>n.scrollTop=p*n.scrollHeight,pos);
        await page.waitForTimeout(300);
        assert.ok(await count()<180);
        assert.ok(await page.locator('.index-grid a').evaluateAll(nodes=>nodes.filter(n=>{
          const b=n.getBoundingClientRect();
          return b.top<innerHeight && b.bottom>0;
        }).every(n=>n.hasChildNodes())));
      }
      const tile=page.locator('.index-grid a:has(.index-image[data-state=ready])').first();
      await tile.evaluate(n=>n.click());
      await page.waitForSelector('.index-detail');
      await page.waitForTimeout(600);
      await page.evaluate(()=>location.hash='/index');
      await page.waitForSelector('.index-page:not([data-live-grid]) .index-grid');
      delay=false;
      railTest=width===390;
      await open('/main');
      await page.waitForSelector('#portfolio-loader',{state:'hidden'});
      await page.waitForSelector('.flat-cases .case');
      await page.locator('.flat-cases .case').first().evaluate(n=>n.scrollIntoView());
      await page.waitForTimeout(600);
      if(railTest){
        const rail=page.locator('.mobile-case[data-case="euphoria"] .flat-thumb-band').first();
        await rail.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        assert.ok(warmed.has('lettering-grid.webp') && warmed.has('772cc.webp'),[...warmed].join(','));
        const move=i=>rail.evaluate((n,i)=>{
          n.scrollLeft=n.querySelector('.flat-thumb-slot').getBoundingClientRect().width*i;
          n.dispatchEvent(new Event('scroll'));
        },i);
        const shown=name=>page.waitForSelector('.mobile-case[data-case="euphoria"] .mobile-preview-media img[src$="/'+name+'"]',{state:'attached'});
        await move(3);
        await shown('lettering-grid.webp');
        await page.waitForTimeout(180);
        assert.ok(warmed.has('dfbfb.webp'));
        await move(1);
        await page.waitForTimeout(100);
        await shown('lettering-grid.webp');
        await move(0);
        await shown('89c58.webp');
        assert.equal(attempts,2);
        await page.waitForTimeout(750);
        await shown('89c58.webp');
        offline=true;
        await move(7);
        await page.waitForSelector('.mobile-case[data-case="euphoria"] .case-hover-preview[hidden]',{state:'attached'});
        assert.equal(failures,3);
        offline=false;
        await page.evaluate(()=>window.dispatchEvent(new Event('online')));
        await shown('a521a.webp');
      }
      if (width===1440) {
        const sizes=await page.evaluate(async()=>{
          const {makePreviews}=await import('/scroll-hybrid/catalog/upload-preview.mjs');
          const source=await (await fetch('/scroll-hybrid/design/case-covers/scroll/euphoria.webp')).blob();
          const variants=await makePreviews(new File([source],'photo.webp',{type:'image/webp'}),'image');
          return [variants.width,variants.height,variants.small?.size,variants.preview?.size,variants.display?.size];
        });
        assert.deepEqual(sizes.slice(0,2),[2880,2160]);
        if (engine===chromium) assert.ok(sizes[2]>0 && sizes[3]>sizes[2]);
        console.log('admin image',sizes);
        if(engine===chromium) console.log('admin video',await page.evaluate(async()=>{
          const {makeGridClip}=await import('/scroll-hybrid/catalog/prepare-video.mjs');
          const src=await (await fetch('/scroll-hybrid/catalog/assets/local-117092f59e3dc549a7ad-1.mp4')).blob();
          const out=await makeGridClip(src);
          return [src.size,out?.size,Boolean(globalThis.VideoEncoder)];
        }));
      }
      qualityTest=true;
      await page.evaluate(()=>sessionStorage.clear());
      await open('/index');
      const check=async (photo,video)=>{
        await page.waitForFunction(([photo,video])=>{
          const img=document.querySelector('.index-grid img');
          const clip=document.querySelector('.index-grid video');
          return img?.naturalWidth && img.currentSrc.includes(photo) && clip?.readyState>=2 && clip.currentSrc.includes(video);
        },[photo,video]);
      };
      await check('-480.', 'grid/bb934f64d470b2c2.mp4');
      const resize=size=>page.evaluate(size=>document.documentElement.style.setProperty('--test-size',size+'px'),size);
      await resize(345);
      await check('-r1-960.', 'wild-east/vedma.mp4');
      await resize(750);
      await check('euphoria/89c58.webp','wild-east/vedma.mp4');
      rejectFull=true;
      await page.evaluate(()=>sessionStorage.clear());
      await open('/index');
      await check('-480.', 'grid/bb934f64d470b2c2.mp4');
      await resize(750);
      await page.waitForSelector('.index-grid video[data-full-failed]');
      await check('-480.', 'grid/bb934f64d470b2c2.mp4');
      assert.deepEqual(applePosters,[]);
      assert.deepEqual(errors,[]);
      console.log(engine.name(),width,'passed');
      await page.close();
    }
  } finally {await browser.close()}
}
run(process.argv[2]==='webkit'?webkit:chromium).catch(error=>{console.error(error);process.exitCode=1});
