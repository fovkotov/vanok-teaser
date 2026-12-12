export const KAIK_CLIPS = Array.from({length: 6}, (_, i) => {
  const name = `clip-0${i + 1}`;
  return {
    nodeId: `kaik:${name}`,
    src: `design/case-covers/preview-assets/kaik/${name}.mp4`,
    preview: `design/case-covers/current/kaik/${name}.webp`,
  };
});
