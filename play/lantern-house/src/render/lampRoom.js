// The lamp room: the only view the keeper ever has. 1000 x 600 virtual space.
// Everything is drawn with canvas paths and gradients.
import { drawSilhouette } from './silhouettes.js';
import { glow, rgba, roundRect, clamp01, fitTransform, seeded, mix } from './palette.js';
import { doorwayShadowVisible, oilPercent } from '../engine.js';

export const ROOM_W = 1000;
export const ROOM_H = 600;

const DOOR = { y: 150, w: 200, h: 320 };
const WEST_X = 52;
const EAST_X = ROOM_W - WEST_X - DOOR.w;

// The middle of each doorway, for anything drawn over the room.
export function doorwaySpot(side) {
  return { x: (side === 'west' ? WEST_X : EAST_X) + DOOR.w / 2, top: DOOR.y, height: DOOR.h };
}

const WINDOW = { x: 386, y: 78, w: 228, h: 208 };
const LIGHTNING_AT = [38, 96, 167, 228, 309, 376, 421];

const MOTES = (() => {
  const next = seeded(0x2b7c91);
  return Array.from({ length: 60 }, () => ({ x: next(), y: next(), s: 1 + next() * 2, sp: 0.2 + next() * 0.5 }));
})();

function lightning(time) {
  for (const at of LIGHTNING_AT) {
    const d = time - at;
    if (d >= 0 && d < 0.55) return Math.max(0, 1 - d / 0.55) * (d < 0.16 ? 1 : 0.55);
  }
  return 0;
}

function drawWalls(ctx, view) {
  const wall = ctx.createLinearGradient(0, 0, 0, 470);
  wall.addColorStop(0, '#100c09');
  wall.addColorStop(0.45, '#231a12');
  wall.addColorStop(1, '#2f2216');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, ROOM_W, 470);

  // vertical boards with a little uneven warmth
  for (let x = 0; x < ROOM_W; x += 62) {
    const shade = 0.03 + ((x / 62) % 3) * 0.012;
    ctx.fillStyle = rgba('#f0c58a', shade);
    ctx.fillRect(x + 2, 0, 58, 470);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, 0, 2, 470);
  }

  // beams
  ctx.fillStyle = '#191009';
  ctx.fillRect(0, 0, ROOM_W, 30);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 30, ROOM_W, 8);
  ctx.fillStyle = '#1d1409';
  ctx.fillRect(0, 120, ROOM_W, 14);
  ctx.fillStyle = 'rgba(255,198,130,0.05)';
  ctx.fillRect(0, 134, ROOM_W, 2);

  // side wall pillars framing the room
  const pillar = ctx.createLinearGradient(0, 0, 34, 0);
  pillar.addColorStop(0, '#0c0907');
  pillar.addColorStop(1, '#1a120c');
  ctx.fillStyle = pillar;
  ctx.fillRect(0, 0, 34, 470);
  ctx.save();
  ctx.translate(ROOM_W, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = pillar;
  ctx.fillRect(0, 0, 34, 470);
  ctx.restore();

  // floor
  const floor = ctx.createLinearGradient(0, 470, 0, ROOM_H);
  floor.addColorStop(0, '#2a1c11');
  floor.addColorStop(0.35, '#1e140d');
  floor.addColorStop(1, '#0c0805');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 470, ROOM_W, ROOM_H - 470);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 470, ROOM_W, 4);

  // floor boards toward the viewer
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 1.4;
  for (let i = -6; i <= 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(500 + i * 34, 474);
    ctx.lineTo(500 + i * 118, ROOM_H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,190,120,0.045)';
  for (let y = 500; y < ROOM_H; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ROOM_W, y);
    ctx.stroke();
  }
}

