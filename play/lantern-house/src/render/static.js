// Mirror static and flicker. A fixed 12-frame pattern, built once from a fixed
// seed, then cycled. No random numbers at run time.
import { seeded } from './palette.js';

const FRAMES = 12;
const SPECKS = [];
const FLICKER = [0.05, 0.07, 0.04, 0.09, 0.06, 0.11, 0.05, 0.08, 0.06, 0.1, 0.05, 0.07];

(function build() {
  for (let frame = 0; frame < FRAMES; frame += 1) {
    const next = seeded(0x9e3779b9 + frame * 97);
    const specks = [];
    for (let i = 0; i < 150; i += 1) {
      specks.push({ x: next(), y: next(), a: 0.12 + next() * 0.5, s: 0.4 + next() * 1.3 });
    }
    SPECKS.push(specks);
  }
})();

export function drawStatic(ctx, w, h, frameIndex) {
  const frame = ((frameIndex % FRAMES) + FRAMES) % FRAMES;
  const specks = SPECKS[frame];

  ctx.save();
  ctx.fillStyle = `rgba(190, 206, 214, ${FLICKER[frame] * 0.35})`;
  ctx.fillRect(0, 0, w, h);

  for (const speck of specks) {
    ctx.fillStyle = `rgba(210, 226, 232, ${speck.a * 0.22})`;
    ctx.fillRect(speck.x * w, speck.y * h, speck.s, speck.s);
  }

  // one soft band that drifts down the view, still part of the fixed cycle
  const bandY = ((frame / FRAMES) * h) % h;
  const grad = ctx.createLinearGradient(0, bandY - 14, 0, bandY + 14);
  grad.addColorStop(0, 'rgba(180, 200, 210, 0)');
  grad.addColorStop(0.5, 'rgba(180, 200, 210, 0.05)');
  grad.addColorStop(1, 'rgba(180, 200, 210, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, bandY - 14, w, 28);

  // scan lines
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.restore();
}

// The burst when a shadow moves: the same fixed specks, coarse and dense, over a
// pale haze that only ever fades. The brightness never flickers.
export function drawStaticBurst(ctx, w, h, frameIndex, level) {
  if (level <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, level * 1.6);
  ctx.fillStyle = 'rgba(128, 144, 152, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const cell = Math.max(3, h / 90);
  for (let layer = 0; layer < 3; layer += 1) {
    const specks = SPECKS[(((frameIndex + layer * 5) % FRAMES) + FRAMES) % FRAMES];
    ctx.fillStyle = layer === 1 ? 'rgba(10, 14, 18, 0.7)' : 'rgba(226, 238, 244, 0.6)';
    for (const speck of specks) ctx.fillRect(speck.x * w, speck.y * h, cell * (2 + speck.s * 5), cell * 0.9);
  }
  // two torn bands that slide down the view
  for (const start of [0.15, 0.6]) {
    const y = ((start + ((frameIndex % FRAMES) + FRAMES) / FRAMES) % 1) * h;
    ctx.fillStyle = 'rgba(6, 9, 12, 0.6)';
    ctx.fillRect(0, y, w, h * 0.05);
  }
  ctx.restore();
}
