// Draws the lost-night scare over the whole game: one shadow, from its doorway
// to filling the screen. Black shapes against a cold light, and never a face.
import { glow, lerp } from './palette.js';
import { scarePose } from '../scare.js';

// A fixed wobble, stepped 30 times a second.
const WOBBLE = [
  [1, -0.6], [-0.8, 0.9], [0.5, 1], [-1, -0.4], [0.9, 0.3], [-0.4, -1],
  [0.7, -0.8], [-0.9, 0.5], [0.3, 0.8], [-0.6, -0.7], [1, 0.2], [-0.5, 0.6],
];

// Fixed streaks of wind: height on screen, length, delay.
const GUSTS = Array.from({ length: 16 }, (_, i) => ({
  y: ((i * 37) % 100) / 100,
  length: 0.25 + ((i * 13) % 10) / 28,
  delay: ((i * 7) % 10) / 30,
}));

// The shadows close up. Sizes are in head units: the head is about two units
// tall and its middle is the origin. Each outline is the right-hand side from the
// top of the head down, and is mirrored. No outline has a face inside it.
//   size ... head unit at the peak, as a share of the screen height
//   span ... how far the figure reaches to each side, in head units
//   head ... where the head ends up, as a share of the screen height
//   start .. head unit in the doorway, as a share of the figure's height there
const FIGURES = {
  tall: {
    size: 0.21,
    span: 4.1,
    head: 0.32,
    start: 0.061,
    outline: [
      [0, -1.05], [0.42, -0.95], [0.62, -0.25], [0.5, 0.5], [0.27, 1], [0.21, 1.5], [0.28, 2.1],
      [0.9, 2.5], [1.9, 2.75], [2.15, 3.4], [1.6, 6], [1.4, 10], [1.7, 15],
    ],
    arms: [1, -1],
    low: [[1.9, 3.1], [2.5, 6], [2.3, 9.4]],
    high: [[1.9, 3.1], [3.6, 0.1], [2.95, 1.75]],
    thick: 0.44,
    fingers: { angle: 1.75, spread: 0.3, length: 2.3 },
  },
  wide: {
    size: 0.25,
    span: 4.5,
    head: 0.36,
    start: 0.1,
    outline: [
      [0, -0.85], [0.75, -0.78], [1.12, -0.2], [1.08, 0.35], [1.4, 0.6], [2.2, 0.35], [3.3, 0.6],
      [4.5, 1.6], [5, 3.4], [4.9, 6], [4.3, 9.4],
    ],
    arms: [],
  },
  veiled: {
    size: 0.23,
    span: 4.2,
    head: 0.33,
    start: 0.06,
    outline: [
      [0, -1.35], [0.3, -1.15], [0.78, -0.45], [0.92, 0.45], [1.05, 1.2], [1.6, 2.4], [2.1, 5],
      [2.9, 10], [3.8, 15],
    ],
    arms: [1],
    low: [[1.2, 2.7], [1.9, 4.6], [1.5, 7]],
    high: [[1.2, 2.7], [2.5, 2.9], [2.75, 1.5]],
    thick: 0.5,
    fingers: { angle: -1.3, spread: 0.3, length: 1.8 },
  },
  keepers: {
    size: 0.27,
    span: 3.1,
    head: 0.42,
    start: 0.05,
    outline: [
      [0, -1.42], [0.75, -1.4], [1.08, -1.12], [0.95, -0.72], [1.34, -0.58], [1.28, -0.42], [0.74, -0.4],
      [0.74, 0.1], [0.5, 0.75], [0.62, 0.85], [0.95, 0.8], [0.98, 1.4], [1.9, 1.65], [2.85, 2], [3.1, 2.9],
      [2.9, 6], [2.8, 11],
    ],
    arms: [],
  },
};

// Grows the way something rushing closer grows: slowly, then all at once.
function grow(from, to, k) {
  return from * (to / from) ** k;
}

// Where the figure is: head position, head unit, side stretch and lean.
function placeFigure(id, pose, door, w, h) {
  const figure = FIGURES[id];
  const k = id === 'keepers' ? 1 : pose.reach;
  // A narrow screen gets a smaller figure, a wide one a broader figure.
  const peak = Math.min(figure.size * h, ((w / 2) * 1.3) / figure.span);
  const r = grow(door.height * figure.start, peak, k) * (1 + 0.16 * pose.press);
  const fill = w / 2 / (figure.span * peak);
  const at = { k, r, stretch: lerp(1, Math.max(1, Math.min(1.45, fill)), k), x: lerp(door.x, w / 2, k), y: lerp(door.headY, figure.head * h, k), lean: 0 };
  if (id === 'tall') {
    // Drops in from above its own side of the room.
    at.x = lerp(door.x, w * 0.485, k);
    at.y -= h * 0.3 * Math.sin(Math.PI * k);
    at.lean = lerp(-0.16, 0.05, k);
  }
  if (id === 'veiled') {
    // A flat-out run from the west, leaning into it.
    at.x = lerp(door.x - w * 0.14, w * 0.53, k);
    at.lean = lerp(0.36, 0.14, k);
  }
  return at;
}

