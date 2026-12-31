export const defaultFeedGap = 8;

// Normal width, accent width, period within the primary category.
const defaults = new Map([
  ['Covers', [3, 6, 4]],
  ['Typefaces', [5, 10, 1]],
  ['Logotypes', [1, 5, 4]],
  ['Titles', [3, 5, 5]],
  ['Posters', [2, 5, 5]],
  ['Clothes', [4, 6, 4]],
  ['Letterings', [2, 7, 3]],
  ['Objects', [2, 4, 4]],
  ['Tools', [4, 6, 3]],
  ['Art-Direction', [4, 7, 5]],
]);

export function feedSpans(items, filter = 'All') {
  const {rhythm} = layoutFor(filter);
  const counts = new Map();
  return items.map(item => {
    const primary = filter === 'All' ? item.primary : filter;
    const n = (counts.get(primary) || 0) + 1;
    counts.set(primary, n);
    const [normal, accent, period] = rhythm.get(primary) || [3, 3, 1];
    return n % period === 0 ? accent : normal;
  });
}

const layouts = new Map();
// The type catalogue has three specimen sizes, independent of the All feed.
const specimenWidths = [2, 3, 5];
const specimenPattern = [1, 2, 0, 0, 1, 0, 2, 1, 0];

export function specimenLayout(total, requested) {
  const original = [0, 0, 0];
  const sizes = Array.from({length:total}, (_, i) => {
    const size = specimenPattern[i % specimenPattern.length];
    original[size]++;
    return size;
  });
  const sum = requested?.reduce((a,b) => a+b, 0);
  if (!sum) return {sizes, counts:original, pattern:specimenPattern.length};
  // Keep the same proportions when new families are added.
  const small = Math.round(total * requested[0] / sum);
  const firstTwo = Math.round(total * (requested[0] + requested[1]) / sum);
  const counts = [small, firstTwo - small, total - firstTwo];
  const delta = counts.map((n,i) => n - original[i]);
  if (delta.every(n => !n)) return {sizes, counts, pattern:specimenPattern.length};

  // Spread replacements over the whole catalogue. Leave the other slots alone.
  const needed = delta.map(n => Math.max(0,n));
  const seen = [0,0,0];
  sizes.forEach((size,i) => {
    if (delta[size] >= 0) return;
    const rate = -delta[size] / original[size];
    const k = seen[size]++;
    if (Math.round(k * rate) === Math.round((k + 1) * rate)) return;
    const next = needed.indexOf(Math.max(...needed));
    sizes[i] = next;
    needed[next]--;
  });
  return {sizes, counts};
}

const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function layoutFor(filter) {
  if (layouts.has(filter)) return layouts.get(filter);
  const storageKey = filter === 'All' ? 'vanok.all.layout.v1' : 'vanok.filter.layout.v1.' + filter;
  const rhythm = new Map();
  const options = {gap:defaultFeedGap, dense:true};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  if (filter === 'Typefaces') {
    if (Array.isArray(saved?.cardCounts) && saved.cardCounts.length === 3 &&
        saved.cardCounts.every(n => Number.isSafeInteger(n) && n >= 0)) {
      options.cardCounts = saved.cardCounts;
    }
    options.cardSpans = specimenWidths.map((width, i) => {
      const n = saved?.cardSpans?.[i];
      return valid(n, 1, 30) ? n : width;
    });
  }
  if (saved?.gapVersion === 2 && valid(saved.gap, 0, 32)) options.gap = saved.gap;
  if (typeof saved?.dense === 'boolean') options.dense = saved.dense;
  for (const [type, values] of defaults) {
    if (filter !== 'All' && filter !== type) continue;
    rhythm.set(type, values.map((value, i) => {
      const n = saved?.types?.[type]?.[i];
      return valid(n, 1, i === 2 ? 100 : 30) ? n : value;
    }));
  }
  const layout = {storageKey, rhythm, options};
  layouts.set(filter, layout);
  return layout;
}

