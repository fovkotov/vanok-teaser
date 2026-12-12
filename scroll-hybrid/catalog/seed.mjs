import { CASE_COVERS } from '../design/case-covers/cases.js?v=index-video';
import { defaults } from './model.mjs?v=grid-12';

const tags = {
  cover: 'Covers', poster: 'Posters', clothes: 'Clothes', logo: 'Logotypes',
  letterings: 'Letterings', lettering: 'Letterings', typeface: 'Typefaces',
  font: 'Typefaces', titles: 'Titles', objects: 'Objects', vinyl: 'Objects',
};
export async function makeSeed() {
  const cases = CASE_COVERS.map(({slug: id, title, caption}) => {
    const node = document.createElement('template');
    node.innerHTML = caption;
    return {id, title, description: node.content.textContent};
  });
  const found = new Map();
  for (const project of CASE_COVERS) {
    const node = document.createElement('template');
    node.innerHTML = project.html;
    for (const tile of node.content.querySelectorAll('[data-work-kind]')) {
      const asset = tile.matches('[data-preview]') ? tile : tile.querySelector('[data-preview]');
      if (!asset) continue;
      const kind = tile.dataset.workKind;
      const label = kind.toLowerCase();
      const source = asset.dataset.preview.split('?')[0];
      const type = tags[label] ?? (label.includes('poster') ? 'Posters' :
        label === 'merch' ? 'Clothes' : null);
      const video = asset.dataset.previewVideo?.split('?')[0];
      if (!type && !video) continue;
      const src = video || source;
      const work = found.get(src) ?? {
        id: 'case-' + (tile.dataset.nodeId ?? asset.dataset.nodeId).replace(':', '-'),
        title: project.title + ' · ' + kind,
        caseId: project.slug, primary: type || 'Video', types: [],
        status: 'published', media: [{src, preview: source,
          kind: video ? 'video' : 'image'}],
      };
      work.types = [...new Set([...work.types, ...[type, video && 'Video'].filter(Boolean)])];
      found.set(src, work);
    }
  }
  const extra = await Promise.all(['local.json', 'figma.json'].map(async name => {
    const response = await fetch(new URL(name, import.meta.url));
    if (!response.ok) return [];
    return response.json();
  }));
  return {works: [...found.values(), ...extra.flat()], cases, settings: defaults};
}
