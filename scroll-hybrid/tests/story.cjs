// Run with serve-index.py running and playwright-core available.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:800}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    page.setDefaultTimeout(9000);
    const first=selector=>page.locator(selector).first();
    const visible=selector=>first(selector).waitFor({state:'visible'});
    await page.goto('http://127.0.0.1:8795/#/board',{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(1200);
    await first('.flat-cases [data-case="euphoria"] .case-cover').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForTimeout(250);
    await page.evaluate(()=>window.scrollBy(0,-32));
    await page.waitForFunction(()=>!document.body.hasAttribute('data-nav-hidden')&&document.querySelector('.hybrid-header .intro-name').getBoundingClientRect().top>=0);
    await first('.hybrid-header').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    await page.evaluate(()=>{
      const labels=[...document.querySelectorAll('.hybrid-header :is(.intro-name,.bio,.index-link,.soon,.ig-link)')];
      const rects=()=>JSON.stringify(labels.map(el=>el.getBoundingClientRect()));
      let before;
      document.addEventListener('click',()=>{before=rects();},{once:true,capture:true});
      window.headerStable=()=>labels.every(el=>el.isConnected)&&rects()===before;
      window.entryTiming={};
      window.addEventListener('hashchange',()=>{
        const timing=selector=>document.querySelector(selector)?.getAnimations()[0]?.effect.getComputedTiming();
        window.entryTiming={
          stable:window.headerStable(),
          headerOpacity:getComputedStyle(document.querySelector('.hybrid-header')).opacity,
          zoomEnd:timing('.story-cover')?.endTime,
          title:timing('.story h1')?.delay,
          menu:timing('.story aside')?.delay,
        };
      },{once:true});
    });
    await first('.flat-cases [data-case="euphoria"] .case-cover').click({position:{x:115,y:300}});
    await visible('.story-cover');
    await page.waitForFunction(()=>window.entryTiming.headerOpacity!==undefined);
    const entry=await page.evaluate(()=>window.entryTiming);
    assert.ok(entry.stable);
    assert.equal(entry.headerOpacity,'1');
    assert.ok(entry.zoomEnd>0 && entry.title===entry.zoomEnd && entry.menu===entry.zoomEnd);
    await first('.story-cover').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    assert.equal((await first('.story-cover').boundingBox()).width,345);
    assert.ok(await page.evaluate(()=>window.headerStable()));
    async function checkBlink(selector, action=''){
      const target=first(selector);
      await target.hover();
      const samples=await (action?target.locator(action):target).evaluate(el=>{
        const blink=el.getAnimations().find(a=>a.animationName==='intro-link-blink');
        if(!blink)return [];
        blink.pause();
        const values=[50,490,510,990,1010].map(t=>{
          blink.currentTime=t;
          return getComputedStyle(el).opacity;
        });
        blink.play();
        return values;
      });
      assert.deepEqual(samples,['0','0','1','1','0'],selector);
    }
    await checkBlink('.hybrid-header .intro-name');
    await checkBlink('.hybrid-header .index-link');
    await checkBlink('.hybrid-header .soon');
    await checkBlink('.hybrid-header .email-copy','.email-copy-action');
    const secondRow=await first('.story aside a:nth-child(2)').boundingBox();
    await page.mouse.move(1435,secondRow.y+secondRow.height/2);
    await visible('.story .index-category-preview img');
    assert.ok(await first('.story aside a:nth-child(2)').evaluate(el=>el.matches(':hover')));
    await checkBlink('.story aside a:nth-child(2)');
    assert.equal(await first('.story aside a:nth-child(2)').evaluate(el=>getComputedStyle(el).animationName),'intro-link-blink');
    assert.ok(page.url().endsWith('#/case/euphoria'),page.url());
    await first('.story aside a:nth-child(2)').click();
    await page.waitForURL('**/#/case/wild-east');
    const launcher=first('.story .index-dart-launch');
    assert.equal(await launcher.locator('svg').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a),-1);
    assert.equal(Math.round((await launcher.boundingBox()).x),1192);
    await page.mouse.move(1210,200);
    await page.mouse.down();
    await page.mouse.move(1206,162,{steps:5});
    await page.mouse.up();
    await page.waitForURL('**/#/case/euphoria');
    await visible('.story .index-dart-pin');
    await page.waitForTimeout(380);
    await page.mouse.move(1210,200);
    await page.mouse.down();
    await page.mouse.move(1250,162,{steps:5});
    await page.mouse.up();
    const pin=first('.story .index-dart-pin:nth-last-child(1)');
    await page.waitForFunction(()=>document.querySelectorAll('.story .index-dart-pin').length===2);
    const impact=await pin.boundingBox();
    await page.mouse.move(1240,450);
    await visible('.story-scroll.lenis');
    await page.mouse.wheel(0,100);
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===100);
    await page.waitForFunction(y=>Math.abs(document.querySelector('.story .index-dart-pin:last-child').getBoundingClientRect().y-y+100)<1,impact.y);
    assert.equal(await first('.story aside nav').evaluate(el=>el.scrollTop),0);
    await page.mouse.move(400,350);
    await page.mouse.wheel(0,-100);
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===0);
    await visible('.story:not(.compact)');
    await first('.story aside nav').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    await page.evaluate(()=>{
      window.pinFades=[];
      const observer=new MutationObserver(records=>{
        for(const record of records)for(const el of record.addedNodes){
          if(!el.matches?.('body > .index-dart-flight, .story .index-dart-pin'))continue;
          for(const animation of el.getAnimations()){
            window.pinFades.push(animation.effect.getKeyframes().map(f=>f.opacity).join(','));
          }
        }
        if(window.pinFades.length>=2)observer.disconnect();
      });
      observer.observe(document.body,{childList:true,subtree:true});
    });
    await first('.story aside a:nth-child(2)').click();
    assert.equal(await page.locator('.story .index-dart-pin').count(),1);
    await first('.story aside a').click();
    assert.deepEqual(await page.evaluate(()=>window.pinFades),['1,0','0,1']);
    await page.waitForTimeout(430);
    assert.deepEqual(await pin.boundingBox(),impact);
    const storyBody=first('.story-body');
    assert.equal(await storyBody.locator('.story-tile').count(),69);
    const spacing=await storyBody.evaluate(body=>{
      const grids=[...body.querySelectorAll('.story-grid')];
      const rect=(grid,i)=>grid.children[i].getBoundingClientRect();
      return [
        ...grids.flatMap(grid=>[grid.getBoundingClientRect().left,innerWidth-grid.getBoundingClientRect().right]),
        ...[...body.querySelectorAll('p')].map(p=>p.nextElementSibling.getBoundingClientRect().top-p.getBoundingClientRect().bottom),
        rect(grids[0],1).left-rect(grids[0],0).right,
        rect(grids[1],1).top-rect(grids[1],0).bottom
      ];
    });
    assert.ok(spacing.slice(0,-2).every(gap=>Math.abs(gap-12)<0.05),spacing.join(', '));
    assert.ok(spacing.slice(-2).every(gap=>Math.abs(gap-8)<0.05),spacing.join(', '));
    await page.mouse.move(350,350);
    await page.mouse.wheel(0,1000);
    await visible('.story.compact .story-dot');
    await page.waitForFunction(()=>Math.abs(innerWidth-document.querySelector(".story .index-filter-dot").getBoundingClientRect().right-12)<.05);
    await launcher.waitFor({state:'hidden'});
    await page.mouse.move(1410,408);
    await visible('.story.shift');
    await launcher.waitFor({state:'visible'});
    await page.mouse.move(350,350);
    await visible('.story.compact');
    const storyScroll=first('.story-scroll');
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===1000);
    await page.waitForFunction(()=>!document.querySelector('.story-scroll').classList.contains('lenis-scrolling'));
    await storyScroll.evaluate(el=>el.scrollTop=el.scrollHeight);
    await visible('.story.shift:not(.compact)');
    await launcher.waitFor({state:'visible'});
    await page.waitForFunction(()=>{
      const body=document.querySelector('.story-body');
      return Math.abs(body.getBoundingClientRect().left+document.querySelector('.story aside').offsetWidth)<.1;
    });
    await storyScroll.evaluate(el=>el.scrollTop=1000);
    await visible('.story.compact:not(.shift)');
    const clicked=first('.story-tile');
    await clicked.click();
    await visible('.story-zoom-art');
    await page.waitForFunction(()=>document.querySelector('.index-viewer-media')?.style.opacity==='0' &&
      getComputedStyle(document.querySelector('.index-detail-rail')).opacity==='0');
    await page.keyboard.press('Escape');
    await visible('.story.compact');
    await first('.story-zoom-art').waitFor({state:'detached'});
    assert.equal(await clicked.locator('img').evaluate(el=>getComputedStyle(el).opacity),'1');
    await clicked.click();
    await visible('.index-viewer-media img');
    await first('.story-zoom-art').waitFor({state:'detached'});
    const palette=()=>first('#index-page').evaluate(el=>{
      const css=getComputedStyle(el);
      return [css.backgroundColor,css.color];
    });
    const theme=['rgb(148, 53, 49)','rgb(100, 255, 242)'];
    assert.deepEqual(await palette(),theme);
    const cursor=await first('#index-page .index-content').evaluate(el=>decodeURIComponent(getComputedStyle(el).cursor));
    assert.ok(cursor.includes(theme[1]),cursor);
    await page.keyboard.press('ArrowRight');
    await page.waitForURL('**/#/index/work/story-euphoria-1970');
    assert.deepEqual(await palette(),theme);
    await page.keyboard.press('Escape');
    await visible('.story.compact');
    const returningArt=first('.story-zoom-art');
    await returningArt.waitFor({state:'visible'});
    assert.match(await returningArt.getAttribute('src'),/1970\.webp/);
    await returningArt.waitFor({state:'detached'});
    assert.equal(await page.locator('.story-zoom-backdrop').count(),0);
    await page.keyboard.press('e');
    await first('.story-tile i:last-child').dragTo(first('.story-tile:nth-child(2)'),{targetPosition:{x:200,y:90}});
    assert.equal(await first('.story-tile').getAttribute('data-span'),'8');
    await first('.story-tile').dragTo(first('.story-tile:nth-child(2)'));
    await page.reload({waitUntil:'domcontentloaded'});
    await visible('.story-tile');
    assert.equal(await first('.story-tile').locator('img').getAttribute('data-pin'),'tile-1970');
    const home=first('.hybrid-header .intro-name');
    const wild=first('.flat-cases [data-case="wild-east"] .case-cover');
    await first('.story aside a:nth-child(2)').click();
    await home.click();
    const opaque=await first('.story').evaluate(panel=>{
      const cover=panel.querySelector('.story-cover');
      return [panel,cover].every(node=>node.getAnimations().every(animation=>
        animation.effect.getKeyframes().every(frame=>
          frame.backgroundColor!=='transparent' && Number(frame.opacity??1)===1)));
    });
    assert.ok(opaque,'Do not crossfade the returning cover with the board');
    await page.waitForURL('**/#/board');
    const banner=await wild.boundingBox();
    assert.ok(Math.abs(banner.y+banner.height/2-400)<1);
    await wild.click({position:{x:120,y:300}});
    await visible('.story-cover');
    await first('.story-cover').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    await first('.story-scroll').evaluate(el=>el.scrollTop=1050);
    await visible('.story.compact');
    await page.waitForFunction(()=>document.querySelector('.hybrid-header .intro-name').getBoundingClientRect().bottom<=0);
    await first('.story-scroll').evaluate(el=>el.scrollTop=950);
    await page.waitForFunction(()=>document.querySelector('.hybrid-header .intro-name').getBoundingClientRect().top>=0);
    await home.click();
    await visible('.page-stripes');
    await page.waitForURL('**/#/board');
    await first('.page-stripes').waitFor({state:'detached'});
    assert.deepEqual(await wild.boundingBox(),banner);
    await wild.click({position:{x:120,y:300}});
    await first('.hybrid-header .index-link').click();
    await visible('.index-page .index-grid a');
    await checkBlink('.index-page .index-filters a');
    assert.notDeepEqual(await palette(),theme);
    assert.equal(await page.locator('.index-page .index-grid [data-work-id^="story-"]').count(),0);
    await first('.index-page .index-grid a').click();
    await visible('.index-detail');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})();
