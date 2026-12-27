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
const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function layoutFor(filter) {
  if (layouts.has(filter)) return layouts.get(filter);
  const storageKey = filter === 'All' ? 'vanok.all.layout.v1' : 'vanok.filter.layout.v1.' + filter;
  const rhythm = new Map();
  const options = {gap:8, dense:true};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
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

export function mountFeedSettings(page, update) {
  const panel = document.createElement('dialog');
  panel.className = 'feed-settings';
  panel.setAttribute('aria-label', 'Index grid settings');
  panel.innerHTML = `
    <header><strong>Index / Grid settings</strong><button type="button" aria-label="Close">×</button></header>
    <div class="feed-controls"><label>Gap, px <input type="number" min="0" max="32"></label>
    <label><input type="checkbox"> Dense packing</label></div>
    <table><thead><tr><th>Type</th><th>Normal</th><th>Large</th><th>Every N</th></tr></thead><tbody></tbody></table>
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
    const [gap, dense] = panel.querySelectorAll('input');
    const sync = [];
    function bind(input, values, key) {
      const read = () => { input.value = values[key]; };
      sync.push(read);
      input.onblur = read;
      input.oninput = () => {
        if (!valid(input.valueAsNumber, +input.min, +input.max)) return;
        values[key] = input.valueAsNumber;
        apply();
      };
    }
    bind(gap, feedOptions, 'gap');
    dense.onchange = () => { feedOptions.dense = dense.checked; apply(); };
    for (const [type, values] of rhythm) {
      const row = panel.querySelector('tbody').insertRow();
      row.insertCell().textContent = type;
      values.forEach((_, i) => {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = 1;
        input.max = i === 2 ? 100 : 30;
        input.setAttribute('aria-label', type + ' ' + ['normal width', 'large width', 'every N'][i]);
        row.insertCell().append(input);
        bind(input, values, i);
      });
    }
    function refresh() {
      dense.checked = feedOptions.dense;
      sync.forEach(read => read());
    }
    reset.onclick = () => {
      for (const [type, values] of rhythm) Object.assign(values, defaults.get(type));
      Object.assign(feedOptions, {gap:8, dense:true});
      refresh();
      apply();
    };
    refresh();
    panel.show();
  };
  return panel;
}
