import {styleAxes} from './kaik-specimens/axes.mjs';
import {axisTags} from './kaik-specimens/local-names.mjs';
import {localFace,fitSample,localRenderer} from './local-type.mjs';
// The cards use SVG lettering. Keep the tester copy outside the view so
// switching layouts or filters doesn't discard an edit.
export function createTypeGallery(root, families, scale, reduced) {
  const variant = new URLSearchParams(location.search).get('fonts') || 'cards';
  const grid = variant === 'grid';
  const first = ['Meister Kaik','OC Heli Kaik','Witsel Kaik','Baerts Kaik'];
  families = [...families].sort((a,b) => {
    const rank = item => first.includes(item.title) ? first.indexOf(item.title) : first.length;
    return rank(a)-rank(b);
  });
  let copy = null;
  const word = ['Meister','Motion','Summer','Studio'][Math.floor(Math.random()*4)];
  let dispose, resize;
  const clear = () => { dispose?.(); dispose = resize = null; };

  function mount(scroll) {
    clear();
    const life = new AbortController();
    const {signal} = life;
    const container = document.createElement('div');
    container.className = 'type-gallery';
    container.dataset.view = grid ? 'grid' : 'line';
    container.innerHTML = `
      <div class="type-body"></div><span class="type-status" role="status"></span>`;
    root.append(container);
    const body = container.querySelector('.type-body');
    const status = container.querySelector('.type-status');
    const cells = [];
    let timer, active = -1;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const cell = cells[Number(entry.target.dataset.cell)];
        cell.visible = entry.isIntersecting;
        if (cell.visible) draw(cell);
      }
    }, {root,rootMargin:'240px'});
    dispose = () => {
      delete root.dataset.navStart;
      life.abort();
      observer.disconnect();
      sizeObserver.disconnect();
      clearTimeout(timer);
      container.remove();
    };
    async function request(family, options) {
      const result = await fetch('/api/specimen', {method:'POST',signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({family:family.id,...options})});
      if (!result.ok) throw Error('Preview unavailable');
      return result;
    }

    function sample(cell) {
      if (cell.thumb) return cell.family.title.split(' Kaik')[0];
      return copy ?? (grid ? cell.family.title.split(' Kaik')[0] : word);
    }
    async function draw(cell) {
      if (!cell.visible || cell.busy || signal.aborted) return;
      const {family,style,axes,canvas} = cell;
      const text = sample(cell);
      const key = JSON.stringify([family.id,style,axes,text]);
      if (cell.key === key) {
        if (cell.face) fitSample(cell.input || cell.box.querySelector('span'),cell.face);
        return;
      }
      cell.key = key;
      cell.busy = true;
      try {
        const face = await localFace(family.id,style);
        if (signal.aborted || cell.family !== family || sample(cell) !== text) return;
        const node = cell.input || cell.box.querySelector('span');
        if (cell.input) cell.input.hidden = !face && !localRenderer;
        cell.box.toggleAttribute('data-static',!face && !localRenderer);
        if (face) {
          cell.face = face;
          cell.box.dataset.native = '';
          if (cell.thumb) node.textContent = text;
          node.style.fontVariationSettings = axes?.length
            ? axes.map((v,i) => '"' + axisTags[family.id][i] + '" ' + v).join(',') : 'normal';
          fitSample(node,face);
          return;
        }
        cell.face = null;
        delete cell.box.dataset.native;
        if (!localRenderer) {
          cell.box.querySelector('img').src = cell.thumb ? family.media[0].preview : family.media[style].src;
          return;
        }
        if (!text.trim()) {
          canvas.width = 1;
          cell.box.querySelector('img').hidden = true;
          return;
        }
        const result = await request(family,{style,text,axes});
        const bitmap = await createImageBitmap(await result.blob());
        if (!signal.aborted && family === cell.family && text === sample(cell)) {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bitmap,0,0);
          const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
          for (let i=0;i<pixels.data.length;i+=4) {
            pixels.data[i+3] = pixels.data[i];
            pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = 0;
          }
          ctx.putImageData(pixels,0,0);
          canvas.hidden = false;
          cell.box.querySelector('img').hidden = true;
          status.textContent = '';
        }
        bitmap.close();
      } catch {
        if (!signal.aborted) status.textContent = 'Live preview unavailable';
      } finally {
        cell.busy = false;
        if (cell.family !== family || sample(cell) !== text || cell.style !== style || cell.axes !== axes) draw(cell);
      }
    }

    function edit(family, parent) {
      const box = document.createElement('div');
      box.className = 'type-sample';
      box.dataset.cell = cells.length;
      box.innerHTML = '<img alt=""><canvas hidden></canvas><input maxlength="80" spellcheck="false" autocomplete="off"><a></a>';
      parent.append(box);
      const input = box.querySelector('input');
      const cell = {box,input,canvas:box.querySelector('canvas'),visible:false};
      cells.push(cell);
      function select(next) {
        cell.family = next;
        cell.style = 0;
        cell.axes = undefined;
        const link = box.querySelector('a');
        link.href = '#/index/work/' + next.id + '?type=Typefaces';
        link.textContent = next.title;
        box.querySelector('img').src = next.media[0].preview;
        input.setAttribute('aria-label','Try ' + next.title);
        if (input.value !== (copy ?? sample(cell))) input.value = copy ?? sample(cell);
        draw(cell);
      }
      select(family);
      input.onfocus = () => input.select();
      input.addEventListener('pointerup', () => input.select(), {once:true});
      input.onkeydown = e => {
        if (e.key === 'Enter' || e.key === 'Escape') input.blur();
      };
      input.oninput = () => {
        copy = input.value;
        for (const other of cells) if (other.input && other !== cell) other.input.value = copy;
        clearTimeout(timer);
        for (const other of cells) if (other.input && other.visible && other.face) draw(other);
        timer = setTimeout(() => cells.forEach(draw),45);
      };
      if (grid && family.media.length > 1) {
        const variable = family.media.findIndex(file => /variable/i.test(file.name));
        let ranges, point;
        function vary() {
          if (!point) return;
          const [x,y] = point;
          if (ranges?.length) {
            cell.style = variable;
            cell.axes = ranges.map(({minimum,maximum,default:base},i) =>
              i > 1 ? base : Math.round(minimum + (maximum-minimum)*(i ? 1-y : x)));
          } else cell.style = Math.min(family.media.length-1,Math.floor(x*family.media.length));
          draw(cell);
        }
        box.onpointerenter = async e => {
          if (variable < 0 || ranges || reduced.matches || e.pointerType === 'touch') return;
          try {
            ranges = styleAxes(family)[variable];
            vary();
          } catch { /* Discrete styles remain available. */ }
        };
        box.onpointermove = e => {
          if (reduced.matches || e.pointerType === 'touch' || input === document.activeElement) return;
          const rect = box.getBoundingClientRect();
          point = [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height].map(v=>Math.max(0,Math.min(1,v)));
          vary();
        };
        box.onpointerleave = () => {
          point = null;
          cell.style = 0;
          cell.axes = undefined;
          draw(cell);
        };
      }
      if (grid) observer.observe(box);
      else cell.visible = true;
      return select;
    }

    let sync = () => {};
    if (grid) {
      const spans = [[4,3],[8,5],[4,3],[8,4],[4,3],[4,3],[3,3],[5,3]];
      families.forEach((family,i) => {
        edit(family,body);
        const [cols,rows] = spans[i % spans.length];
        body.lastChild.style.gridArea = 'span ' + rows + ' / span ' + cols;
      });
    } else {
      const tester = document.createElement('div');
      tester.className = 'type-tester';
      const rail = document.createElement('div');
      rail.className = 'type-rail';
      body.append(tester,rail);
      const select = edit(families[0],tester);
      let start, step;
      families.forEach((family,i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const img = new Image();
        img.loading = 'lazy';
        img.alt = family.title;
        img.src = family.media[0].preview;
        const canvas = document.createElement('canvas');
        button.dataset.cell = cells.length;
        button.setAttribute('aria-label',family.title);
        canvas.hidden = true;
        cells.push({box:button,canvas,family,style:0,thumb:true});
        button.append(canvas,document.createElement('span'));
        observer.observe(button);
        button.append(img);
        rail.append(button);
        button.onclick = () => {
          const top = start + i*step;
          if (top > root.scrollHeight - root.clientHeight) {
            choose(i);
            return;
          }
          root.scrollTo({top,behavior:reduced.matches?'instant':'smooth'});
        };
      });
      const update = () => {
        if (!step) return;

        const i = Math.max(0,Math.min(families.length-1,Math.round((root.scrollTop-start)/step)));
        choose(i);
      };
      function choose(i) {
        if (active === i) return;
        rail.children[active]?.removeAttribute('aria-current');
        active = i;
        rail.children[i].setAttribute('aria-current','true');
        select(families[i]);
      };
      sync = () => {
        const oldStep = step;
        step = rail.firstChild.getBoundingClientRect().height;
        if (!step) return;

        start = rail.getBoundingClientRect().top + root.scrollTop - root.getBoundingClientRect().top
          + step/2 - parseFloat(getComputedStyle(tester).top);
        rail.style.paddingTop = Math.max(0,-start)+'px';
        start = Math.max(0,start);
        root.dataset.navStart = start + step;
        if (oldStep && active >= 0) root.scrollTop = start + active*step;
        update();
      };
      root.addEventListener('scroll',update,{passive:true,signal});
    }
    resize = () => {
      container.style.setProperty('--type-scale', .65 + .35 * scale.valueAsNumber / 15);
      sync();
      for (const cell of cells) if (cell.visible) draw(cell);
    };
    const sizeObserver = new ResizeObserver(() => {
      sync();
      for (const c of cells) if (c.visible && c.face) fitSample(c.input || c.box.querySelector('span'),c.face);
    });
    sizeObserver.observe(root);
    resize();
    root.scrollTop = scroll ?? Number(root.dataset.navStart || 0);
    sync();
  }
  if (variant === 'cards') {
    let cards, pending;
    return {
      enabled:true,
      mount(scroll) {
        cards?.clear();
        const token = pending = {};
        import('./type-cards.mjs').then(({mountTypeCards}) => {
          if (pending === token) cards = mountTypeCards(root, families, scale, reduced, scroll);
        }).catch(error => {
          if (pending !== token) return;
          console.warn('Using type tester fallback',error);
          mount(scroll);
          cards = {clear,resize:()=>resize?.()};
        });
      },
      clear() { pending = null; cards?.clear(); cards = null; },
      resize() { cards?.resize(); },
    };
  }
  return {enabled:grid || variant === 'line',mount,clear,resize:()=>resize?.()};
}
