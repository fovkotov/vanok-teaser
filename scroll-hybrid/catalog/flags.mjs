// The public catalog omits upload filenames. Match only the three G8 works.
const flags = [
  'da888d2e-36ca-4070-b637-84670cb705e7',
  'b4783c01-faea-4558-afcc-453b88c2d53d',
  '99d3484f-b795-4651-8a1a-966602aa4150',
];

const amplitude = .054;
const waveHeight = 1 + 2 * amplitude;
export function flagRatio(id, ratio) {
  return flags.includes(id) ? ratio / waveHeight : ratio;
}

export function mountFlag(img, id) {
  const index = flags.indexOf(id);
  if (index < 0) return;
  const flag = document.createElement('g8-flag');
  flag.phase = index * 2;
  flag.image = img;
  img.after(flag);
}

class Flag extends HTMLElement {
  connectedCallback() {
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.motion.addEventListener('change', this.sync);
    this.image.addEventListener('load', this.sync);
    this.observer = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.sync();
    });
    this.observer.observe(this);
  }

  disconnectedCallback() {
    this.observer.disconnect();
    this.motion.removeEventListener('change', this.sync);
    this.image.removeEventListener('load', this.sync);
    this.visible = false;
    this.sync();
  }

  sync = () => {
    cancelAnimationFrame(this.frame);
    if (!this.visible || this.motion.matches || !this.image.naturalWidth) {
      this.removeAttribute('active');
      return;
    }
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d');
      this.append(this.canvas);
    }
    if (this.ctx) this.draw(performance.now());
  };

  draw = now => {
    const img = this.parentElement.querySelector('.index-full-image') || this.image;
    const w = Math.min(1800, img.naturalWidth);
    const height = w * img.naturalHeight / img.naturalWidth;
    const h = Math.ceil(height * waveHeight);
    if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    const stride = Math.ceil(w / 500);
    for (let x = 0; x < w; x += stride) {
      const size = Math.min(stride, w - x);
      const u = (x + size / 2) / w;
      const angle = 17.28 * u - now * .00112 + this.phase;
      const strength = .35 + .65 * u;
      const top = height * amplitude * (1 + strength * Math.sin(angle));
      ctx.drawImage(img, x * img.naturalWidth / w, 0, size * img.naturalWidth / w, img.naturalHeight, x, top, size, height);
      // Opposite slopes of each fold catch light and cast shade.
      const light = Math.cos(angle) * (.26 + .34 * u);
      ctx.fillStyle = light > 0 ? '#fff' : '#000';
      ctx.globalAlpha = Math.abs(light);
      ctx.fillRect(x, top, size, height);
      ctx.globalAlpha = 1;
    }
    this.toggleAttribute('active', true);
    this.frame = requestAnimationFrame(this.draw);
  };
}
if (!customElements.get('g8-flag')) customElements.define('g8-flag', Flag);
