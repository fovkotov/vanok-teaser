// The SVG viewBox is 0 175 600 450. Path coordinates are in tenths of a unit.
const NS = 'http://www.w3.org/2000/svg';
function add(parent, name, attrs = {}) {
  const node = document.createElementNS(NS,name);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  parent.append(node);
  return node;
}
function move(node, x, y, angle=0, sx=1, sy=sx, shear=0) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const transform = 'matrix('+[cos*sx,sin*sx,cos*shear-sin*sy,sin*shear+cos*sy,x,y].join(' ')+')';
  if (node.motionTransform !== transform) {
    node.setAttribute('transform',transform);
    node.motionTransform = transform;
  }
}
function stamp(card,p,x=p.x,y=p.y,angle=0,sx=1,sy=sx,shear=0) {
  move(p.node,x,y,angle,sx,sy,shear);
}
const pi = Math.PI, tau = pi*2;
const mix = (a,b,t) => a+(b-a)*t;
const clamp = t => Math.max(0, Math.min(1,t));
const ease = t => clamp(t)**2 * (3-2*clamp(t));
const ramp = (t,a,b) => ease((t-a)/(b-a));
const arch = t => 4*clamp(t)*(1-clamp(t));
const hold = (t,delay=0) => ramp(t-delay,.14,.4) * (1-ramp(t-delay,.58,.84));
const cycle = (t,d) => (t/d)%1;
const wave = t => .5 - .5*Math.cos(t*tau);
const rand = n => (Math.sin(n*187.31+23)*9874.18%1+1)%1;


const morphDurations = {'Born Slippy':1.6, Joon:3.4, kalle:4.8, Keerd:6.4};
const path = (parent,d) => add(parent,'path',{d,transform:'scale(.1)'});
let nextFilter = 0;
function liquidInk(svg,group,dur) {
  const defs = add(svg,'defs');
  const id = 'slippy-'+(++nextFilter);
  // The gradient's red channel encodes how much ink leaves the sharp outline.
  // Gradient coordinates live on the paths, before their 1:10 transform.
  const heat = add(defs,'linearGradient',{id:id+'-wave',gradientUnits:'userSpaceOnUse',
    x1:-1070,y1:-760,x2:1070,y2:760});
  for (const [offset,color] of [[0,'black'],[.32,'red'],[.68,'red'],[1,'black']]) {
    add(heat,'stop',{offset,'stop-color':color});
  }
  add(heat,'animateTransform',{attributeName:'gradientTransform',type:'translate',
    values:'-4900 0;-1400 0;0 0;1700 0;4900 0;1600 0;0 0;-1300 0;-4900 0',
    dur,repeatCount:'indefinite'});
  add(heat,'animateTransform',{attributeName:'gradientTransform',type:'rotate',additive:'sum',
    values:'0;10;24;19;0;-73;-96;-66;0',dur,repeatCount:'indefinite'});
  const filter = add(defs,'filter',{id,filterUnits:'userSpaceOnUse',
    x:-300,y:-225,width:600,height:450,'color-interpolation-filters':'sRGB'});
  add(filter,'feColorMatrix',{in:'SourceGraphic',values:'0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0',result:'hot'});
  add(filter,'feComposite',{in:'SourceAlpha',in2:'hot',operator:'out',result:'sharp'});
  add(filter,'feGaussianBlur',{in:'hot',stdDeviation:12});
  // Two dark bands around a light trough give the moving edge its liquid rim.
  const rim = add(filter,'feComponentTransfer');
  add(rim,'feFuncA',{type:'table',tableValues:'0 .13 .25 .41 .58 .78 .95 1 .99 .78 .35 .12 .67 1 .96 .75 .55 .55 .62 .73 .87'});
  add(filter,'feComposite',{in2:'sharp',operator:'arithmetic',k2:1,k3:1,result:'ink'});
  add(filter,'feFlood',{'flood-color':'currentColor'});
  add(filter,'feComposite',{in2:'ink',operator:'in'});
  group.setAttribute('fill','url(#'+id+'-wave)');
  group.setAttribute('filter','url(#'+id+')');
}
function animateAxes(card,frames) {
  const [row] = frames;
  const group = add(card.svg,'g',{transform:'translate(300 400)'});
  const line = path(group,row[0]);
  const values = row.concat(row.slice(0,-1).reverse());
  add(line,'animate',{attributeName:'d',values:values.join(';'),repeatCount:'indefinite',
    dur:Math.max(4,(values.length-1)*1.3)+'s',calcMode:'spline',
    keySplines:Array(values.length-1).fill('.42 0 .58 1').join(';')});
  card.poses[0].layer.remove();
}
function variable(card, poses) {
  const {word,svg} = card;
  const group = add(svg,'g',{transform:'translate(300 400)'});
  const tracks = [];
  if (word==='kalle') {
    tracks.push(path(group,poses[0]));
    const tail = add(group,'g',{transform:'translate('+poses[2]+')'});
    card.spin = add(tail,'g');
    tracks.push(path(card.spin,poses[1]),tail);
  } else if (word==='Joon') {
    const top = add(group,'g',{transform:'translate(0 -79)'});
    const line = path(top,poses[0]);
    line.id = 'type-bite';
    const bottom = add(group,'g',{transform:'translate(0 79) scale(1 -1)'});
    add(bottom,'use',{href:new URL('#type-bite',location.href).href});
    card.jaws = [top,bottom];
    tracks.push(line);
  } else {
    for (const pose of poses) tracks.push(path(group,pose));
  }
  card.animate = frames => {
    const dur = morphDurations[word]+'s';
    const liquid = word==='Born Slippy';
    if (liquid) liquidInk(svg,group,dur);
    if (card.spin) add(card.spin,'animateTransform',{attributeName:'transform',type:'rotate',
      from:0,to:720,dur,repeatCount:'indefinite'});
    tracks.forEach((node,i) => {
      const row = frames[i];
      const values = (liquid ? row : row.concat(row.slice(0,-1).reverse())).join(';');
      const transform = node.tagName==='g';
      add(node,transform?'animateTransform':'animate',{
        attributeName:transform?'transform':'d', ...(transform?{type:'translate'}:{}),
        values, dur,repeatCount:'indefinite'
      });
    });
  };
}

