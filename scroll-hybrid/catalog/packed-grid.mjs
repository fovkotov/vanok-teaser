// Both Index and case feeds use the same tracks with different CSS row units.
export function feedColumns(scale, compact) {
  const columns = 28 - Math.floor(scale * 1.5);
  return compact ? Math.max(1, Math.round(columns / 4)) : columns + 2;
}

export function sizeFeedTiles(grid, columns) {
  grid.style.setProperty('--packed-columns', columns);
  const styles = getComputedStyle(grid);
  const width = grid.clientWidth;
  const gap = parseFloat(styles.columnGap);
  const rowHeight = parseFloat(styles.gridAutoRows);
  const roundRows = rowHeight === 1 ? Math.round : Math.ceil;
  const trackWidth = Math.max(1, (width - (columns - 1) * gap) / columns);
  for (const tile of grid.children) {
    const size = Math.min(columns, Number(tile.dataset.feedSpan));
    const ratio = Number(tile.style.getPropertyValue('--media-ratio')) || 1;
    const artWidth = (trackWidth + gap) * size - gap;
    const rows = Math.max(1, roundRows((artWidth / ratio + gap) / rowHeight));
    tile.style.gridColumn = `span ${size}`;
    tile.style.gridRow = `span ${rows}`;
  }
  return width;
}
