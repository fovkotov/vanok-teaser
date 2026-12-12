export const types = ['Covers', 'Posters', 'Clothes', 'Logotypes', 'Letterings', 'Typefaces', 'Titles', 'Video', 'Objects'];
export const desktopColumns = 18;
export const defaults = {
  gap: 12, dense: true,
  patterns: Object.fromEntries(types.map(type => [type,
    type === 'Typefaces' ? [10, 0, 10] :
      ['Logotypes', 'Letterings'].includes(type) ? [2, 6, 4] :
        ['Titles', 'Video'].includes(type) ? [4, 3, 8] : [3, 4, 6]])),
};
export function plan(items, settings, columns) {
  const counts = new Map();
  return items.map(item => {
    const [base, interval, large] = settings.patterns[item.primary] ?? defaults.patterns[item.primary];
    const count = counts.get(item.primary) ?? 0;
    const accent = interval > 0 && count === interval;
    counts.set(item.primary, accent ? 0 : count + 1);
    return { item, span: Math.min(columns, item.span || (accent ? large : base)) };
  });
}