function ball(card) {
  const group = add(card.svg,'g');
  add(group,'circle',{r:22,fill:'white',stroke:'black','stroke-width':2});
  const ink = add(group,'g',{fill:'black',stroke:'black','stroke-width':1.6});
  add(ink,'path',{d:'M0 -8 7.6 -2.5 4.7 6.5 -4.7 6.5 -7.6 -2.5Z'});
  for (let i=0;i<5;i++) {
    add(ink,'path',{d:'M0 -7V-16 M0 -15L-6 -20Q0 -22 6 -20Z',transform:'rotate('+72*i+')'});
  }
  // This hit area travels with the ball without moving any layout boxes.
  card.ball = add(group,'circle',{r:43,fill:'transparent',role:'button',tabindex:0,
    'aria-label':'Kick the ball',class:'type-ball'});
  card.ballArt = group;
}

export function createScene(svg, word, poses, axes=false) {
  const card = {svg,word};
  if (morphDurations[word]) {
    variable(card,poses);
    return card;
  }
  card.poses = poses.map((pose,i) => {
    const layer = add(svg,'g',{opacity:i?0:1});
    const parts = pose.map(([i,x,y,width,height,d]) => {
      const node = add(layer,'g');
      path(node,d);
      move(node,x,y);
      return {i,x,y,width,height,node};
    });
    if (word==='Academie') prepareAcademie(svg,parts,i);
    if (word==='Berlin') parts.forEach(prepareBerlin);
    parts.layer = layer;
    return parts;
  });
  const parts = card.poses[0];
  if (axes) card.animate = frames => animateAxes(card,frames);
  switch(word) {
    case 'Balotelli': ball(card); break;
    case 'Boateng':
      card.spare = 600-36-(Math.max(...parts.map(p=>p.x+p.width/2))-Math.min(...parts.map(p=>p.x-p.width/2)));
      card.sticks = parts.filter(p => p.width<20 || p.height<15).sort((a,b)=>a.x-b.x);
      for (const p of card.sticks) p.original = p.node.firstElementChild.getAttribute('d');
      break;
    case 'Criscito':
      card.players = parts.filter(p => (p.i===2 || p.i===5) && p.height<p.width*1.2);
      card.pass = add(svg,'circle',{r:card.players[0].width*.49});
      break;
    case 'Danny':
      add(svg,'path',{d:'M0 483H600',stroke:'currentColor','stroke-width':4});
      card.rocks = [[100,11],[383,19],[684,10],[749,14]].map(([start,h]) => ({
        start,h,node:add(svg,'path',{d:'M-1 0L-.34 -1 .45 -.85 1 0Z'})
      }));
      card.wheels = [159,407].map(x => {
        const node = add(svg,'g');
        add(node,'circle',{r:24});
        add(node,'circle',{r:13,fill:'var(--board-bg)'});
        add(node,'circle',{cx:5,r:6});
        return {node,x};
      });
      break;
    case 'El Nino':
      parts.forEach(prepareBoil);
      card.bubbles = prepareBubbles(svg,parts);
      break;
    case 'Fernando': {
      // The upright of the d is 120 units wide on the 1400-unit cap height.
      const [f,,,,,n,d] = parts;
      const gap = d.x-d.width/2 - (n.x+n.width/2);
      card.reach = d.x+d.width/2 - f.height*120/1400 - gap - f.x;
      card.bars = [0,1].map((_,i)=>add(svg,'rect',{x:f.x,y:f.y+f.height*(i*288/1400-.5),height:f.height*116/1400}));
      break;
    }
    case 'Homecoming': setupPen(card,parts[0]); break;
  }
  return card;
}
function showPose(poses,n) {
  poses.forEach((p,i)=>{
    const opacity = +(n===i);
    if (p.visible===opacity) return;
    p.visible=opacity;
    p.layer.setAttribute('opacity',opacity);
    p.pen?.setAttribute('opacity',opacity);
  });
  return poses[n];
}
// Pen centrelines in the local coordinates of the two Academie cuts.
// Each stroke reveals the original SVG outline, including its counters.
function prepareAcademie(svg,parts,weight) {
  const defs=add(svg,'defs');
  const bowl=weight
    ? 'M24 -15 C6 -37 -24 -30 -24 0 C-24 30 6 37 24 15'
    : 'M26 -16 C7 -41 -26 -33 -26 0 C-26 33 7 41 26 16';
  const traces=[
    weight ? ['M-38 45 L-4 -42 L32 45','M-22 10 H14']
           : ['M-39 49 L-1 -46 L35 49','M-23 10 H17'],
    [weight ? 'M26 -17 C6 -38 -21 -28 -21 0 C-21 28 6 38 27 17'
            : 'M28 -19 C7 -43 -24 -31 -24 0 C-24 31 7 43 29 18'],
    [bowl,weight ? 'M24 -29 V29' : 'M26 -31 V31'],
    [bowl,weight ? 'M24 -65 V29' : 'M26 -71 V31'],
    [weight ? 'M-25 0 H25 C25 -37 -25 -37 -25 0 C-25 29 7 37 26 14'
            : 'M-28 0 H28 C28 -41 -28 -41 -28 0 C-28 33 7 42 26 17'],
    ['M-39 -30 V32','M-39 -18 C-19 -43 0 -29 0 -3 V32','M0 -18 C20 -43 39 -29 39 -3 V32'],
  ];
  const strokes=[];
  let distance=0;
  let previous;
  for (const p of parts) {
    if (p.i===6) continue;
    const id='academie-'+weight+'-'+p.i;
    const mask=add(defs,'mask',{id,maskUnits:'userSpaceOnUse',x:-60,y:-65,width:120,height:130});
    p.node.setAttribute('mask','url(#'+id+')');
    // The d shares the a's bowl, with its ascender above the x-height.
    const dy=p.i===3 ? parts[2].y-p.y : 0;
    for (const d of traces[p.i===7 ? 4 : p.i]) {
      const line=add(mask,'path',{d,fill:'none',stroke:'white','stroke-width':weight?22:15,
        'stroke-linecap':'round','stroke-linejoin':'round',transform:'translate(0 '+dy+')'});
      const length=line.getTotalLength();
      const point=at=>{
        const pt=line.getPointAtLength(at);
        return {x:p.x+pt.x,y:p.y+dy+pt.y};
      };
      const start=point(0), end=point(length);
      const gap=previous ? Math.hypot(start.x-previous.x,start.y-previous.y) : 0;
      const travel=gap ? Math.max(18,.7*gap) : 0;
      distance+=travel;
      strokes.push({line,point,start,end,travel,offset:distance,length,amount:length});
      distance+=length;
      previous=end;
    }
  }
  parts.writing={strokes,distance};
  parts.pen=add(svg,'g',{opacity:weight?0:1});
  parts.pen.append(parts[6].node);
}

