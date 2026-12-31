export const localRenderer = ['localhost','127.0.0.1'].includes(location.hostname) && location.port === '8795';
import {localNames} from './kaik-specimens/local-names.mjs';

const faces = new Map();
const measure = document.createElement('canvas').getContext('2d');
export function localFace(id, index) {
  const name = localNames[id]?.[index];
  if (!name) return Promise.resolve(null);
  if (!faces.has(name)) {
    const face = new FontFace('Sample-' + id + '-' + index, 'local(' + JSON.stringify(name) + ')');
    faces.set(name, face.load().then(() => {
      document.fonts.add(face);
      return face.family;
    }).catch(() => null));
  }
  return faces.get(name);
}

export function fitSample(node, face) {
  const text = node.value || node.textContent || 'Aa';
  const w = node.clientWidth, h = node.clientHeight;
  if (!w || !h) return;
  measure.font = '100px "' + face + '"';
  const m = measure.measureText(text);
  const width = Math.max(m.width,m.actualBoundingBoxRight) + Math.max(0,m.actualBoundingBoxLeft);
  // Inputs center the font's line box, not the ink. Leave room on both
  // sides of that center, including accents and descenders.
  const baseline = ((m.fontBoundingBoxAscent ?? 85) - (m.fontBoundingBoxDescent ?? 20)) / 2;
  const height = Math.max(2 * (m.actualBoundingBoxAscent - baseline),
    2 * (m.actualBoundingBoxDescent + baseline), 65);
  node.style.fontFamily = '"' + face + '"';
  node.style.fontSize = Math.max(1,Math.min((w-4)/width,h*.92/height)*100) + 'px';
}
