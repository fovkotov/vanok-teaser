(() => {
  const host = document.getElementById('sign-host');
  const root = document.documentElement;
  const store = window.VanokSignatures;
  if (!host || !store) return;

  const layer = document.createElement('div');
  layer.className = 'sign-imprints';
  host.append(layer);
  root.classList.add('page-ready', 'apple-home');

  const blockers = 'a, button, input, textarea, select, label, .sig-modal, .stamp-panel';
  const narrow = matchMedia('(max-width: 440px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const transfer = new Image();
  transfer.src = 'design/stub/ink-transfer.webp';
  const transferReady = transfer.decode().then(() => true, () => false);
  let lastSeal;
  let stroke;

  function placeSeal(item, x, y) {
    if (!item?.src) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const el = document.createElement('div');
    el.className = 'sign-imprint';
    el.hidden = true;
    el.style.left = `${100 * (x - rect.left) / rect.width}%`;
    el.style.top = `${100 * (y - rect.top) / rect.height}%`;
    const width = item.kind === 'apple' ? '26%' : '27%';
    el.style.width = `calc(var(--imprint-scale, 1) * min(${width}, ${narrow.matches ? 31 : 26}vh))`;
    el.style.transform = `translate(-50%, -50%) rotate(${Math.random() * 16 - 8}deg)`;
    const ink = new Image();
    ink.className = 'ink';
    ink.alt = '';
    ink.draggable = false;
    ink.decoding = 'async';
    ink.src = item.src;
    const dye = document.createElement('div');
    dye.className = 'dye';
    dye.style.maskImage = `url(${JSON.stringify(item.src)})`;
    el.append(ink, dye);
    layer.append(el);
    while (layer.childElementCount > 32) layer.firstElementChild.remove();
    lastSeal = item.id;
    store.rememberPlaced(item.kind, store.placeKey(item));
    const artworkReady = ink.decode().catch(() => {});
    Promise.all([artworkReady, transferReady]).then(([, canTransfer]) => {
      if (!el.isConnected) return;
      if (canTransfer && !reducedMotion.matches) {
        el.classList.add('is-transferring');
        el.addEventListener('animationend', () => el.classList.remove('is-transferring'), { once: true });
      }
      el.hidden = false;
    });
  }

  window.__vanokPlaceSeal = placeSeal;

  function drop(x, y) {
    const armed = store.peekNext();
    const available = store.catalog().filter(item => item.src && item.id !== lastSeal);
    const item = armed ? store.takeNext(armed.kind)
      : available[Math.floor(Math.random() * available.length)] || store.catalog()[0];
    placeSeal(item, x, y);
  }

  const hoverStamps = root.matches('.signoff-stamps[data-sign-layout="desktop"]');
  let lastHover;
  document.addEventListener('pointerleave', () => { lastHover = null; });
  addEventListener('pointerdown', event => {
    if (hoverStamps && event.pointerType === 'mouse') return;
    if (event.button !== 0 || !event.isPrimary || event.target.closest?.(blockers)) return;
    stroke = { id: event.pointerId, x: event.clientX, y: event.clientY, placed: false };
  });
  addEventListener('pointermove', event => {
    if (hoverStamps && event.pointerType === 'mouse') {
      if (event.buttons || event.target.closest?.(blockers) || document.querySelector('.sig-modal:not([hidden])')) return;
      const {clientX: x, clientY: y} = event;
      if (lastHover && Math.hypot(x - lastHover.x, y - lastHover.y) < Math.max(96, innerHeight * .22)) return;
      lastHover = {x, y};
      drop(x, y);
      return;
    }
    if (stroke?.id !== event.pointerId || event.pointerType !== 'mouse' || !(event.buttons & 1)) return;
    if (event.target.closest?.(blockers)) return;
    const distance = Math.hypot(event.clientX - stroke.x, event.clientY - stroke.y);
    if (distance < (stroke.placed ? Math.max(50, innerHeight * .11) : 28)) return;
    if (!stroke.placed) drop(stroke.x, stroke.y);
    drop(event.clientX, event.clientY);
    Object.assign(stroke, { x: event.clientX, y: event.clientY, placed: true });
  });
  addEventListener('pointerup', event => {
    if (stroke?.id !== event.pointerId) return;
    if (!stroke.placed && !event.target.closest?.(blockers) &&
        Math.hypot(event.clientX - stroke.x, event.clientY - stroke.y) <= 10) {
      drop(event.clientX, event.clientY);
    }
    stroke = null;
  });
  addEventListener('pointercancel', () => { stroke = null; });
})();
