const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// One moving dot and a synchronized horizontal displacement for each label.
export function filterMotion(filters, filterDot) {
  let labelAnimations = [];
  let dotAnimation;
  return function position(links, active, thumbSize, shift, animate) {
    filterDot.style.setProperty('--filter-dot-size', thumbSize + 'px');
    const bounds = filters.getBoundingClientRect();
    const rows = [...links].map(link => {
      const rect = link.getBoundingClientRect();
      return {link, center: rect.top + rect.height / 2 - bounds.top + filters.scrollTop};
    });
    const target = active ? rows.find(row => row.link === active).center : thumbSize / 2;
    const previous = filterDot.style.getPropertyValue('--dot-y');
    if (previous === target + 'px' && dotAnimation?.playState === 'running') return dotAnimation;
    const fly = animate && previous && !reducedMotion.matches;
    const start = fly ? filterDot.getBoundingClientRect().top + thumbSize / 2 - bounds.top + filters.scrollTop : target;
    dotAnimation?.cancel();
    labelAnimations.forEach(animation => animation.cancel());
    labelAnimations = [];
    filterDot.style.setProperty('--dot-y', target + 'px');
    filterDot.setAttribute('data-positioned', '');

    // Share the same vertical timeline so each word makes room as the dot passes.
    const distance = target - start;
    const step = Math.abs(rows[1]?.center - rows[0].center) || thumbSize;
    // Keep the spring settling time short and limit overshoot on longer jumps.
    const rebound = Math.min(.16, Math.sqrt(1.6 / Math.max(1, Math.abs(distance))));
    const timing = {
      duration: Math.min(360, 210 + 19 * Math.abs(distance) / step),
      easing: `cubic-bezier(.28, 0, .24, ${1 + rebound})`,
    };
    for (const {link, center} of rows) {
      const caption = link.firstElementChild;
      const transform = y => 'translateX(' + shift * Math.max(0, 1 - Math.abs(y - center) / step) + 'px)';
      caption.style.transform = link === active ? transform(target) : 'none';
      if (!distance) continue;
      const offsets = [center - step, center, center + step]
        .map(y => (y - start) / distance).filter(t => t > 0 && t < 1).sort((a,b) => a - b);
      const frames = [0, ...offsets, 1].map(offset => ({offset, transform: transform(start + distance * offset)}));
      labelAnimations.push(caption.animate(frames, timing));
    }
    if (distance) {
      dotAnimation = filterDot.animate([start, target].map(y => ({
        transform: 'translateY(' + (y - thumbSize / 2) + 'px)',
      })), timing);
    }
    filters.dispatchEvent(new Event('filtermotion', {bubbles:true}));
    return distance ? dotAnimation : undefined;
  };
}