function drawWindow(ctx, view) {
  const { x, y, w, h } = WINDOW;
  const dawn = view.dawn;
  const powerOut = view.world.powerOut;
  const flash = lightning(view.time);

  // frame
  ctx.fillStyle = '#150e08';
  ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
  ctx.fillStyle = '#2b1d11';
  ctx.fillRect(x - 9, y - 9, w + 18, h + 18);

  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  if (dawn > 0) {
    sky.addColorStop(0, mix('#0c1622', '#f6b96a', dawn * 0.95));
    sky.addColorStop(0.55, mix('#121f2c', '#ffcf8c', dawn * 0.9));
    sky.addColorStop(1, mix('#16222c', '#ffd9a0', dawn * 0.8));
  } else {
    sky.addColorStop(0, '#080f1a');
    sky.addColorStop(0.6, '#0e1a26');
    sky.addColorStop(1, '#152333');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // a soft bank of cloud along the top of the sky
  const cloudBand = ctx.createLinearGradient(0, y, 0, y + h * 0.45);
  cloudBand.addColorStop(0, dawn > 0 ? 'rgba(255, 214, 150, 0.22)' : 'rgba(130, 160, 180, 0.12)');
  cloudBand.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = cloudBand;
  ctx.fillRect(x, y, w, h * 0.45);

  if (flash > 0) {
    ctx.fillStyle = `rgba(190, 215, 240, ${0.5 * flash})`;
    ctx.fillRect(x, y, w, h);
  }

  // rain, a fixed pattern moving with the clock
  ctx.strokeStyle = dawn > 0 ? 'rgba(255,240,210,0.25)' : 'rgba(180,205,225,0.22)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 34; i += 1) {
    const rx = x + ((i * 47 + view.time * 70) % (w + 30)) - 15;
    const ry = y + ((i * 83 + view.time * 260) % (h + 30)) - 15;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 3, ry + 12);
    ctx.stroke();
  }

  // mullions
  ctx.fillStyle = '#1a110a';
  ctx.fillRect(x + w / 2 - 3, y, 6, h);
  ctx.fillRect(x, y + h / 2 - 3, w, 6);
  ctx.fillStyle = 'rgba(255,200,140,0.06)';
  ctx.fillRect(x + w / 2 - 4, y, 1, h);

  // low sill
  ctx.fillStyle = '#20150c';
  ctx.fillRect(x - 24, y + h + 9, w + 48, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(x - 24, y + h + 23, w + 48, 5);

  if (dawn > 0) glow(ctx, x + w / 2, y + h * 0.6, w * 1.15, '#ffb96a', 0.32 * dawn);
  if (flash > 0) glow(ctx, x + w / 2, y + h / 2, w, '#a9c8e6', 0.3 * flash * (powerOut ? 1 : 0.5));
}

