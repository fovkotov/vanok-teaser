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
    await page.addInitScript(()=>{
      localStorage.setItem('vanok.cases.layout.v1',JSON.stringify({gap:2,dense:true}));
      localStorage.setItem('vanok.story.v2.euphoria',JSON.stringify([[{id:'1970'},{id:'1969'}]]));
    });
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
          menu:timing('.story-hero aside')?.delay,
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
    const heroCover=await first('.story-cover').boundingBox();
    assert.deepEqual(heroCover,{x:12,y:618.5,width:226,height:169.5});
    assert.equal(await page.locator('.story-hero aside nav a').count(),21);
    for(const selector of ['.story h1','.story-hero aside nav']){
      assert.equal(Math.round((await first(selector).boundingBox()).y),64);
    }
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
    const secondRow=await first('.story-hero aside a:nth-child(2)').boundingBox();
    await page.mouse.move(1435,secondRow.y+secondRow.height/2);
    await visible('.story .index-category-preview img');
    const preview=await first('.story .index-category-preview').boundingBox();
    assert.deepEqual([preview.x,Math.round(preview.y),preview.width],[964,64,226]);
    assert.ok(await first('.story-hero aside a:nth-child(2)').evaluate(el=>el.matches(':hover')));
    await checkBlink('.story-hero aside a:nth-child(2)');
    assert.equal(await first('.story-hero aside a:nth-child(2)').evaluate(el=>getComputedStyle(el).animationName),'intro-link-blink');
    assert.ok(page.url().endsWith('#/case/euphoria'),page.url());
    await first('.story-hero aside a:nth-child(2)').click();
    await page.waitForURL('**/#/case/wild-east');
    const trackList=first('.story-tile:has([data-pin="tile-3001"]) .story-caption');
    assert.equal(await trackList.textContent(),'Track list');
    assert.ok(await trackList.evaluate(caption=>{
      const media=caption.nextElementSibling;
      return media?.dataset.pin==='tile-3001' && caption.getBoundingClientRect().bottom<=media.getBoundingClientRect().top;
    }));
    const launcher=first('.story .index-dart-launch');
    const station=await launcher.boundingBox();
    const x=station.x+station.width/2,y=station.y+station.height/2;
    assert.deepEqual([x,y],[1202,600]);
    assert.equal(await launcher.locator('svg').evaluate(svg=>getComputedStyle(svg).opacity),'1');
    const dartPath=await launcher.locator('path').getAttribute('d');
    async function launch(dx,dy){
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:5});
      await page.mouse.up();
    }
    // Pull down and left to shoot up and right. Lower rows must not
    // intercept a deliberate hit on the third name.
    await launch(-2,67);
    await page.waitForURL('**/#/case/kaik');
    await visible('.story .index-dart-pin');
    await first('.story-hero aside a').click();
    await page.waitForURL('**/#/case/euphoria');
    await page.waitForTimeout(380);
    await launch(44,60);
    const pin=first('.story .index-dart-pin:nth-last-child(1)');
    await page.waitForFunction(()=>document.querySelectorAll('.story .index-dart-pin').length===2);
    const impact=await pin.boundingBox();
    await page.mouse.move(1240,450);
    await visible('.story-scroll.lenis');
    await page.mouse.wheel(0,100);
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===100);
    await page.waitForFunction(y=>Math.abs(document.querySelector('.story .index-dart-pin:last-child').getBoundingClientRect().y-y+100)<1,impact.y);
    assert.equal(await first('.story-hero aside nav').evaluate(el=>el.scrollTop),0);
    await page.mouse.move(400,350);
    await page.mouse.wheel(0,-100);
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===0);
    assert.equal(Math.round((await first('.story-hero nav').boundingBox()).y),64);
    await first('.story-hero aside nav').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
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
    await first('.story-hero aside a:nth-child(2)').click();
    assert.equal(await page.locator('.story .index-dart-pin').count(),1);
    await first('.story-hero aside a').click();
    assert.deepEqual(await page.evaluate(()=>window.pinFades),['1,0','0,1']);
    await page.waitForTimeout(430);
    assert.deepEqual(await pin.boundingBox(),impact);
    // An upward pull can now reach art below the launcher.
    await launch(94,-1);
    await page.waitForFunction(()=>document.querySelectorAll('.story .index-dart-pin').length===3);
    const tip=await pin.evaluate(node=>{
      const {e,f}=node.transform.baseVal.getItem(0).matrix;
      return {x:e,y:f};
    });
    assert.ok(Math.abs(tip.x-heroCover.x-heroCover.width/2)<heroCover.width/4 &&
      Math.abs(tip.y-heroCover.y-heroCover.height/2)<heroCover.height/4);
    const storyBody=first('.story-body');
    assert.equal(await storyBody.locator('.story-tile').count(),42);
    const feed=storyBody.locator('.story-grid.index-grid[data-packed]');
    assert.equal(await feed.count(),1);
    assert.equal(await feed.locator('.story-tile').first().locator('img').getAttribute('data-pin'),'tile-1969');
    const ordered=()=>feed.evaluate(grid=>{
      const rects=Array.from(grid.children,el=>el.getBoundingClientRect());
      return rects.every((r,i)=>i===0 || r.top>rects[i-1].top ||
        (r.top===rects[i-1].top && r.left>rects[i-1].left));
    });
    assert.ok(await ordered());
    const spans=()=>feed.evaluate(grid=>[...grid.children].slice(0,12).map(b=>+b.dataset.feedSpan));
    const defaults=[4,2,4,4,4,8,4,4,4,2,4,8];
    assert.deepEqual(await spans(),defaults);
    const spacing=await feed.evaluate(grid=>{
      const rect=grid.getBoundingClientRect();
      const [a,b,c]=Array.from(grid.children,t=>t.getBoundingClientRect());
      return [rect.left,innerWidth-rect.right,b.left-a.right,c.top-b.bottom];
    });
    assert.deepEqual(spacing.map(Math.round),[12,12,8,8]);
    await page.keyboard.press('m');
    const settings=page.locator('dialog.story-settings[open]');
    assert.equal(await page.locator('dialog[open]').count(),1);
    assert.equal(await settings.getByLabel('Gap, px').inputValue(),'8');
    await settings.getByLabel('Large every').fill('3');
    assert.equal((await spans())[2],8);
    assert.ok(await ordered());
    await settings.getByLabel('Small span').fill('1');
    assert.equal((await spans())[1],1);
    await settings.getByText('Reset defaults').click();
    assert.deepEqual(await spans(),defaults);
    assert.ok(await ordered());
    await page.keyboard.press('Escape');
    assert.equal(await settings.count(),0);
    assert.ok(page.url().endsWith('#/case/euphoria'));
    await page.mouse.move(350,350);
    await page.mouse.wheel(0,1000);
    const storyScroll=first('.story-scroll');
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===1000);
    await page.waitForFunction(()=>!document.querySelector('.story-scroll').classList.contains('lenis-scrolling'));
    const introMenu=first('.story-hero nav');
    const endMenu=first('.story-end nav');
    const noFloatingMenu=async()=>{
      assert.ok(await introMenu.evaluate(el=>el.getBoundingClientRect().bottom<0));
      assert.ok(await endMenu.evaluate(el=>el.getBoundingClientRect().top>innerHeight));
      await page.mouse.move(1210,20);
      assert.ok(await page.evaluate(()=>!document.elementFromPoint(1210,20).closest('.story aside')));
      await storyBody.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
      assert.ok(await storyBody.evaluate(el=>!el.inert && getComputedStyle(el).opacity==='1'));
    };
    await noFloatingMenu();
    await page.mouse.wheel(0,200);
    await page.waitForFunction(()=>document.querySelector('.story-scroll').scrollTop===1200);
    await page.waitForFunction(()=>!document.querySelector('.story-scroll').classList.contains('lenis-scrolling'));
    await page.mouse.move(350,350);
    await storyScroll.evaluate(el=>el.scrollTop=el.scrollHeight-el.clientHeight-240);
    const heroInset=await introMenu.evaluate(el=>el.offsetTop);
    assert.equal(Math.round((await endMenu.boundingBox()).y),240+heroInset);
    assert.equal(Math.round((await first('.story-credits').boundingBox()).y),240+heroInset);
    await page.waitForFunction(()=>document.querySelector('.hybrid-header .intro-name').getBoundingClientRect().bottom<=0);
    await storyScroll.evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.waitForFunction(()=>window.headerStable());
    assert.equal(await endMenu.locator('a').count(),21);
    assert.equal(Math.round((await endMenu.locator('[aria-current]').boundingBox()).y),heroInset);
    assert.deepEqual(await first('.story-end').boundingBox(),{x:12,y:0,width:1416,height:800});
    const table=first('.story-credits');
    const creditsBox=await table.boundingBox();
    assert.deepEqual([creditsBox.x,Math.round(creditsBox.y),creditsBox.width],[12,heroInset,226]);
    assert.deepEqual(await table.locator('dt').allTextContents(),['Client','Team','Services','Date']);
    await endMenu.locator('a:nth-child(2)').hover();
    await visible('.story-end .index-category-preview img');
    await page.mouse.move(350,350);
    await storyScroll.evaluate(el=>el.scrollTop=1000);
    await visible('.story');
    const clicked=first('.story-tile');
    await clicked.click();
    await visible('.story-zoom-art');
    await page.waitForFunction(()=>document.querySelector('.index-viewer-media')?.style.opacity==='0' &&
      getComputedStyle(document.querySelector('.index-detail-rail')).opacity==='0');
    await page.keyboard.press('Escape');
    await visible('.story');
    await first('.story-zoom-art').waitFor({state:'detached'});
    assert.equal(await clicked.locator('img').evaluate(el=>getComputedStyle(el).opacity),'1');
    await clicked.click();
    await visible('.index-viewer-media img');
    await first('.story-zoom-art').waitFor({state:'detached'});
    const palette=()=>first('#index-page').evaluate(el=>{
      const css=getComputedStyle(el);
      return [css.backgroundColor,css.color];
    });
    const theme=['rgb(90, 27, 29)','rgb(100, 255, 242)'];
    assert.deepEqual(await palette(),theme);
    const cursor=await first('#index-page .index-content').evaluate(el=>decodeURIComponent(getComputedStyle(el).cursor));
    assert.ok(cursor.includes(theme[1]),cursor);
    await page.keyboard.press('ArrowRight');
    await page.waitForURL('**/#/index/work/story-euphoria-1970');
    assert.deepEqual(await palette(),theme);
    await page.keyboard.press('Escape');
    await visible('.story');
    const returningArt=first('.story-zoom-art');
    await returningArt.waitFor({state:'visible'});
    const secondSource=await storyBody.locator('img[data-pin="tile-1970"]').evaluate(img=>img.currentSrc);
    assert.equal(await returningArt.getAttribute('src'),secondSource);
    await returningArt.waitFor({state:'detached'});
    assert.equal(await page.locator('.story-zoom-backdrop').count(),0);
    await page.keyboard.press('e');
    await first('.story-tile i:last-child').dragTo(first('.story-tile:nth-child(2)'),{targetPosition:{x:200,y:90}});
    assert.equal(await first('.story-tile').getAttribute('data-span'),'5');
    await first('.story-tile').dragTo(first('.story-tile:nth-child(2)'));
    await page.reload({waitUntil:'domcontentloaded'});
    await visible('.story-tile');
    assert.equal(await first('.story-tile').locator('img').getAttribute('data-pin'),'tile-1970');
    const home=first('.hybrid-header .intro-name');
    const wild=first('.flat-cases [data-case="wild-east"] .case-cover');
    await first('.story-hero aside a:nth-child(2)').click();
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
    await visible('.story');
    await page.waitForFunction(()=>document.querySelector('.hybrid-header .intro-name').getBoundingClientRect().bottom<=0);
    assert.equal(await introMenu.locator('[aria-current]').textContent(),'Wild East');
    await noFloatingMenu();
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
    assert.equal(await first('.index-page .index-dart-launch path').getAttribute('d'),dartPath);
    await checkBlink('.index-page .index-filters a');
    assert.notDeepEqual(await palette(),theme);
    assert.equal(await page.locator('.index-page .index-grid [data-work-id^="story-"]').count(),0);
    // The All feed drifts continuously. Click a visible artwork at its current
    // position rather than waiting for Playwright's stationary element check.
    const point=await first('.index-page .index-grid').evaluate(grid=>{
      for(const link of grid.querySelectorAll('a')){
        const {left,top,width,height}=link.getBoundingClientRect();
        const x=left+width/2,y=top+height/2;
        if(document.elementFromPoint(x,y)?.closest('a')===link)return {x,y,id:link.dataset.workId};
      }
    });
    assert.ok(point);
    await page.mouse.click(point.x,point.y);
    await visible('.index-detail');
    assert.ok(page.url().includes('/work/'+point.id));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})();