function traceAcademie(parts,progress) {
  const {strokes,distance}=parts.writing;
  const at=progress*distance;
  let tip, last;
  for (const s of strokes) {
    const amount=Math.max(0,Math.min(s.length,at-s.offset));
    if (amount!==s.amount) {
      s.amount=amount;
      s.line.setAttribute('visibility',amount?'visible':'hidden');
      s.line.setAttribute('stroke-dasharray',amount+' 1000');
    }
    if (!tip && at<s.offset) {
      // Lift the i across blank paper instead of drawing a connecting line.
      const k=1-(s.offset-at)/s.travel;
      const height=Math.min(14,s.travel*.22);
      tip={x:mix(last.end.x,s.start.x,k),y:mix(last.end.y,s.start.y,k)-height*arch(k)};
    }
    if (!tip && amount<s.length) tip=s.point(amount);
    last=s;
  }
  return tip || last.end;
}

function academie(card,seconds,poses) {
  const period=10, t=cycle(seconds,period), turn=Math.floor(seconds/period)%2;
  const erasing=t<.49;
  const parts=showPose(poses,erasing?turn:1-turn);
  const pen=parts[6];
  const progress=erasing ? 1-clamp((t-.15)/.31) : clamp((t-.52)/.34);
  const point=traceAcademie(parts,progress);
  // Use the dot as the eraser, then flip and write with the foot of the stem.
  const tilt=.32, flip=1-ramp(t,.46,.52);
  const eraser=poses[turn][6];
  const reach=mix(poses[1-turn][6].height/2,(eraser.height-eraser.width)/2,flip);
  const lift=ramp(t,.08,.15)*(1-ramp(t,.86,.93));
  const x=point.x+Math.sin(tilt)*reach;
  const y=point.y-Math.cos(tilt)*reach;
  stamp(card,pen,mix(pen.x,x,lift),mix(pen.y,y,lift)-58*arch(lift)-40*arch(flip),
    lift*(tilt+pi*flip));
}