export function mountFeedSettings(page, update, familyCount) {
  const panel = document.createElement('dialog');
  panel.className = 'feed-settings';
  panel.setAttribute('aria-label', 'Index grid settings');
  panel.innerHTML = `
    <header><strong>Index / Grid settings</strong><button type="button" aria-label="Close">×</button></header>
    <div class="feed-packing">
    <div class="feed-controls"><label><span>Gap, px</span> <input type="number" min="0" max="32"></label>
    <label><input type="checkbox"> Dense packing</label></div>
    <table><thead><tr><th>Type</th><th>Normal</th><th>Large</th><th>Every N</th></tr></thead><tbody></tbody></table></div>
    <div class="feed-ranges"></div>
    <footer><button type="button">Reset defaults</button><button type="button">Done</button></footer>`;
  page.append(panel);
  const [close, reset, done] = panel.querySelectorAll('button');
  close.onclick = done.onclick = () => panel.close();
  page.addEventListener('click', event => {
    if (!panel.open || panel.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    panel.close();
  }, true);
  panel.openFor = filter => {
    const {storageKey, rhythm, options:feedOptions} = layoutFor(filter);
    panel.querySelector('strong').textContent = filter + ' / Grid settings';
    panel.querySelector('tbody').replaceChildren();
    function apply() {
      try {
        localStorage.setItem(storageKey, JSON.stringify({...feedOptions, gapVersion:2, types:Object.fromEntries(rhythm)}));
      } catch { /* Keep changes in memory. */ }
      update();
    }
    const packing = panel.querySelector('.feed-packing');
    const ranges = panel.querySelector('.feed-ranges');
    const {cardSpans} = feedOptions;
    const headings = cardSpans ? ['Small', 'Normal', 'Large'] : ['Normal', 'Large', 'Every N'];
    packing.querySelector('.feed-controls span').textContent = cardSpans ? 'Row gap, px' : 'Gap, px';
    packing.querySelectorAll('th:not(:first-child)').forEach((th,i) => th.textContent = headings[i]);
    ranges.hidden = !cardSpans;
    ranges.replaceChildren();
    const [gap, dense] = packing.querySelectorAll('input');
    const sync = [];
    function bind(input, values, key) {
      const read = () => {
        input.value = values[key];
        if (input.type === 'range') input.nextElementSibling.value = input.value + '%';
      };
      sync.push(read);
      input.onblur = read;
      input.oninput = () => {
        if (!valid(input.valueAsNumber, +input.min, +input.max)) return;
        values[key] = input.valueAsNumber;
        if (input.type === 'range') read();
        apply();
      };
    }
    bind(gap, feedOptions, 'gap');
    dense.onchange = () => { feedOptions.dense = dense.checked; apply(); };
    if (cardSpans) {
      const title = document.createElement('div');
      title.textContent = 'Cards by size · ' + familyCount + ' total';
      ranges.append(title);
      const sliders = headings.map(name => {
        const label = document.createElement('label');
        label.innerHTML = `${name}<input aria-label="${name} cards" type="range" min="0" max="${familyCount}"><output></output>`;
        ranges.append(label);
        return label.querySelector('input');
      });
      function showCounts() {
        const {counts} = specimenLayout(familyCount, feedOptions.cardCounts);
        sliders.forEach((slider, i) => {
          slider.value = counts[i];
          slider.nextElementSibling.value = counts[i];
        });
      }
      sync.push(showCounts);
      sliders.forEach((slider, i) => {
        // Keep the ratio of the two remaining sizes throughout the drag.
        const a = (i+1)%3, b = (i+2)%3;
        let share;
        slider.oninput = () => {
          const n = sliders[a].valueAsNumber + sliders[b].valueAsNumber;
          share ??= n ? sliders[a].valueAsNumber / n : .5;
          const counts = feedOptions.cardCounts = [0,0,0];
          counts[i] = slider.valueAsNumber;
          counts[a] = Math.round((familyCount - counts[i]) * share);
          counts[b] = familyCount - counts[i] - counts[a];
          showCounts();
          apply();
        };
        slider.onchange = slider.onblur = () => { share = undefined; };
      });
    }
    for (const [type, sizes] of rhythm) {
      const values = cardSpans || sizes;
      const row = panel.querySelector('tbody').insertRow();
      row.insertCell().textContent = cardSpans ? 'Width, cols' : type;
      values.forEach((_, i) => {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = 1;
        const period = !cardSpans && i === 2;
        input.max = period ? 100 : 30;
        input.setAttribute('aria-label', type + ' ' + headings[i].toLowerCase() + (period ? '' : ' width'));
        row.insertCell().append(input);
        bind(input, values, i);
      });
    }
    function refresh() {
      dense.checked = feedOptions.dense;
      sync.forEach(read => read());
    }
    reset.onclick = () => {
      if (cardSpans) {
        Object.assign(cardSpans, specimenWidths);
        delete feedOptions.cardCounts;
      }
      for (const [type, values] of rhythm) Object.assign(values, defaults.get(type));
      Object.assign(feedOptions, {gap:defaultFeedGap, dense:true});
      refresh();
      apply();
    };
    refresh();
    panel.show();
  };
  return panel;
}
