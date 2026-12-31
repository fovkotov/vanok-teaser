import {feedColumns} from './packed-grid.mjs?v=pixel-gap';
import {defaultFeedGap} from './feed-spans.mjs?v=case-gap';

export const columns = feedColumns(15, false);
const storageKey = 'vanok.cases.layout.v1';
const defaults = {
  Small:  {span:2, every:2},
  Normal: {span:4, every:4},
  Large:  {span:8, every:6},
};
const limits = {span:columns, every:100};
const valid = (value, max, min=1) => Number.isInteger(value) && value >= min && value <= max;

export function caseLayout(saved) {
  const rules = {};
  for (const [name, rule] of Object.entries(defaults)) {
    rules[name] = {...rule};
    for (const [field, max] of Object.entries(limits)) {
      const value = saved?.rules?.[name]?.[field];
      if (valid(value, max)) rules[name][field] = value;
    }
  }
  return {
    rules,
    gap: valid(saved?.gap, 32, 0) ? saved.gap : defaultFeedGap,
    // Older presets saved dense:true even when only a span was changed.
    // Filling earlier holes now requires an explicit choice in this editor.
    flow: saved?.flow === 'row dense' ? 'row dense' : 'row',
  };
}

// Count from one across the entire case, including videos but excluding captions.
export function caseSpan(position, {rules}) {
  for (const name of ['Large', 'Normal', 'Small']) {
    if (position % rules[name].every === 0) return rules[name].span;
  }
  return rules.Normal.span;
}

export function mountCaseSettings(update) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  // Old presets included 2px even when only a span had been edited.
  if (saved?.gap === 2 && !saved.gapVersion) delete saved.gap;
  const layout = caseLayout(saved);
  const panel = document.createElement('dialog');
  panel.className = 'feed-settings story-settings';
  panel.setAttribute('aria-label', 'Case grid settings');
  panel.innerHTML = `
    <header><strong>Cases / Grid settings</strong><button aria-label="Close">×</button></header>
    <div class="feed-controls"><label>Gap, px <input type="number" min="0" max="32"></label>
      <label><input type="checkbox"> Fill earlier gaps (changes order)</label></div>
    <table><thead><tr><th>Size</th><th>Span</th><th>Every N</th></tr></thead><tbody></tbody></table>
    <p>Applies to all cases. Large takes priority over Normal, then Small. Other items use the Normal span.</p>
    <footer><button>Reset defaults</button><button>Done</button></footer>`;
  document.body.append(panel);
  const [close, reset, done] = panel.querySelectorAll('button');
  const [gap, dense] = panel.querySelectorAll('input');
  const sync = [];
  function apply() {
    try { localStorage.setItem(storageKey, JSON.stringify({...layout, gapVersion:2})); } catch {}
    update();
  }
  function bind(input, values, field) {
    const read = () => { input.value = values[field]; };
    sync.push(read);
    input.onblur = read;
    input.oninput = () => {
      if (!input.validity.valid || !Number.isInteger(input.valueAsNumber)) return;
      values[field] = input.valueAsNumber;
      apply();
    };
  }
  bind(gap, layout, 'gap');
  dense.onchange = () => { layout.flow = dense.checked ? 'row dense' : 'row'; apply(); };
  sync.push(() => { dense.checked = layout.flow === 'row dense'; });
  for (const [name, rule] of Object.entries(layout.rules)) {
    const row = panel.querySelector('tbody').insertRow();
    row.insertCell().textContent = name;
    for (const [field, max] of Object.entries(limits)) {
      const input = document.createElement('input');
      Object.assign(input, {type:'number', min:1, max});
      input.setAttribute('aria-label', name + ' ' + field);
      row.insertCell().append(input);
      bind(input, rule, field);
    }
  }
  sync.forEach(read => read());
  reset.onclick = () => {
    for (const [name, rule] of Object.entries(defaults)) Object.assign(layout.rules[name], rule);
    layout.gap = defaultFeedGap;
    layout.flow = 'row';
    sync.forEach(read => read());
    apply();
  };
  close.onclick = done.onclick = () => panel.close();
  document.addEventListener('click', event => {
    if (!panel.open || panel.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    panel.close();
  }, true);
  return {layout, panel, toggle:() => panel.open ? panel.close() : panel.show()};
}