function aksel(card, seconds, parts) {
  for (const p of parts) {
    const clock = seconds-.17*p.i-.24;
    const jump = cycle(Math.max(0,clock),2.35)*2.35;
    const height = 35+rand(Math.floor(clock/2.35)*5+p.i)*70;
    const flight = arch((jump-.12)/.81);
    const press = arch(jump/.12)+arch((jump-.93)/.16);
    const sy = 1-.2*press+.04*flight;
    stamp(card,p,p.x,p.y-height*flight+p.height*(1-sy)/2,0,1+.065*press,sy);
  }
}

function avar(card,t,parts) {
  const k=clamp(Math.min((t-.13)/.32,(.93-t)/.32));
  const lift=ramp(k,0,.44), close=ramp(k,.04,.58), center=ramp(k,.45,1);
  // Tuck the two sloping A strokes against the V. Only cross the row
  // once the R has cleared the tips of both letters.
  const v=parts[1], r=parts[3];
  for (let i=0;i<3;i++) {
    const p=parts[i];
    const x=mix(p.x,v.x+(i-1)*74,close)+(300-v.x)*center;
    stamp(card,p,x,p.y+64*lift);
  }
  stamp(card,r,mix(r.x,300,ramp(k,.34,.96)),r.y-72*lift);
}

// BAERTS folds into two upright pairs separated by horizontal courses.
const baertsStack = [
  [222,188,150,214,0], [378,188,150,214,0], [300,352,102,306,1],
  [222,516,150,214,0], [378,516,150,214,0], [300,677,96,306,-1],
];

// Test the two local axes of both rotating blocks. Resolve along the
// shallowest contact normal, sharing the displacement between the letters.
function separate(a,b) {
  const dx=b.x-a.x, dy=b.y-a.y;
  let depth=Infinity, nx, ny;
  for (const axis of [a,b]) {
    const other=axis===a ? b : a;
    const c=Math.abs(axis.cos*other.cos+axis.sin*other.sin);
    const s=Math.abs(axis.cos*other.sin-axis.sin*other.cos);
    const u=dx*axis.cos+dy*axis.sin;
    const v=dy*axis.cos-dx*axis.sin;
    const x=axis.hw+c*other.hw+s*other.hh-Math.abs(u);
    const y=axis.hh+s*other.hw+c*other.hh-Math.abs(v);
    if (x<=0 || y<=0) return 0;
    if (x<depth) {
      depth=x;
      const sign=u<0 ? -1 : 1;
      nx=axis.cos*sign; ny=axis.sin*sign;
    }
    if (y<depth) {
      depth=y;
      const sign=v<0 ? -1 : 1;
      nx=-axis.sin*sign; ny=axis.cos*sign;
    }
  }
  a.x-=nx*depth/2; a.y-=ny*depth/2;
  b.x+=nx*depth/2; b.y+=ny*depth/2;
  return depth;
}

