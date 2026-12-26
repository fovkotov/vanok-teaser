import Lenis from './vendor/lenis-1.3.32.mjs';

const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');

export function smoothScroll(options = {}) {
  let instance;
  let active = false;
  function sync() {
    if (!active || !enabled.matches) {
      instance?.destroy();
      instance = undefined;
    } else if (!instance) {
      instance = new Lenis({
        ...options,
        autoRaf: true,
        naiveDimensions: true,
        lerp: scrollSettings.lerp,
        virtualScroll: data => {
          const {event} = data;
          instance.options.lerp = scrollSettings.lerp;
          data.deltaY *= scrollSettings.wheelMultiplier;
          return event.type === 'wheel' && !event.defaultPrevented &&
          !event.metaKey && !event.target.closest?.('.feed-settings') &&
          !document.querySelector('dialog[open]:not(.feed-settings), body[data-signoff-modal]');
        },
      });
    }
  }
  enabled.addEventListener('change', sync);
  return {
    setActive(value) {
      active = value;
      sync();
    },
    get current() { return instance; },
  };
}

const key = 'vanok.lenis.v1';
const controls = [
  ['lerp', 'Response', .03, .4, .01, .12],
  ['wheelMultiplier', 'Wheel speed', .25, 2.5, .05, 1],
  ['duration', 'Back to top (s)', .2, 1.5, .05, .55],
];
export const scrollSettings = {};
let saved;
try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
for (const [name,,min,max,,initial] of controls) {
  const value = saved?.[name];
  scrollSettings[name] = Number.isFinite(value) && value >= min && value <= max ? value : initial;
}

export function mountScrollSettings(panel) {
  const box = document.createElement('details');
  box.className = 'scroll-settings';
  box.innerHTML = '<summary>Lenis / Smooth scrolling</summary>';
  panel.querySelector('footer').before(box);
  const reset = document.createElement('button');
  reset.textContent = 'Reset scrolling';
  for (const [name, title, min, max, step, initial] of controls) {
    const row = document.createElement('label');
    row.textContent = title;
    const input = document.createElement('input');
    const output = document.createElement('output');
    Object.assign(input, {type:'range', min, max, step, value:scrollSettings[name]});
    output.value = scrollSettings[name].toFixed(2);
    input.oninput = () => {
      scrollSettings[name] = input.valueAsNumber;
      output.value = input.valueAsNumber.toFixed(2);
      try { localStorage.setItem(key, JSON.stringify(scrollSettings)); } catch {}
    };
    reset.addEventListener('click', () => { input.value = initial; input.oninput(); });
    row.append(input, output);
    box.append(row);
  }
  box.append(reset);
}
