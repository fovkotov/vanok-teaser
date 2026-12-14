// The mobile intro only needs its wordmark. The desktop also stages the first case.
export async function loadPortfolioMedia(introImages, cover, report) {
  const images = new Map();
  for (const image of [...introImages, ...(cover?.querySelectorAll('img') ?? [])]) {
    const src = image.dataset.src || image.getAttribute('src');
    if (src) images.set(src, image);
  }
  for (const video of cover?.querySelectorAll('video[poster]') ?? []) {
    images.set(video.getAttribute('poster'), null);
  }

  const jobs = [...images].map(([src, target]) => async () => {
    const image = target || new Image();
    if (!target || image.dataset.src) {
      image.src = src;
      delete image.dataset.src;
    }
    await image.decode();
  });
  const total = jobs.length;
  let done = 0;
  report(0, total);
  await Promise.all(jobs.map(async load => {
    await load();
    report(++done, total);
  }));
}