function stepBaerts(bodies,t) {
  // Open vertical space before sliding the pairs together. Reverse that
  // sequence on the way out so the two turning letters can clear the stack.
  const k=clamp(Math.min((t-.12)/.33,(.94-t)/.34));
  const lift=ramp(k,0,.60), slide=ramp(k,.21,1), turn=ramp(k,.12,.65), stretch=ramp(k,.56,1);
  for (const b of bodies) {
    const p=b.part;
    const [x,y,w,h,rotation]=baertsStack[p.i];
    const tx=mix(p.x,300+(x-300)*.61,slide);
    const ty=mix(p.y,400+(y-400)*.61,lift);
    // Damped Verlet integration. Contact corrections carry into the next step.
    const vx=(b.x-b.prevX)*.74+(tx-b.x)*.03;
    const vy=(b.y-b.prevY)*.74+(ty-b.y)*.03;
    b.prevX=b.x; b.prevY=b.y;
    b.x+=vx; b.y+=vy;
    b.angle=turn*rotation*pi/2;
    b.cos=Math.cos(b.angle); b.sin=Math.sin(b.angle);
    b.width=mix(p.width,.61*w,lift);
    b.height=mix(p.height,.61*h,stretch);
    // Include a little breathing room for the SVG edges at small card sizes.
    b.hw=b.width/2+1.25; b.hh=b.height/2+1.25;
    // Keep the rotated corners inside a 20-unit inset of the SVG viewBox.
    b.limitX=280-Math.abs(b.cos)*b.hw-Math.abs(b.sin)*b.hh;
    b.limitY=205-Math.abs(b.sin)*b.hw-Math.abs(b.cos)*b.hh;
  }
  for (let pass=0; pass<16; pass++) {
    let depth=0;
    for (let i=1;i<bodies.length;i++) {
      for (let j=0;j<i;j++) depth=Math.max(depth,separate(bodies[j],bodies[i]));
    }
    for (const b of bodies) {
      const x=Math.max(300-b.limitX,Math.min(300+b.limitX,b.x));
      const y=Math.max(400-b.limitY,Math.min(400+b.limitY,b.y));
      depth=Math.max(depth,Math.abs(x-b.x),Math.abs(y-b.y));
      b.x=x; b.y=y;
    }
    if (depth<.01) break;
  }
}

function baerts(card,seconds,parts) {
  // 120 Hz substeps keep fast rotations continuous even on a slow frame.
  const hz=120, frames=Math.round(5.6*hz);
  const frame=Math.floor(seconds*hz)%frames;
  if (!card.stack || frame<card.stack.frame) {
    card.stack={frame:0,bodies:parts.map(p=>({part:p,x:p.x,y:p.y,prevX:p.x,prevY:p.y,
      width:p.width,height:p.height,angle:0}))};
  }
  const state=card.stack;
  while (state.frame<frame) stepBaerts(state.bodies,++state.frame/frames);
  for (const b of state.bodies) {
    const p=b.part;
    stamp(card,p,b.x,b.y,b.angle,b.width/p.width,b.height/p.height);
  }
}

function balo(card,t,parts) {
  const heights=[58,132,0,94];
  const lift=hold(t);
  for (const p of parts) stamp(card,p,p.x,p.y-heights[p.i]*lift);
}

export function kickBall(card) {
  const f = card.flight;
  if (!f || card.time-card.lastKick < .16) return;
  card.lastKick = card.time;
  const steps = 2+Math.floor(Math.random()*4);
  const next = f.target+(f.x>300 ? -steps : steps);
  card.flight = {x:f.x,y:f.y,x0:f.x,y0:f.y,from:-1,target:Math.max(0,Math.min(8,next)),
    start:card.time,duration:.92,lift:Math.max(25,f.y-205)};
  card.bouncing = true;
}

