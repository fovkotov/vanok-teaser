import { CASE_COVERS } from '../design/case-covers/cases.js?v=board-previews';
import { KAIK_CLIPS } from '../design/case-covers/kaik-clips.mjs';
import { defaults } from './model.mjs?v=grid-12';

const tags = {
  cover: 'Covers', poster: 'Posters', clothes: 'Clothes', logo: 'Logotypes',
  letterings: 'Letterings', lettering: 'Letterings', typeface: 'Typefaces',
  font: 'Typefaces', titles: 'Titles', objects: 'Objects', vinyl: 'Covers',
};
export async function makeSeed() {
  const cases = CASE_COVERS.map(({slug: id, title}) => ({id, title, indexDescription:''}));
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
      const src = video || asset.dataset.indexSrc || source;
      const work = found.get(src) ?? {
        id: 'case-' + (tile.dataset.nodeId ?? asset.dataset.nodeId).replace(':', '-'),
        title: project.title + ' · ' + kind,
        caseId: project.slug, primary: type || 'Video', types: [],
        status: 'published', media: [{src, preview: asset.dataset.indexPreview || source,
          kind: video ? 'video' : 'image'}],
      };
      work.types = [...new Set([...work.types, ...[type, video && project.slug === 'kaik' && 'Video'].filter(Boolean)])];
      found.set(src, work);
    }
  }
  const extra = await Promise.all(['local.json', 'figma.json'].map(async name => {
    const response = await fetch(new URL(name + '?v=wild-east', import.meta.url));
    if (!response.ok) return [];
    return response.json();
  }));
  const kaikVideos = KAIK_CLIPS.map(({nodeId,src,preview}) => ({
    id: 'case-' + nodeId.replace(':', '-'), title:'', caseId:'kaik', primary:'Video', types:['Video'],
    status:'published', media:[{src, preview, kind:'video'}],
  }));
  return {works: [...found.values(), ...kaikVideos, ...extra.flat()], cases, settings: defaults};
}
