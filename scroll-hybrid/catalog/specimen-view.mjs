import {styleAxes} from './kaik-specimens/axes.mjs';
import {localFace,fitSample,localRenderer} from './local-type.mjs';
import {axisTags,localNames} from './kaik-specimens/local-names.mjs';

// Test a tiny patch at the pointer. The visible text stays native and the
// animated canvas is never read back on the playback path.
const probe = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
probe.canvas.width = probe.canvas.height = 15;
function hitsLetter(row, event) {
  const {input, line, canvas, face, preview, meter} = row;
  if (!line.hasAttribute('data-ready')) return false;
  const rect = input.getBoundingClientRect();
  const radius = event.pointerType === 'touch' ? 7 : 2;
  const x = event.clientX - rect.left - rect.width/2;
  const y = event.clientY - rect.top - rect.height/2;
  probe.clearRect(0,0,15,15);
  if (face) {
    const sample = preview?.isConnected ? preview : input;
    const style = getComputedStyle(sample);
    if (meter) meter.variationSettings = style.fontVariationSettings;
    probe.font = style.fontSize + ' "' + (meter?.family || face) + '"';
    probe.textAlign = 'center';
    const metrics = probe.measureText('Hg');
    const baseline = ((metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize)*.85) -
      (metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize)*.2))/2;
    const lines = sample === input ? [input.value] : preview.textContent.split('\n');
    const step = parseFloat(style.lineHeight) || 0;
    const scroll = sample === input ? input.scrollLeft : 0;
    lines.forEach((text,i) => probe.fillText(text, 7-x-scroll,
      7-y+baseline+(i-(lines.length-1)/2)*step));
  } else {
    const scale = Math.min(rect.width/canvas.width, rect.height/canvas.height);
    const w = canvas.width*scale, h = canvas.height*scale;
    probe.drawImage(canvas, 7-x-w/2, 7-y-h/2, w, h);
  }
  // The hover lift should not pull a thin stroke out from under a stationary pointer.
  const lift = line.hasAttribute('data-ink') ? 4 : 0;
  const pixels = probe.getImageData(7-radius,7-radius-lift,2*radius+1,2*radius+1+lift).data;
  for (let i=face ? 3 : 0; i<pixels.length; i+=4) if (pixels[i]>32) return true;
  return false;
}

function enableLetterEditing(row) {
  const {line,input} = row;
  input.onpointermove = event => {
    if (event.pointerType === 'mouse' && !event.buttons)
      line.toggleAttribute('data-ink',hitsLetter(row,event));
  };
  input.onpointerleave = () => line.removeAttribute('data-ink');
  input.onpointerdown = event => {
    if (event.button !== 0) return;
    if (!hitsLetter(row,event)) {
      event.preventDefault();
      line.removeAttribute('data-ink');
      line.parentElement.querySelector('input:focus')?.blur();
    } else if (document.activeElement !== input || line.hasAttribute('data-prompt')) {
      event.preventDefault();
      input.focus({preventScroll:true});
      input.select();
    }
  };
}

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
    line.style.setProperty('--sample-width', row === variable ?
      80 * image.width/image.height + 'dvh' : image.width / 200 + 'em');
    line.dataset.ready = '';
  }
  async function draw(row) {
    if (!row.visible || signal.aborted) return;
    if (row.face) {
      fitRow(row);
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
  function settings(values) {
    return values.map((value,i) =>
      '"' + axisTags[work.id][i] + '" ' + value).join(',');
  }
  function applyAxes(values) {
    const style = settings(values);
    variable.input.style.fontVariationSettings = style;
    if (variable.preview?.isConnected) variable.preview.style.fontVariationSettings = style;
  }
  function fitRow(row) {
    if (row !== variable || !row.meter) return fitSample(row.input,row.face);
    const {input,preview,meter} = row;
    const lines = preview.isConnected ? preview.textContent.split('\n') : [input.value || 'Aa'];
    // Reserve room for the widest pose instead of resizing on every frame.
    let width = 1, height = 100;
    probe.textAlign = 'left';
    for (const pose of row.extremes) {
      meter.variationSettings = pose;
      probe.font = '100px "' + meter.family + '"';
      for (const text of lines) {
        const m = probe.measureText(text);
        const baseline = ((m.fontBoundingBoxAscent ?? 85) - (m.fontBoundingBoxDescent ?? 20))/2;
        width = Math.max(width,m.width+2*Math.max(0,m.actualBoundingBoxLeft,m.actualBoundingBoxRight-m.width));
        height = Math.max(height,2*(m.actualBoundingBoxAscent-baseline),2*(m.actualBoundingBoxDescent+baseline));
      }
    }
    const size = 96 * Math.min(input.clientWidth / width, input.clientHeight / (height*lines.length));
    input.style.fontFamily = preview.style.fontFamily = '"' + row.face + '"';
    input.style.fontSize = preview.style.fontSize = size+'px';
    preview.style.lineHeight = height/100;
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
    line.dataset.prompt = '';
    const canvas = document.createElement('canvas');
    const input = document.createElement('input');
    const label = work.title + ' ' + file.name;
    input.setAttribute('aria-label',label);
    input.maxLength = 80;
    input.spellcheck = false;
    input.value = label;
    input.onfocus = () => input.select();
    input.onblur = () => {
      // An empty page has no strokes to click to start editing again.
      if (input.value.trim() || !media.isConnected) return;
      copy = '';
      if (variable?.preview) variable.line.prepend(variable.preview);
      for (const other of rows) {
        other.line.dataset.prompt = '';
        other.input.value = other.input.getAttribute('aria-label');
        if (other.face && other.visible) fitRow(other);
      }
    };
    input.onkeydown = event => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.stopPropagation();
        const close = event.key === 'Escape' && line.hasAttribute('data-prompt');
        input.blur();
        if (close) media.closest('.index-detail').querySelector('.index-viewer-close').click();
      }
    };
    input.oninput = () => {
      copy = input.value;
      variable?.preview?.remove();
      for (const other of rows) {
        other.line.removeAttribute('data-prompt');
        other.line.removeAttribute('data-ink');
        if (other.input !== input) other.input.value = copy;
      }
      for (const other of rows) if (other.face && other.visible) fitRow(other);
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
    const row = {index,line,canvas,input};
    enableLetterEditing(row);
    return row;
  });
  const sizes = new ResizeObserver(entries => {
    for (const entry of entries) {
      const row = rows[Number(entry.target.dataset.style)];
      if (row.face) fitRow(row);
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
      if (faces[variable.index]) {
        const name = localNames[work.id][variable.index];
        const meter = new FontFace('Meter-' + work.id, 'local(' + JSON.stringify(name) + ')');
        meter.load().then(() => {
          if (signal.aborted) return;
          document.fonts.add(meter);
          signal.addEventListener('abort', () => document.fonts.delete(meter));
          variable.meter = meter;
          variable.extremes = ['min','max'].map(key => settings(controls.map(c => c.slider[key])));
          const preview = variable.preview = document.createElement('span');
          preview.setAttribute('aria-hidden','true');
          preview.textContent = variable.input.getAttribute('aria-label').split(' ').join('\n');
          if (variable.line.hasAttribute('data-prompt')) variable.line.prepend(preview);
          fitRow(variable);
          applyAxes(controls.map(c => c.slider.valueAsNumber));
        }).catch(() => {});
      }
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
    const first = media.querySelector('.specimen-line input');
    if (first && media.isConnected && !media.closest('[hidden]')) first.focus({preventScroll:true});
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
