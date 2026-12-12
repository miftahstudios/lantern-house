// Hand-drawn shadow silhouettes. Featureless on purpose: no faces, no eyes, no gore.
// Each figure is drawn in a 100-unit tall space with the ground at y = 0.

function fillFor(rim, alpha) {
  return rim ? 'rgba(126,158,178,0.30)' : `rgba(5,7,11,${alpha})`;
}

function drawTall(ctx, u, opts, rim) {
  const fill = fillFor(rim, opts.alpha == null ? 0.95 : opts.alpha);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-8 * u, 0);
  ctx.lineTo(-10 * u, -18 * u);
  ctx.quadraticCurveTo(-11 * u, -46 * u, -8 * u, -62 * u);
  ctx.quadraticCurveTo(-6 * u, -72 * u, -4.5 * u, -80 * u);
  ctx.lineTo(4.5 * u, -80 * u);
  ctx.quadraticCurveTo(6 * u, -72 * u, 7 * u, -62 * u);
  ctx.quadraticCurveTo(10 * u, -46 * u, 10 * u, -18 * u);
  ctx.lineTo(9 * u, 0);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -87 * u, 4.6 * u, 6.1 * u, 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.1 * u;
  ctx.beginPath();
  ctx.moveTo(-5.5 * u, -72 * u);
  ctx.lineTo(-13 * u, -54 * u);
  ctx.lineTo(-14 * u, -22 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5.5 * u, -72 * u);
  ctx.lineTo(13 * u, -52 * u);
  ctx.lineTo(14 * u, -18 * u);
  ctx.stroke();
}

function drawWide(ctx, u, opts, rim) {
  const fill = fillFor(rim, opts.alpha == null ? 0.95 : opts.alpha);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-26 * u, 0);
  ctx.quadraticCurveTo(-30 * u, -10 * u, -29 * u, -22 * u);
  ctx.quadraticCurveTo(-29 * u, -40 * u, -20 * u, -50 * u);
  ctx.quadraticCurveTo(-10 * u, -58 * u, -6 * u, -64 * u);
  ctx.lineTo(6 * u, -64 * u);
  ctx.quadraticCurveTo(10 * u, -58 * u, 20 * u, -50 * u);
  ctx.quadraticCurveTo(29 * u, -40 * u, 29 * u, -22 * u);
  ctx.quadraticCurveTo(30 * u, -10 * u, 26 * u, 0);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -69 * u, 9 * u, 7.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(-22 * u, -46 * u);
  ctx.quadraticCurveTo(-32 * u, -34 * u, -31 * u, -12 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(22 * u, -46 * u);
  ctx.quadraticCurveTo(32 * u, -34 * u, 31 * u, -12 * u);
  ctx.stroke();
}

function drawVeiled(ctx, u, opts, rim) {
  const fill = fillFor(rim, opts.alpha == null ? 0.96 : opts.alpha);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-17 * u, 0);
  ctx.quadraticCurveTo(-14 * u, -28 * u, -8 * u, -56 * u);
  ctx.quadraticCurveTo(-6.5 * u, -71 * u, -3.4 * u, -84 * u);
  ctx.lineTo(3.4 * u, -84 * u);
  ctx.quadraticCurveTo(6.5 * u, -71 * u, 8 * u, -56 * u);
  ctx.quadraticCurveTo(14 * u, -28 * u, 17 * u, 0);
  ctx.lineTo(11 * u, -4 * u);
  ctx.lineTo(6 * u, -1 * u);
  ctx.lineTo(1 * u, -5 * u);
  ctx.lineTo(-4 * u, -1 * u);
  ctx.lineTo(-9 * u, -5 * u);
  ctx.lineTo(-13 * u, -2 * u);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -88 * u, 4.4 * u, 5.6 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!rim) {
    ctx.strokeStyle = 'rgba(126,158,178,0.16)';
    ctx.lineWidth = 1.1 * u;
    ctx.beginPath();
    ctx.moveTo(-4 * u, -78 * u);
    ctx.quadraticCurveTo(-6 * u, -44 * u, -10 * u, -8 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4 * u, -78 * u);
    ctx.quadraticCurveTo(7 * u, -40 * u, 9 * u, -6 * u);
    ctx.stroke();
  }
}

function drawKeeper(ctx, u, opts, rim) {
  const alpha = opts.alpha == null ? 0.7 : opts.alpha;
  const fill = fillFor(rim, alpha * 0.75);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  // long coat
  ctx.beginPath();
  ctx.moveTo(-10 * u, 0);
  ctx.lineTo(-9 * u, -34 * u);
  ctx.quadraticCurveTo(-8 * u, -46 * u, -5 * u, -52 * u);
  ctx.lineTo(5 * u, -52 * u);
  ctx.quadraticCurveTo(8 * u, -46 * u, 9 * u, -34 * u);
  ctx.lineTo(10 * u, 0);
  ctx.closePath();
  ctx.fill();
  // head and cap
  ctx.beginPath();
  ctx.ellipse(0, -59 * u, 4.4 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-6 * u, -65 * u, 12 * u, 2.4 * u);
  // arms
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.moveTo(-7 * u, -46 * u);
  ctx.lineTo(-10 * u, -24 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(7 * u, -46 * u);
  ctx.lineTo(10 * u, -26 * u);
  ctx.stroke();
}

const SHAPES = { tall: drawTall, wide: drawWide, veiled: drawVeiled, keepers: drawKeeper };

export function drawSilhouette(ctx, id, opts) {
  const height = opts.height;
  if (!height || height <= 0) return;
  const u = height / 100;
  const alpha = opts.alpha == null ? 0.95 : opts.alpha;
  const draw = SHAPES[id] || SHAPES.tall;

  ctx.save();
  ctx.translate(opts.x, opts.groundY);
  ctx.fillStyle = `rgba(0,0,0,${alpha * 0.4})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(-1.2 * u, -0.5 * u);
  draw(ctx, u, { ...opts, alpha }, true);
  ctx.restore();
  draw(ctx, u, { ...opts, alpha }, false);
  ctx.restore();
}