function drawLantern(ctx, x, yTop, size, litStrength, time) {
  const flick = 0.9 + 0.1 * Math.sin(time * 2.2 + x * 0.01) + 0.04 * Math.sin(time * 6.1);
  const bodyH = size * 1.25;

  // glow first
  if (litStrength > 0.02) {
    glow(ctx, x, yTop + bodyH * 0.45, size * 5.6, '#ffb45e', 0.4 * litStrength * flick);
  }

  // metal cap
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.moveTo(x - size * 0.58, yTop + 4);
  ctx.lineTo(x + size * 0.58, yTop + 4);
  ctx.lineTo(x + size * 0.36, yTop - 12);
  ctx.lineTo(x - size * 0.36, yTop - 12);
  ctx.closePath();
  ctx.fill();

  // glass body
  const body = ctx.createLinearGradient(x - size / 2, yTop, x + size / 2, yTop + bodyH);
  if (litStrength > 0.02) {
    body.addColorStop(0, `rgba(255,225,170,${0.55 * litStrength})`);
    body.addColorStop(0.5, `rgba(255,190,110,${0.8 * litStrength})`);
    body.addColorStop(1, `rgba(200,120,50,${0.5 * litStrength})`);
  } else {
    body.addColorStop(0, 'rgba(60,74,84,0.30)');
    body.addColorStop(1, 'rgba(20,26,32,0.5)');
  }
  ctx.fillStyle = body;
  roundRect(ctx, x - size / 2, yTop + 4, size, bodyH, 6);
  ctx.fill();

  // flame
  if (litStrength > 0.05) {
    ctx.fillStyle = `rgba(255,248,222,${0.85 * litStrength * flick})`;
    ctx.beginPath();
    ctx.ellipse(x, yTop + bodyH * 0.62, size * 0.1, size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // frame struts
  ctx.strokeStyle = 'rgba(28,20,12,0.95)';
  ctx.lineWidth = 2.4;
  roundRect(ctx, x - size / 2, yTop + 4, size, bodyH, 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, yTop + 4);
  ctx.lineTo(x, yTop + bodyH + 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - size / 2, yTop + bodyH * 0.45);
  ctx.lineTo(x + size / 2, yTop + bodyH * 0.45);
  ctx.stroke();

  // base plate
  ctx.fillStyle = '#2b1e12';
  ctx.fillRect(x - size * 0.42, yTop + bodyH + 4, size * 0.84, 8);

  // chain and hook above the cap, drawn last so the glow does not hide it
  ctx.strokeStyle = '#241a11';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, yTop - 46);
  ctx.lineTo(x, yTop - 4);
  ctx.stroke();
  ctx.fillStyle = '#2d2117';
  ctx.beginPath();
  ctx.arc(x, yTop - 48, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 150, 0.12)';
  ctx.fillRect(x - 1, yTop - 46, 2, 40);
}

function drawDoorInterior(ctx, x, y, w, h, coldLight) {
  const inner = ctx.createLinearGradient(0, y, 0, y + h);
  inner.addColorStop(0, '#04060a');
  inner.addColorStop(0.5, '#0a1219');
  inner.addColorStop(1, '#0d161d');
  ctx.fillStyle = inner;
  ctx.fillRect(x, y, w, h);

  // a cold passage beyond the threshold, kept soft so the doorway reads as depth
  const backX = x + w * 0.24;
  const backW = w * 0.52;
  ctx.fillStyle = rgba('#7e9db0', 0.04 + coldLight * 0.05);
  ctx.fillRect(backX, y + h * 0.22, backW, h * 0.54);
  ctx.fillStyle = rgba('#8fb6c8', 0.04 + coldLight * 0.04);
  ctx.fillRect(x, y + h * 0.76, w, h * 0.24);
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(x, y, w * 0.12, h);
  ctx.fillRect(x + w * 0.88, y, w * 0.12, h);
  // faint cold glow on the threshold
  glow(ctx, x + w / 2, y + h * 0.86, w * 0.7, '#8fb6c8', 0.04 + coldLight * 0.04);
}

function drawDoorFrame(ctx, x, y, w, h) {
  // casing ring around the opening, never over it
  ctx.fillStyle = '#2b1b0e';
  ctx.fillRect(x - 30, y - 30, w + 60, 30);
  ctx.fillRect(x - 30, y, 30, h);
  ctx.fillRect(x + w, y, 30, h);
  ctx.fillStyle = '#4a3119';
  ctx.fillRect(x - 22, y - 22, w + 44, 22);
  ctx.fillRect(x - 22, y, 22, h);
  ctx.fillRect(x + w, y, 22, h);
  ctx.fillStyle = '#6a4a28';
  ctx.fillRect(x - 22, y - 22, w + 44, 5);
  ctx.fillRect(x - 22, y - 22, 5, h + 22);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x - 22, y + h - 70, 5, 70);

  // threshold board
  ctx.fillStyle = '#3c2713';
  ctx.fillRect(x - 30, y + h, w + 60, 14);
  ctx.fillStyle = 'rgba(255,200,140,0.18)';
  ctx.fillRect(x - 30, y + h, w + 60, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 30, y + h + 12, w + 60, 4);
}

function drawDoorJamb(ctx, x, y, w, h) {
  ctx.strokeStyle = '#150e08';
  ctx.lineWidth = 9;
  ctx.strokeRect(x - 4.5, y - 4.5, w + 9, h + 9);
  ctx.strokeStyle = 'rgba(255, 196, 130, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
}

function drawShutter(ctx, x, y, w, h, closedAmount) {
  if (closedAmount <= 0.001) return;
  const panelY = y - (1 - closedAmount) * h;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const panel = ctx.createLinearGradient(x, panelY, x + w, panelY);
  panel.addColorStop(0, '#2a1c11');
  panel.addColorStop(0.4, '#3b2818');
  panel.addColorStop(1, '#241810');
  ctx.fillStyle = panel;
  ctx.fillRect(x, panelY, w, h);

  // slats
  for (let i = 0; i < 8; i += 1) {
    const sy = panelY + 24 + i * 40;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(x + 6, sy, w - 12, 5);
    ctx.fillStyle = 'rgba(255,206,150,0.05)';
    ctx.fillRect(x + 6, sy + 5, w - 12, 2);
  }
  // stiles and iron straps
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x + 5, panelY, 12, h);
  ctx.fillRect(x + w - 17, panelY, 12, h);
  ctx.fillStyle = '#4b3a28';
  ctx.fillRect(x + 12, panelY + 34, w - 24, 9);
  ctx.fillRect(x + 12, panelY + h - 44, w - 24, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x + 12, panelY + 43, w - 24, 3);
  ctx.fillRect(x + 12, panelY + h - 35, w - 24, 3);
  // handle bar
  ctx.fillStyle = '#c9a05f';
  roundRect(ctx, x + w / 2 - 26, panelY + h - 96, 52, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#8d6a38';
  ctx.fillRect(x + w / 2 - 4, panelY + h - 96, 8, 8);

  // small barred window, the only way to see the blind spot when shut
  const wx = x + w / 2 - 46;
  const wy = panelY + 116;
  const ww = 92;
  const wh = 104;
  ctx.fillStyle = '#04070a';
  roundRect(ctx, wx, wy, ww, wh, 8);
  ctx.fill();
  ctx.strokeStyle = '#1b120b';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.restore();
  return { wx, wy, ww, wh };
}

