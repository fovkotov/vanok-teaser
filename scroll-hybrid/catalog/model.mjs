export const types = ['Covers', 'Posters', 'Clothes', 'Letterings', 'Typefaces', 'Logotypes', 'Titles', 'Objects', 'Tools', 'Art-Direction'];
export const desktopColumns = 14;
export const defaults = {
  gap: 12, dense: true,
  patterns: Object.fromEntries(types.map(type => [type,
    type === 'Typefaces' ? [10, 0, 10] :
      ['Logotypes', 'Letterings'].includes(type) ? [2, 6, 4] :
        type === 'Titles' ? [4, 3, 8] : [3, 4, 6]])),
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

export const duplicateWorks = new Map([
  ['figma-1054-20811', 'case-936-1764'],
  ['figma-1054-21115', 'case-948-916'],
  ['figma-1054-25011', 'case-948-916'],
  ['figma-1054-21143', 'case-967-1751'],
  ['figma-1054-24908', 'figma-1054-21021'],
  ['figma-1054-24999', 'figma-1054-21113'],
  ['figma-1054-25002', 'figma-1054-21114'],
]);

export function withoutDuplicates(works) {
  return works.filter(work => !duplicateWorks.has(work.id)).map(work => {
    if (!work.types?.includes('Video')) return work;
    const tags = work.types.filter(tag => tag !== 'Video');
    if (!tags.length) tags.push('Art-Direction');
    return {...work, types: tags, primary: work.primary === 'Video' ? tags[0] : work.primary};
  });
}
