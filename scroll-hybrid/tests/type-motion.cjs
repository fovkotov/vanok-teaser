// Run with playwright-core available. Uses the real SVG artwork without a server.
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=file=>readFileSync(join(__dirname,'../catalog',file));
const art=JSON.parse(read('type-cards/names.json'));
for(const [id,item] of Object.entries(art)){
  if(item.axes || ['kalle','Born Slippy'].includes(item.word)){
    item.frames=JSON.parse(read('type-cards/'+id+'.json'));
  }
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    const page=await browser.newPage();
    await page.evaluate(async({art,source})=>{
      const {createScene,paintCard}=await import('data:text/javascript;base64,'+source);
      function scene(word){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 175 600 450');
        document.body.replaceChildren(svg);
        const {poses,axes,frames}=Object.values(art).find(item=>item.word===word);
        const card=createScene(svg,word,poses,axes);
        svg.pauseAnimations();
        if(frames)card.animate(frames);
        return card;
      }
      const matrix=p=>p.node.transform.baseVal.getItem(0).matrix;
      const check=(ok,message)=>{if(!ok)throw Error(message);};

      // Half-opacity ink becomes darker only where two different letters
      // actually intersect. This allows the sloping A and V bounds to overlap.
      const canvas=document.createElement('canvas');
      canvas.width=600; canvas.height=450;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.globalAlpha=.5;
      for(const [word,duration] of [['BAERTS',5.6],['AVAR',4.8],['KAUSS',2.7]]){
        const card=scene(word), parts=card.poses[0];
        const paths=parts.map(p=>new Path2D(p.node.firstElementChild.getAttribute('d')));
        for(let frame=0;frame<=duration*120;frame++){
          paintCard(card,(frame+.001)/120,true);
          ctx.resetTransform();
          ctx.clearRect(0,0,600,450);
          parts.forEach((p,i)=>{
            const m=matrix(p);
            if(word==='KAUSS' && p.i>=3){
              const center=new DOMPoint(-4.6,-42.4).matrixTransform(m);
              check(Math.hypot(center.x-p.x+4.6,center.y-p.y+42.4)<.001,'KAUSS pivot moved');
            }
            ctx.setTransform(m.a/10,m.b/10,m.c/10,m.d/10,m.e,m.f-175);
            ctx.fill(paths[i]);
          });
          const pixels=ctx.getImageData(0,0,600,450).data;
          for(let i=3;i<pixels.length;i+=4){
            if(pixels[i]>150)throw Error(word+' overlap at frame '+frame);
          }
          const box=card.svg.getBBox();
          check(box.x>=0 && box.y>=175 && box.x+box.width<=600 && box.y+box.height<=625,
            word+' outside the card at frame '+frame);
        }
      }

      const boat=scene('Boateng');
      for(let f=0;f<=282;f++){
        paintCard(boat,f/60,true);
        const b=boat.svg.getBBox();
        check(b.x>0 && b.x+b.width<600 && b.y>175 && b.y+b.height<625,'Boateng clipping');
      }
      paintCard(boat,2.6,true);
      const stretched=boat.sticks.filter(p=>p.node.getBBox().width>p.width*2);
      check(stretched.length===2,'Boateng horizontal strokes');
      const fernando=scene('Fernando');
      paintCard(fernando,1.9,true);
      for(const bar of fernando.bars){
        const b=bar.getBBox(),gap=467.02-b.x-b.width;
        check(Math.abs(gap-10.18)<.1,'Fernando gap');
      }
      const nino=scene('El Nino');
      paintCard(nino,1.8,true);
      check(nino.bubbles.some(b=>b.node.r.baseVal.value>0),'El Nino bubbles');
      paintCard(nino,1.8,false);
      check(nino.bubbles.every(b=>!b.node.r.baseVal.value),'El Nino reduced motion');

      const kalle=scene('kalle');
      for(const t of [.6,1.8,3,4.2]){
        kalle.svg.setCurrentTime(t);
        const m=kalle.spin.transform.animVal.getItem(0).matrix;
        check(Math.abs(m.b-Math.sin(t*Math.PI/1.2))<.001,'Kalle needs to spin without scroll');
      }
      const born=scene('Born Slippy');
      check(born.svg.querySelector('filter feGaussianBlur'),'Born Slippy ink trail');
      for(let i=0;i<96;i++){
        born.svg.setCurrentTime(i/60);
        const b=born.svg.getBBox();
        check(b.x>0 && b.x+b.width<600 && b.y>175 && b.y+b.height<625,'Born Slippy clipping');
      }
      for(const {word,axes} of Object.values(art)){
        if(!axes)continue;
        const {svg}=scene(word);
        const shape=svg.querySelector('path');
        const start=getComputedStyle(shape).d;
        svg.setCurrentTime(1.3);
        check(start!==getComputedStyle(shape).d,word+' axes');
      }
      const still=scene('Kera'),before=still.svg.innerHTML;
      check(paintCard(still,1.9,true)===false && before===still.svg.innerHTML,'Unexpected default animation');

      const balo=scene('BALO');
      paintCard(balo,2.3,true);
      const lifts=balo.poses[0].map(p=>p.y-matrix(p).f);
      check(lifts[2]===0 && lifts.filter(h=>h>0).length===3 && new Set(lifts).size===4,'BALO lifts');
      const berlin=scene('Berlin');
      const facade=berlin.poses[0][0].node.firstElementChild;
      const flat=facade.getAttribute('d');
      paintCard(berlin,3,true);
      check(facade.getAttribute('d')!==flat && facade.getBBox().height>2000,'Berlin perspective');
      paintCard(berlin,3,false);
      check(facade.getAttribute('d')===flat,'Berlin reduced motion');

      const academy=scene('Academie');
      for(const layer of academy.poses){
        const {strokes,distance}=layer.writing;
        const offset=layer===academy.poses[0]?0:10;
        for(const stroke of strokes){
          const progress=(stroke.offset+stroke.length/2)/distance;
          for(const [time,tip] of [[offset+4.6-3.1*progress,(layer[6].width-layer[6].height)/2],
                                   [10-offset+5.2+3.4*progress,layer[6].height/2]]){
            paintCard(academy,time,true);
            const point=stroke.point(stroke.length/2), m=matrix(layer[6]);
            check(layer.visible && Math.hypot(m.e+m.c*tip-point.x,m.f+m.d*tip-point.y)<.01,
              'Academie pen detached at '+time);
          }
        }
      }
    },{art,source:read('letter-motion.mjs').toString('base64')});
  }finally{await browser.close();}
})();