function drawWindowSeam(ctx, x, y, w, h) {
  // thin warm seam around a shut door
  ctx.strokeStyle = 'rgba(255,196,130,0.22)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
}

function drawDoor(ctx, view, side) {
  const west = side === 'west';
  const x = west ? WEST_X : EAST_X;
  const { y, w, h } = DOOR;
  const closed = view.door[side];
  const lampLit = clamp01(view.lamp[side]);
  const shadowId = doorwayShadowVisible(view.world, side);
  const interiorX = x;
  const lit = !view.world.powerOut && view.lost < 0.4 && view.lamps > 0;

  drawDoorFrame(ctx, x, y, w, h);
  drawDoorInterior(ctx, interiorX, y, w, h, lit ? 1 : 0.2);

  // when the door is open, the shutter is up and its metal lip shows at the top
  if (closed < 0.06) {
    ctx.fillStyle = '#1c120a';
    ctx.fillRect(interiorX, y, w, 14);
    ctx.fillStyle = '#4a3520';
    ctx.fillRect(interiorX, y + 13, w, 3);
    ctx.fillStyle = 'rgba(255, 210, 150, 0.1)';
    ctx.fillRect(interiorX, y + 12, w, 1);
  }

  // shadow standing in an open doorway
  if (shadowId && closed < 0.5) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(interiorX, y, w, h);
    ctx.clip();
    drawSilhouette(ctx, shadowId, {
      x: interiorX + w / 2,
      groundY: y + h - 4,
      height: h * 0.74,
      alpha: 0.96,
    });
    ctx.restore();
  }

  const windowRect = drawShutter(ctx, interiorX, y, w, h, closed);
  if (closed > 0.55) drawWindowSeam(ctx, interiorX, y, w, h);

  // through the shuttered window, the door lamp can show the blind spot
  if (windowRect && closed > 0.55) {
    const { wx, wy, ww, wh } = windowRect;
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, wx, wy, ww, wh, 8);
    ctx.clip();
    const warm = 0.1 + lampLit * 0.9;
    ctx.fillStyle = `rgba(40, 30, 20, ${0.5 + lampLit * 0.3})`;
    ctx.fillRect(wx, wy, ww, wh);
    if (lampLit > 0.15) {
      glow(ctx, wx + ww * 0.5, wy + wh * 0.7, ww * 1.4, '#ffc074', 0.5 * lampLit);
    }
    if (shadowId) {
      drawSilhouette(ctx, shadowId, {
        x: wx + ww / 2,
        groundY: wy + wh + 26,
        height: wh * 1.55,
        alpha: 0.9 * (0.35 + lampLit * 0.65),
      });
    }
    // bars
    ctx.fillStyle = 'rgba(16, 12, 8, 0.9)';
    ctx.fillRect(wx + ww / 2 - 3, wy, 6, wh);
    ctx.fillRect(wx, wy + wh / 2 - 3, ww, 6);
    ctx.fillStyle = `rgba(255, 196, 130, ${0.06 * lampLit})`;
    ctx.fillRect(wx, wy, ww, 3);
    ctx.restore();
    ctx.strokeStyle = `rgba(240, 196, 130, ${0.14 + warm * 0.2})`;
    ctx.lineWidth = 2;
    roundRect(ctx, wx, wy, ww, wh, 8);
    ctx.stroke();
  }

  drawDoorJamb(ctx, x, y, w, h);

  // door lamp fixture, and its flash
  const lampX = west ? x + w + 34 : x - 34;
  const lampY = y + 132;
  if (lampLit > 0.02 && lit) {
    glow(ctx, lampX, lampY + 18, 190, '#ffce8a', 0.42 * lampLit);
    // light spilling across the doorway
    const spread = ctx.createLinearGradient(lampX, lampY, lampX + (west ? -1 : 1) * 150, y + h * 0.7);
    spread.addColorStop(0, rgba('#ffd79a', 0.22 * lampLit));
    spread.addColorStop(1, rgba('#ffd79a', 0));
    ctx.fillStyle = spread;
    ctx.beginPath();
    ctx.moveTo(lampX, lampY);
    ctx.lineTo(lampX + (west ? -1 : 1) * 190, y + 30);
    ctx.lineTo(lampX + (west ? -1 : 1) * 190, y + h + 20);
    ctx.closePath();
    ctx.fill();
    if (closed < 0.5 && shadowId) {
      glow(ctx, x + w / 2, y + h * 0.55, 150, '#ffd79a', 0.12 * lampLit);
    }
    glow(ctx, x + w / 2, y + h + 22, 130, '#ffc074', 0.14 * lampLit);
  }

  // wall plate and bracket
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(lampX - 13, lampY - 22, 26, 9);
  ctx.fillStyle = '#2f2012';
  ctx.fillRect(lampX - 5, lampY - 14, 10, 12);
  // small glass lantern
  const glass = ctx.createLinearGradient(lampX - 12, lampY, lampX + 12, lampY + 34);
  if (lit && lampLit > 0.02) {
    glass.addColorStop(0, `rgba(255, 230, 178, ${0.55 + 0.35 * lampLit})`);
    glass.addColorStop(1, `rgba(255, 176, 96, ${0.4 + 0.4 * lampLit})`);
  } else {
    glass.addColorStop(0, 'rgba(120, 132, 138, 0.22)');
    glass.addColorStop(1, 'rgba(40, 48, 54, 0.4)');
  }
  ctx.fillStyle = glass;
  roundRect(ctx, lampX - 12, lampY, 24, 34, 5);
  ctx.fill();
  ctx.strokeStyle = '#2a1c10';
  ctx.lineWidth = 2.5;
  roundRect(ctx, lampX - 12, lampY, 24, 34, 5);
  ctx.stroke();
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(lampX - 14, lampY - 3, 28, 5);
  ctx.fillRect(lampX - 12, lampY + 32, 24, 5);

  // side pillar shadow
  const shade = ctx.createLinearGradient(west ? 0 : ROOM_W, 0, west ? x - 26 : x + w + 26, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.55)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(west ? 0 : ROOM_W - 30, 0, 30, 470);
}