function balotelli(card,parts,moving) {
  const now = card.time;
  const top = p => p.y-p.height/2-23;
  const f = card.flight ??= {from:0,target:1,x:parts[0].x,y:top(parts[0]),start:now,duration:.57,lift:81};
  const u = moving || card.bouncing ? clamp((now-f.start)/f.duration) : 0;
  const next = parts[f.target];
  const x = mix(f.x0 ?? parts[f.from].x,next.x,u);
  const y = Math.max(199,mix(f.y0 ?? top(parts[f.from]),top(next),u)-arch(u)*f.lift);
  f.x=x;
  f.y=y;
  for (const p of parts) {
    const bounce = moving && p.i === f.target ? arch((u-.71)/.29) : 0;
    const press = moving && p.i === f.from ? arch(u/.31) : 0;
    stamp(card,p,p.x,p.y-15*bounce+4*press,.08*bounce,1,1-.08*press);
  }
  move(card.ballArt,x,y,(x+y*.3)/31);
  if (u===1) {
    card.bouncing = false;
    if (f.target===8 || f.target===0) card.reverse = f.target===8;
    const target = f.target+(card.reverse ? -1 : 1);
    card.flight = {x,y,from:f.target,target,start:now,duration:.49+Math.random()*.18,lift:54+Math.random()*42};
  }
}
// Left and right edges of each facade along the two sides of the street.
const avenue=[[20,144],[152,197],[204,259],[341,387],[395,417],[425,580]];
function prepareBerlin(p) {
  const path=p.node.firstElementChild;
  const original=path.getAttribute('d');
  // Berlin uses absolute M, L and C commands. Preserve all the subpaths of
  // the TV tower, projecting their anchors and control points together.
  const commands=original.match(/[MLCZ]|-?\d+ -?\d+/g).map(token=>{
    if (token.length===1) return token;
    const [x,y]=token.split(' ').map(Number);
    return {u:.5+x/(10*p.width),v:y/10-p.height/2};
  });
  p.facade={path,original,commands};
}

function berlin(card,t,parts) {
  const k=hold(t);
  if (k===card.perspective) return;
  card.perspective=k;
  for (const p of parts) {
    const {path,original,commands}=p.facade;
    if (!k) { path.setAttribute('d',original); continue; }
    const [left,right]=avenue[p.i];
    const dl=Math.abs(left-300), dr=Math.abs(right-300);
    const sx=mix(1,dl/80,k), ex=mix(1,dr/80,k);
    const x0=mix(-p.width/2,left-p.x,k), x1=mix(p.width/2,right-p.x,k);
    const y0=mix(p.height/2,425+.53*dl-p.y,k), y1=mix(p.height/2,425+.53*dr-p.y,k);
    // Perspective divide. Both kerbs and the roofs converge on (300,425).
    let d='';
    for (const pt of commands) {
      if (typeof pt==='string') { d+=pt; continue; }
      const u=pt.u*sx/mix(ex,sx,pt.u);
      const x=mix(x0,x1,u);
      const y=mix(y0,y1,u)+pt.v*mix(sx,ex,u);
      d+=Math.round(10*x)+' '+Math.round(10*y)+' ';
    }
    path.setAttribute('d',d);
  }
}

function boateng(card,t,parts) {
  const sticks = card.sticks;
  // Share the spare width between three stems and the two halves of the t.
  let total = 0;
  sticks.forEach((p,i)=>{
    const horizontal = p.width>p.height;
    const k = hold(t,.036*i);
    p.space = card.spare * (horizontal ? .29 : .14)*k;
    total += p.space;
    if (p.stretch===k) return;
    p.stretch = k;
    // Move the two caps apart without stretching their rounded ends.
    const half = Math.round(5*(horizontal ? p.space : p.height*2.7*k));
    let coord = 0;
    p.node.firstElementChild.setAttribute('d',p.original.replace(/-?\d+/g, v =>
      coord++%2===(horizontal ? 0 : 1) ? +v+Math.sign(v)*half : v));
  });
  for (const p of parts) {
    let x = p.x-total/2;
    for (const bar of sticks) x += bar.space*(bar===p ? .5 : bar.x<p.x ? 1 : 0);
    stamp(card,p,x,p.y,0,p.height>p.width && p.stretch ? 1+.32*p.stretch : 1,1);
  }
}
function criscito(card,t) {
  const [a,b] = card.players;
  const u = (2*t)%1;
  const x = mix(a.x,b.x,t<.5 ? u : 1-u);
  for (const p of card.players) {
    stamp(card,p,p.x,p.y-17*Math.max(0,1-Math.abs(x-p.x)/36));
  }
  move(card.pass,x,a.y-17-a.height-arch(u)*91);
}

function danny(card,t,parts) {
  const travel = 960*t, dx = Math.sin(t*tau)*39;
  for (const rock of card.rocks) {
    rock.x = (rock.start+960-travel)%960-160;
    move(rock.node,rock.x,483,0,rock.h);
  }
  for (const wheel of card.wheels) {
    const x = wheel.x+dx;
    wheel.lift = card.rocks.reduce((v,r)=>v+r.h*arch((x-r.x+28)/77),0);
    move(wheel.node,x,459-wheel.lift,travel/24);
  }
  const [a,b] = card.wheels;
  const tilt = Math.atan2(a.lift-b.lift,248);
  parts.layer.setAttribute('transform','translate('+dx+' '+(-.5*(a.lift+b.lift))+') rotate('+(tilt*180/pi)+' 283 440)');
}

