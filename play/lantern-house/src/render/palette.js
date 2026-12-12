// Colour and canvas helpers for the lantern house art. Everything is drawn in code.

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = parseInt(full, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mix(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp01(t);
  return `rgb(${Math.round(lerp(a.r, b.r, k))},${Math.round(lerp(a.g, b.g, k))},${Math.round(lerp(a.b, b.b, k))})`;
}

export function glow(ctx, x, y, radius, color, strength = 1) {
  if (radius <= 0) return;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, rgba(color, strength));
  grad.addColorStop(0.45, rgba(color, strength * 0.35));
  grad.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Fit a virtual drawing box into the canvas with a letterbox (contain).
// Returns the transform so hit tests and effects can use the same space.
export function fitTransform(ctx, cssWidth, cssHeight, vw, vh, dpr, barColor = '#07080b', mode = 'contain') {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = barColor;
  ctx.fillRect(0, 0, cssWidth, cssHeight);
  const scale = mode === 'cover'
    ? Math.max(cssWidth / vw, cssHeight / vh)
    : Math.min(cssWidth / vw, cssHeight / vh);
  const ox = (cssWidth - vw * scale) / 2;
  const oy = (cssHeight - vh * scale) / 2;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  return { scale, ox, oy };
}

// A fixed pseudo-noise generator for dust, static and texture. Seeded once, so
// the pattern is the same on every load and on every replay.
export function seeded(seedValue) {
  let state = seedValue >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