function drawFlask(ctx, view) {
  const cx = 500;
  const baseY = 566;
  const level = clamp01(oilPercent(view.world) / 100);
  const flaskH = 96;
  const flaskW = 54;
  const topY = baseY - flaskH;

  // stool
  ctx.fillStyle = '#241709';
  roundRect(ctx, cx - 64, baseY, 128, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#1b1108';
  ctx.fillRect(cx - 48, baseY + 14, 12, 24);
  ctx.fillRect(cx + 36, baseY + 14, 12, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(cx - 64, baseY + 12, 128, 5);

  // glass body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 12, topY);
  ctx.lineTo(cx + 12, topY);
  ctx.lineTo(cx + 14, topY + 16);
  ctx.quadraticCurveTo(cx + flaskW / 2, topY + 30, cx + flaskW / 2, topY + 52);
  ctx.lineTo(cx + flaskW / 2 - 4, baseY - 8);
  ctx.quadraticCurveTo(cx + flaskW / 2 - 6, baseY - 2, cx + flaskW / 2 - 14, baseY - 2);
  ctx.lineTo(cx - flaskW / 2 + 14, baseY - 2);
  ctx.quadraticCurveTo(cx - flaskW / 2 + 6, baseY - 2, cx - flaskW / 2 + 4, baseY - 8);
  ctx.lineTo(cx - flaskW / 2, topY + 52);
  ctx.quadraticCurveTo(cx - flaskW / 2, topY + 30, cx - 14, topY + 16);
  ctx.closePath();
  ctx.clip();

  // oil
  const oilTop = baseY - 6 - (baseY - 6 - (topY + 34)) * level;
  ctx.fillStyle = 'rgba(20, 16, 12, 0.85)';
  ctx.fillRect(cx - flaskW, topY, flaskW * 2, flaskH + 10);
  const oilGrad = ctx.createLinearGradient(0, oilTop, 0, baseY);
  oilGrad.addColorStop(0, 'rgba(255, 196, 96, 0.95)');
  oilGrad.addColorStop(1, 'rgba(176, 104, 32, 0.95)');
  ctx.fillStyle = oilGrad;
  ctx.fillRect(cx - flaskW, oilTop, flaskW * 2, baseY - oilTop);
  ctx.fillStyle = 'rgba(255, 232, 180, 0.5)';
  ctx.fillRect(cx - flaskW, oilTop, flaskW * 2, 2);
  if (level > 0.02) glow(ctx, cx, baseY - 22, 70, '#ffb45e', 0.18 + level * 0.12);

  // glass highlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(cx - 20, topY + 22, 7, flaskH - 40);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(cx + 12, topY + 34, 4, flaskH - 60);
  ctx.restore();

  // glass outline and neck cork
  ctx.strokeStyle = 'rgba(230, 214, 190, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 12, topY);
  ctx.lineTo(cx - 14, topY + 16);
  ctx.quadraticCurveTo(cx - flaskW / 2, topY + 30, cx - flaskW / 2, topY + 52);
  ctx.lineTo(cx - flaskW / 2 + 4, baseY - 8);
  ctx.moveTo(cx + 12, topY);
  ctx.lineTo(cx + 14, topY + 16);
  ctx.quadraticCurveTo(cx + flaskW / 2, topY + 30, cx + flaskW / 2, topY + 52);
  ctx.lineTo(cx + flaskW / 2 - 4, baseY - 8);
  ctx.stroke();
  ctx.fillStyle = '#4a3420';
  ctx.fillRect(cx - 13, topY - 10, 26, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(cx - 13, topY - 2, 26, 3);
}

function drawMotes(ctx, time) {
  for (let i = 0; i < MOTES.length; i += 1) {
    const m = MOTES[i];
    const drift = (m.y + time * 0.01 * m.sp) % 1;
    const x = m.x * ROOM_W + Math.sin(time * 0.25 + i) * 14;
    const y = drift * 470 + 20;
    ctx.fillStyle = `rgba(255, 220, 170, ${0.04 + (i % 4) * 0.015})`;
    ctx.fillRect(x, y, m.s, m.s);
  }
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(500, 290, 120, 500, 300, 680);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0.86)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
}

export function drawLampRoom(ctx, cssWidth, cssHeight, dpr, view) {
  fitTransform(ctx, cssWidth, cssHeight, ROOM_W, ROOM_H, dpr, '#05060a');
  const world = view.world;
  const time = view.time;
  const strength = world.powerOut || view.lost >= 0.5 ? 0 : view.lamps;
  const lampsLit = strength > 0;

  drawWalls(ctx, view);

  // warm pools behind the room, dimmed when the lamps die
  if (lampsLit) {
    glow(ctx, 500, 250, 460, '#ffab4f', 0.2 * strength);
    glow(ctx, 200, 250, 260, '#ff9c45', 0.1 * strength);
    glow(ctx, 800, 250, 260, '#ff9c45', 0.1 * strength);
  }

  drawWindow(ctx, view);

  // side wall lanterns
  drawLantern(ctx, 306, 168, 34, strength * 0.8, time);
  drawLantern(ctx, 694, 168, 34, strength * 0.8, time);

  drawDoor(ctx, view, 'west');
  drawDoor(ctx, view, 'east');

  // the big lamp over the room
  drawLantern(ctx, 500, 118, 74, strength, time);

  drawFlask(ctx, view);
  drawMotes(ctx, time);

  if (world.powerOut) {
    ctx.fillStyle = `rgba(8, 14, 22, ${0.42 + view.lost * 0.3})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
  if (view.dawn > 0) {
    const warm = ctx.createLinearGradient(0, 0, 0, ROOM_H);
    warm.addColorStop(0, `rgba(255, 176, 96, ${0.30 * view.dawn})`);
    warm.addColorStop(0.6, `rgba(255, 148, 70, ${0.18 * view.dawn})`);
    warm.addColorStop(1, `rgba(255, 120, 50, ${0.10 * view.dawn})`);
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    glow(ctx, 500, 300, 560, '#ffc47a', 0.22 * view.dawn);
  }
  drawVignette(ctx);
  if (view.lost > 0) {
    ctx.fillStyle = `rgba(0,0,0,${clamp01(view.lost)})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
}