// Sample each closed contour once, keeping the dot and counters separate.
function prepareBoil(part) {
  const path = part.node.firstElementChild;
  part.original = path.getAttribute('d');
  const probe = document.createElementNS(NS,'path');
  part.contours = part.original.match(/M[^M]+/g).map(d => {
    probe.setAttribute('d',d);
    const length = probe.getTotalLength();
    const n = Math.ceil(length/32);
    return Array.from({length:n}, (_,i) => probe.getPointAtLength(i*length/n));
  });
}
function prepareBubbles(svg,parts) {
  // Emission points on the E crossbar, l, N stems, i dot and rounded n/o.
  const sources = [[-.37,.06,.33],[-.32],[-.43,.43],[0],[-.38,.05],[-.1,.19]];
  const bubbles = [];
  parts.forEach((part,i)=>sources[i].forEach((dx,j)=>{
    const x = part.x+dx*part.width, y = part.y-part.height/2;
    const n = bubbles.length;
    const node = add(svg,'circle',{r:0,stroke:'currentColor',fill:n%3 ? 'none' : 'currentColor'});
    bubbles.push({node,x,y,delay:.8+x*.00085+j*.16+rand(n)*.12,
      radius:4+rand(n+2)*7, rise:60+rand(n+5)*54, drift:rand(n+7)*34-17});
  }));
  return bubbles;
}
function boil(card,parts,s) {
  const t = s % 3.6;
  for (const b of card.bubbles) {
    const u = clamp((t-b.delay)/1.16);
    if (!u || u===1) {
      if (b.active) b.node.setAttribute('r',0);
      b.active = false;
      continue;
    }
    b.active = true;
    const pop = ramp(u,.83,1);
    const r = b.radius*ramp(u,0,.24);
    move(b.node,b.x+b.drift*u+4*Math.sin(u*tau),b.y-b.rise*u*(.65+.35*u));
    b.node.setAttribute('r',r*(1+.4*pop));
    b.node.setAttribute('stroke-width',r*.33*(1-pop));
    b.node.setAttribute('fill-opacity',1-pop);
  }
  for (const p of parts) {
    const u = (t - .65 - p.x*.00085) / .64;
    const path = p.node.firstElementChild;
    if (u <= 0 || u >= 1) {
      if (p.hot) path.setAttribute('d',p.original);
      p.hot = false;
      continue;
    }
    p.hot = true;
    const heat = Math.sin(pi*u)**2;
    const phase = tau*u*2.35;
    let d = '';
    for (const contour of p.contours) {
      d += 'M';
      for (const {x,y} of contour) {
        const dx = 31*Math.sin(y*.018 + phase) + 10*Math.sin(x*.022 - phase);
        const dy = 42*Math.sin(x*.016 - phase + y*.004) + 12*Math.sin(y*.021 + phase);
        d += Math.round(x + heat*dx)+' '+Math.round(y + heat*dy)+' ';
      }
      d += 'Z';
    }
    path.setAttribute('d',d);
  }
}

