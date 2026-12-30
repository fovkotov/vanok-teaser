import {styleAxes} from './kaik-specimens/axes.mjs';
import {localFace,fitSample,localRenderer} from './local-type.mjs';
import {axisTags} from './kaik-specimens/local-names.mjs';

// The server returns white glyphs on black. CSS blends the luminance mask
// with the page, so animation frames never need a pixel readback or PNG export.
export function mountSpecimen(work, media, aside) {
  media.classList.add('specimen-list');
  media.setAttribute('data-lenis-prevent','');
  const panel = document.createElement('div');
  panel.className = 'specimen-panel';
  aside.prepend(panel);
  const axesPanel = document.createElement('div');
  const status = document.createElement('span');
  status.role = 'status';
  panel.append(axesPanel,status);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lifetime = new AbortController();
  const {signal} = lifetime;
  let variable, controls = [], playing = false, copy = '', editTimer, frame;
  let generation = 0, cursor = 0, previous = 0, direction = 1, painted = -1;
  const frames = [];
  const count = 97;
  function resetFrames() {
    generation++;
    cancelAnimationFrame(frame);
    for (const bitmap of frames) bitmap.close();
    frames.length = 0;
    cursor = previous = 0;
    painted = -1;
    direction = 1;
  }
  const observer = new MutationObserver(() => {
    if (media.isConnected) return;
    observer.disconnect();
    lifetime.abort();
    clearTimeout(editTimer);
    resetFrames();
    visibility.disconnect();
  });
  observer.observe(media.closest('.index-content'), {childList:true,subtree:true});

  async function request(params) {
    const response = await fetch('/api/specimen', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({family:work.id,...params}),signal
    });
    if (!response.ok) throw Error('Preview unavailable');
    return response;
  }
  function display(row, image) {
    const {canvas,line} = row;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image,0,0);
    line.style.setProperty('--sample-width', image.width / 200 + 'em');
    line.dataset.ready = '';
  }
  async function draw(row) {
    if (!row.visible || signal.aborted) return;
    if (row.face) {
      fitSample(row.input,row.face);
      if (row === variable) applyAxes(controls.map(c => c.slider.valueAsNumber));
      return;
    }
    if (row.pending) {row.dirty = true; return;}
    row.pending = true;
    const text = copy;
    try {
      const axes = row === variable ? controls.map(c => c.slider.valueAsNumber) : undefined;
      const result = await request({style:row.index,text,axes});
      const bitmap = await createImageBitmap(await result.blob());
      if (!signal.aborted && copy === text && !(row === variable && playing && frames.length > 5)) display(row,bitmap);
      bitmap.close();
    } catch {
      if (!signal.aborted) status.textContent = 'Live preview unavailable';
    } finally {
      row.pending = false;
      if (row.dirty) {row.dirty = false; draw(row);}
    }
  }

  const play = document.createElement('button');
  play.type = 'button';
  function values(i) {
    return controls.map(({slider},j) => {
      const t = .5 - .5*Math.cos(Math.PI*i/(count-1)*(j+1));
      return Math.round(+slider.min + (slider.max-slider.min)*t);
    });
  }
  function applyAxes(values) {
    variable.input.style.fontVariationSettings = values.map((value,i) =>
      '"' + axisTags[work.id][i] + '" ' + value).join(',');
  }
  function animate(now) {
    if (!playing || !variable.visible || signal.aborted) return;
    if (variable.face) {
      const axes = values((now / 24) % (2*(count-1)));
      applyAxes(axes);
      axes.forEach((value,i) => {
        controls[i].slider.value = value;
        controls[i].output.value = value;
      });
      frame = requestAnimationFrame(animate);
      return;
    }
    const index = Math.round(cursor);
    if (frames[index] && painted !== index) {
      painted = index;
      display(variable,frames[index]);
      values(index).forEach((value,i) => {
        controls[i].slider.value = value;
        controls[i].output.value = value;
      });
    }
    if (frames[index]) {
      const step = previous ? Math.min(2,(now-previous)*.06) : 0;
      cursor = Math.max(0,Math.min(count-1,cursor + step*direction));
      if (cursor >= count-1) direction = -1;
      if (!cursor) direction = 1;
    }
    previous = now;
    frame = requestAnimationFrame(animate);
  }
  // Buffer one pass, then play it in both directions without more requests.
  async function buffer() {
    const token = ++generation;
    if (!playing || !variable.visible) return;
    if (variable.face) {
      frame = requestAnimationFrame(animate);
      return;
    }
    previous = 0;
    if (frames.length >= 6) frame = requestAnimationFrame(animate);
    try {
      while (frames.length < count && token === generation && !signal.aborted) {
        const result = await request({style:variable.index,text:copy,axes:values(frames.length)});
        const blob = await result.blob();
        if (token !== generation) return;
        const bitmap = await createImageBitmap(blob);
        if (token !== generation) {bitmap.close();return;}
        frames.push(bitmap);
        if (frames.length === 6) frame = requestAnimationFrame(animate);
      }
    } catch {
      if (token === generation) setPlaying(false);
    }
  }
  function setPlaying(value) {
    playing = value;
    play.textContent = playing ? 'Pause' : 'Play';
    cancelAnimationFrame(frame);
    if (playing) { painted = -1; buffer(); }
    else generation++;
  }

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const row = rows[Number(entry.target.dataset.style)];
      row.visible = entry.isIntersecting;
      if (row.visible) draw(row);
      if (row === variable && playing) setPlaying(true);
    }
  },{root:media,rootMargin:'100px'});
  const rows = work.media.map((file,index) => {
    const line = document.createElement('div');
    line.className = 'specimen-line';
    line.dataset.style = index;
    const canvas = document.createElement('canvas');
    const input = document.createElement('input');
    const label = work.title + ' ' + file.name;
    input.setAttribute('aria-label',label);
    input.maxLength = 80;
    input.spellcheck = false;
    input.value = label;
    input.onfocus = () => input.select();
    input.onkeydown = event => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.stopPropagation();
        input.blur();
      }
    };
    input.oninput = () => {
      copy = input.value;
      for (const other of rows) if (other.input !== input) other.input.value = copy;
      for (const other of rows) if (other.face && other.visible) fitSample(other.input,other.face);
      if (rows.every(other=>other.face)) return;
      resetFrames();
      clearTimeout(editTimer);
      editTimer = setTimeout(() => {
        rows.forEach(draw);
        if (playing) { painted = -1; buffer(); }
      },55);
    };
    line.append(canvas,input);
    media.append(line);
    return {index,line,canvas,input};
  });
  const sizes = new ResizeObserver(entries => {
    for (const entry of entries) {
      const row = rows[Number(entry.target.dataset.style)];
      if (row.face) fitSample(row.input,row.face);
    }
  });
  signal.addEventListener('abort', () => sizes.disconnect());
  Promise.all([styleAxes(work),
    Promise.all(rows.map(row => localFace(work.id,row.index)))]).then(([axes,faces]) => {
    if (signal.aborted) return;
    variable = rows[axes.findIndex((group,i) => group.length && (faces[i] || localRenderer))];
    if (variable) {
      variable.line.dataset.variable = '';
      media.prepend(variable.line);
      play.onclick = () => setPlaying(!playing);
      axesPanel.append(play);
      controls = axes[variable.index].map(axis => {
        const label = document.createElement('label');
        const slider = document.createElement('input');
        const output = document.createElement('output');
        Object.assign(slider,{type:'range',min:axis.minimum,max:axis.maximum,value:axis.default});
        slider.setAttribute('aria-label',axis.name);
        output.value = slider.value;
        slider.oninput = () => {
          setPlaying(false);
          output.value = slider.value;
          draw(variable);
        };
        slider.onpointerdown = () => setPlaying(false);
        label.append(axis.name,output,slider);
        axesPanel.append(label);
        return {slider,output};
      });
      setPlaying(!reduced.matches);
    } else media.closest('.index-detail').dataset.staticFont = '';
    rows.forEach(row => {
      row.face = faces[row.index];
      if (row.face) {
        row.line.dataset.native = '';
        row.line.dataset.ready = '';
        sizes.observe(row.line);
      }
      if (!row.face && !localRenderer) {
        const img = new Image();
        img.loading = 'lazy';
        img.src = work.media[row.index].src;
        img.alt = row.input.getAttribute('aria-label');
        row.line.replaceChildren(img);
        return;
      }
      visibility.observe(row.line);
    });
  }).catch(() => {
    if (signal.aborted) return;
    status.textContent = 'Live preview unavailable';
    rows.forEach(({line,index,input}) => {
      const img = new Image();
      img.src = work.media[index].src;
      img.alt = input.getAttribute('aria-label');
      line.replaceChildren(img);
    });
  });
}