function outlinePath(ctx, points) {
  const right = points;
  const left = [...points].reverse().map(([x, y]) => [-x, y]);
  const all = [...right, ...left];
  ctx.beginPath();
  ctx.moveTo(all[0][0], all[0][1]);
  for (let i = 1; i < all.length - 1; i += 1) {
    const [x, y] = all[i];
    const [nx, ny] = all[i + 1];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();
}

function drawArm(ctx, figure, dir, raise) {
  const [from, elbow, wrist] = figure.low.map(([x, y], i) => [
    dir * lerp(x, figure.high[i][0], raise),
    lerp(y, figure.high[i][1], raise),
  ]);
  const { thick, fingers } = figure;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = thick;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...elbow);
  ctx.stroke();
  ctx.lineWidth = thick * 0.78;
  ctx.beginPath();
  ctx.moveTo(...elbow);
  ctx.lineTo(...wrist);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(...wrist, thick * 0.55, 0, Math.PI * 2);
  ctx.fill();
  // five long fingers, each bent once and ending in a point
  for (let i = -2; i <= 2; i += 1) {
    const angle = lerp(Math.PI / 2, fingers.angle, raise) + i * fingers.spread;
    const a = dir > 0 ? angle : Math.PI - angle;
    const length = fingers.length * (1 - Math.abs(i) * 0.12);
    const bend = a + dir * 0.35;
    const knee = [wrist[0] + Math.cos(a) * length * 0.5, wrist[1] + Math.sin(a) * length * 0.5];
    const tip = [knee[0] + Math.cos(bend) * length * 0.55, knee[1] + Math.sin(bend) * length * 0.55];
    const nx = -Math.sin(a) * thick * 0.26;
    const ny = Math.cos(a) * thick * 0.26;
    ctx.beginPath();
    ctx.moveTo(wrist[0] + nx, wrist[1] + ny);
    ctx.lineTo(knee[0] + nx * 0.8, knee[1] + ny * 0.8);
    ctx.lineTo(...tip);
    ctx.lineTo(knee[0] - nx * 0.8, knee[1] - ny * 0.8);
    ctx.lineTo(wrist[0] - nx, wrist[1] - ny);
    ctx.closePath();
    ctx.fill();
  }
}

function paintFigure(ctx, id, at, color, dx = 0, dy = 0, arms = FIGURES[id].arms) {
  const figure = FIGURES[id];
  ctx.save();
  ctx.translate(at.x + dx, at.y + dy);
  ctx.rotate(at.lean);
  ctx.scale(at.r * at.stretch, at.r);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  outlinePath(ctx, figure.outline);
  ctx.fill();
  const raise = Math.max(0, Math.min(1, (at.k - 0.3) / 0.6));
  for (const dir of arms) drawArm(ctx, figure, dir, raise);
  ctx.restore();
}

// A thin cold edge first, then the black shape over it.
function drawFigure(ctx, id, at, h, alpha) {
  const edge = Math.max(1, h * 0.0035);
  ctx.globalAlpha = alpha;
  paintFigure(ctx, id, at, 'rgb(104, 134, 152)', -edge, -edge * 0.6);
  paintFigure(ctx, id, at, 'rgb(78, 104, 122)', edge, -edge * 0.4);
  paintFigure(ctx, id, at, 'rgb(2, 3, 5)');
  ctx.globalAlpha = 1;
}

export function drawScare(ctx, w, h, dpr, scare, doors) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const pose = scarePose(scare);
  if (pose.phase === 'black') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  ctx.fillStyle = `rgba(2, 4, 7, ${0.86 * (1 - pose.lamps)})`;
  ctx.fillRect(0, 0, w, h);
  if (pose.phase === 'lead') return;

  const { shadow: id } = scare;
  const door = doors[scare.side];
  const at = placeFigure(id, pose, door, w, h);
  if (pose.shake > 0) {
    const [dx, dy] = WOBBLE[Math.floor(scare.t * 30) % WOBBLE.length];
    const size = h * 0.016 * pose.shake;
    ctx.translate(dx * size, dy * size);
  }

  // The Keeper's Shadow is simply there. Reduced lets it fade in instead.
  const shown = id === 'keepers' && scare.mode === 'reduced' ? pose.reach : 1;

  // cold light behind it, so the shape reads against the dark
  glow(ctx, at.x, at.y + at.r, grow(door.height, Math.max(w, h) * 0.7, at.k), '#a9cfe2', 0.75 * shown);
  drawGusts(ctx, scare, w, h, pose.reach, id === 'veiled' ? 1 : 0.45);

  if (id === 'veiled') {
    // the run itself, smeared out behind it
    ctx.globalAlpha = 0.07;
    for (let i = 30; i >= 1; i -= 1) paintFigure(ctx, id, at, 'rgb(2, 3, 5)', -w * 0.016 * i, h * 0.001 * i, []);
    ctx.globalAlpha = 1;
  }
  drawFigure(ctx, id, at, h, shown);
}

// The draught that takes the lamps, blowing in from the doorway.
function drawGusts(ctx, scare, w, h, k, strength) {
  const dir = scare.side === 'west' ? 1 : -1;
  ctx.lineCap = 'round';
  for (const gust of GUSTS) {
    const run = k * 1.5 - gust.delay;
    if (run <= 0 || run >= 1.3) continue;
    const head = dir > 0 ? run * w : w - run * w;
    const tail = head - dir * gust.length * w;
    const y = gust.y * h;
    const line = ctx.createLinearGradient(tail, 0, head, 0);
    line.addColorStop(0, 'rgba(170, 205, 222, 0)');
    line.addColorStop(1, `rgba(170, 205, 222, ${0.4 * strength})`);
    ctx.strokeStyle = line;
    ctx.lineWidth = Math.max(1, h * 0.004);
    ctx.beginPath();
    ctx.moveTo(tail, y);
    ctx.lineTo(head, y - h * 0.01);
    ctx.stroke();
  }
}
