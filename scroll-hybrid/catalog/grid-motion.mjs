// Only cancel our own animations. Zoom and the artwork can be playing too.
const flights = new WeakMap();

export function stopGridMotion(grid) {
  const active = flights.get(grid);
  if (!active) return;
  for (const animation of active) animation.cancel();
  flights.delete(grid);
}

export function resizeGrid(root, grid, reduced, layout, alignAnchor) {
  const tiles = Array.from(grid.children);
  const viewport = root.getBoundingClientRect();
  const visible = box => box.bottom > viewport.top && box.top < viewport.bottom;
  // Sample before cancelling so reversing a drag continues from the current frame.
  const before = tiles.map(tile => tile.getBoundingClientRect());
  stopGridMotion(grid);
  const focus = viewport.top + viewport.height * .4;
  let anchor, distance = Infinity;
  if (root.scrollTop > viewport.height * .2) {
    before.forEach((box, i) => {
      const d = Math.abs(box.top + box.height / 2 - focus);
      if (visible(box) && d < distance) {
        anchor = i;
        distance = d;
      }
    });
  }
  layout();
  if (anchor !== undefined) {
    const old = before[anchor];
    if (alignAnchor) {
      alignAnchor(tiles[anchor], old.top + old.height / 2 - viewport.top);
    } else {
      const next = tiles[anchor].getBoundingClientRect();
      root.scrollTop += next.top - old.top + (next.height - old.height) / 2;
    }
  }
  if (reduced.matches) return;
  const after = tiles.map(tile => tile.getBoundingClientRect());
  const active = new Set();
  flights.set(grid, active);
  after.forEach((box, i) => {
    const old = before[i];
    if ((!visible(box) && !visible(old)) || !box.width || !box.height || !old.width || !old.height) return;
    const x = old.left - box.left, y = old.top - box.top;
    const sx = old.width / box.width, sy = old.height / box.height;
    const flight = tiles[i].animate([
      {transformOrigin:'0 0', transform:`translate(${x}px,${y}px) scale(${sx},${sy})`},
      {transformOrigin:'0 0', transform:'none'},
    ], {duration:320, easing:'cubic-bezier(.2,.8,.2,1)'});
    active.add(flight);
    flight.onfinish = () => active.delete(flight);
  });
}