function fernando(card,t) {
  card.bars.forEach((bar,i) => bar.setAttribute('width',card.reach*hold(t,i*.065)));
}
// Pen centreline for the connected Homecoming signature. Reveal the actual
// lettering through the accumulated stroke, including the g's return loop.
const signature = [
  'M12 61 Q-8 9 110 4 L-2 245 M24 110 L160 110 M202 -4 Q105 123 126 222 Q158 258 241 132',
  'Q286 85 290 129 Q300 211 228 219 Q194 213 250 137 Q276 229 327 152',
  'L361 125 L302 232 Q438 45 403 146 L351 232 Q487 50 449 160 Q386 272 507 168',
  'Q606 121 526 122 Q467 125 481 212 Q512 242 602 143 Q666 82 622 159 Q561 213 603 215 Q637 222 725 129',
  'Q779 97 767 164 Q731 235 683 215 Q660 189 728 135 Q770 202 830 130',
  'L796 224 Q893 56 891 139 L842 224 Q999 25 941 166 Q863 288 1046 119 L981 218 Q1010 235 1139 122',
  'L1086 218 Q1252 43 1180 177 Q1122 268 1311 130 Q1364 108 1313 177 Q1218 261 1244 185 Q1283 114 1365 126',
  'Q1321 210 1190 330 Q1149 361 1180 270 Q1213 214 1425 164 M1050 64 l1 1'
];
function setupPen(card,p) {
  const mask = add(add(card.svg,'defs'),'mask',{id:'type-write',maskUnits:'userSpaceOnUse',x:0,y:175,width:600,height:450});
  card.stroke = add(mask,'path',{d:signature.join(' '),fill:'none',stroke:'white','stroke-width':78,
    'stroke-linecap':'round','stroke-linejoin':'round',transform:'translate(37 337) scale(.368)'});
  card.pen = add(card.svg,'path',{d:'M-5 -90H5V-17L0 0 -5 -17Z'});
  partsMask(card,true);
}
function partsMask(card,on) {
  card.poses[0].layer.setAttribute('mask',on?'url(#type-write)':'none');
}
function homecoming(card,t,parts) {
  const length = card.length ??= card.stroke.getTotalLength();
  const amount = length*ramp(t,0,.76);
  partsMask(card,t<.76);
  parts.layer.setAttribute('opacity',1-ramp(t,.89,1));
  card.stroke.setAttribute('stroke-dasharray',amount+' 20000');
  const point = card.stroke.getPointAtLength(amount);
  move(card.pen,37+point.x*.368,337+point.y*.368,.57,t<.76?1:0);
}
function hubocan(card,t,parts) {
  for (const p of parts) {
    const amount = hold(t,p.i*.014);
    const side = p.x-300;
    const half = Math.sign(p.y-400) || 1;
    const row = [0,-1,1,1,-1,0,-1,1,-1,0,1,0,1,0,-1][parts.indexOf(p)];
    stamp(card,p,p.x+amount*side*.17,p.y+amount*(row*136+half*27));
  }
}

function jalgpall(card,t,parts) {
  for (const p of parts) {
    const k = hold(t,p.i*.022);
    const angle = k*pi;
    const depth = Math.sin(angle);
    stamp(card,p,p.x,p.y-14*depth,0,1+depth*.06,Math.cos(angle));
  }
}

function karosta(card,t,parts) {
  for (const p of parts) {
    const k = hold(t,.014*p.i);
    const z = 1/(1+k*4.8);
    const x = mix(300,p.x,z);
    const y = mix(257,400,z);
    stamp(card,p,x,y,0,z,z*(1-.55*k),k*(300-p.x)*.002*z);
  }
}

function kauss(card,t,parts) {
  for (const p of parts.slice(3)) {
    // Swing further into the open space on the right, clear of the U.
    const sway = Math.sin(t*tau+(p.i-3)*.15);
    const angle = .235*sway-.105*sway*sway;
    // Centre of the upper bowl in the S outline (path coordinates / 10).
    const x = -4.6, y = -42.4;
    stamp(card,p,p.x+x-x*Math.cos(angle)+y*Math.sin(angle),p.y+y-x*Math.sin(angle)-y*Math.cos(angle),angle);
  }
}
export function paintCard(card,s,moving) {
  const {poses,word:name} = card;
  const parts = poses?.[0];
  switch (name) {
    case 'Academie': return academie(card,moving ? s : 0,poses);
    case 'Aksel': return aksel(card,s,parts);
    case 'AVAR': return avar(card,moving ? cycle(s,4.8) : 0,parts);
    case 'BAERTS': return baerts(card,moving ? s : 0,parts);
    case 'BALO': return balo(card,moving ? cycle(s,4.6) : 0,parts);
    case 'Balotelli': return balotelli(card,parts,moving);
    case 'Berlin': return berlin(card,moving ? cycle(s,6.6) : 0,parts);
    case 'Boateng': return boateng(card,moving ? cycle(s,4.7) : 0,parts);
    case 'Criscito': return criscito(card,cycle(s,1.58));
    case 'Danny': return danny(card,cycle(s,3.8),parts);
    case 'El Nino': return boil(card,parts,moving ? s : 0);
    case 'Fernando': return fernando(card,moving ? cycle(s,3.9) : 0);
    case 'Homecoming': return homecoming(card,moving ? cycle(s,5.8) : .8,parts);
    case 'HUBOCAN': return hubocan(card,cycle(s,5.4),parts);
    case 'Jalgpall': return jalgpall(card,cycle(s,4.6),parts);
    case 'Joon': {
      const open = wave(s/3.4);
      const gap = 79+51*open;
      move(card.jaws[0],0,-gap,0,1,1-open*.23);
      move(card.jaws[1],0,gap,0,1,-1+open*.23);
      return;
    }
    case 'KAROSTA': return karosta(card,cycle(s,4.5),parts);
    case 'KAUSS': return kauss(card,moving ? cycle(s,2.7) : 0,parts);
    default: return false;
  }
}
