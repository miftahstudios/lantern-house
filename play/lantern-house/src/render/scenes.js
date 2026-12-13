// Still drawn mirror views, one per room. 320 x 180 virtual space.
// Each view has its own props so a room is recognisable at a glance, and the
// shadows stand on authored spots so they read clearly against the wall.
import { ROOM_BY_ID } from '../../data/rooms.js';
import { SHADOW_ORDER } from '../../data/shadows.js';
import { drawSilhouette } from './silhouettes.js';
import { glow, rgba, roundRect, seeded, mix } from './palette.js';

export const SCENE_W = 320;
export const SCENE_H = 180;
const FLOOR_Y = 150;

const DUST = (() => {
  const next = seeded(0x51f0a3);
  return Array.from({ length: 46 }, () => ({ x: next(), y: next(), s: 0.4 + next() * 1.1 }));
})();

function wallPlanks(ctx, dark, light, top, bottom) {
  const step = 26;
  for (let x = 0; x <= SCENE_W; x += step) {
    ctx.fillStyle = rgba(light, 0.09);
    ctx.fillRect(x, top, 2, bottom - top);
    ctx.fillStyle = rgba(dark, 0.45);
    ctx.fillRect(x + 2, top, 1, bottom - top);
  }
  ctx.fillStyle = rgba(dark, 0.5);
  ctx.fillRect(0, top, SCENE_W, 5);
}

function baseRoom(ctx, room) {
  const p = room.palette;
  ctx.fillStyle = '#080706';
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  wall.addColorStop(0, '#100d0a');
  wall.addColorStop(0.3, mix(p.wall, '#6b4f34', 0.34));
  wall.addColorStop(1, mix(p.floor, '#4c3622', 0.3));
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, SCENE_W, FLOOR_Y);
  wallPlanks(ctx, '#0a0705', mix(p.warm, '#c79b62', 0.4), 0, FLOOR_Y);

  // a small wall lamp gives every room a light source to read against
  glow(ctx, 160, 30, 130, '#ffc074', 0.16);
  glow(ctx, 160, 96, 150, '#ffb45e', 0.07);

  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, SCENE_H);
  floor.addColorStop(0, mix(p.floor, '#5a4126', 0.32));
  floor.addColorStop(1, '#0a0806');
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y);
  ctx.fillStyle = rgba('#000000', 0.4);
  ctx.fillRect(0, FLOOR_Y, SCENE_W, 2);

  ctx.strokeStyle = rgba('#000000', 0.32);
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(160 + i * 34, FLOOR_Y);
    ctx.lineTo(160 + i * 78, SCENE_H);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#ffcf94', 0.06);
  ctx.fillRect(0, FLOOR_Y + 2, SCENE_W, 14);
}

function vignette(ctx) {
  const grad = ctx.createRadialGradient(160, 96, 40, 160, 96, 200);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.66, 'rgba(0,0,0,0.26)');
  grad.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
}

function dust(ctx, time) {
  for (let i = 0; i < DUST.length; i += 1) {
    const d = DUST[i];
    const drift = (time * (0.008 + (i % 5) * 0.002) + i * 0.11) % 1;
    const x = (d.x * SCENE_W + Math.sin(time * 0.2 + i) * 4) % SCENE_W;
    const y = FLOOR_Y - 106 + ((d.y + drift) % 1) * 96;
    ctx.fillStyle = rgba('#ffe6bc', 0.07 + (i % 3) * 0.03);
    ctx.fillRect(x, y, d.s, d.s);
  }
}

// -- props ------------------------------------------------------------------

function paperLantern(ctx, x, y, r, tint) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, rgba(tint, 0.8));
  grad.addColorStop(0.7, rgba(tint, 0.42));
  grad.addColorStop(1, rgba(tint, 0.16));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(tint, 0.6);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.72, r * 1.02, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = rgba('#120c07', 0.9);
  ctx.fillRect(x - r * 0.3, y - r * 1.34, r * 0.6, r * 0.24);
  ctx.fillRect(x - r * 0.3, y + r * 1.1, r * 0.6, r * 0.22);
}

function crate(ctx, x, y, w, h, tint) {
  ctx.fillStyle = mix(tint, '#a8783f', 0.35);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = rgba('#140d07', 0.8);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.beginPath();
  ctx.moveTo(x + 2, y + h / 2);
  ctx.lineTo(x + w - 2, y + h / 2);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd9a0', 0.12);
  ctx.fillRect(x + 1, y + 1, w - 2, 2);
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.fillRect(x, y + h - 2, w, 2);
}

function shelfUnit(ctx, x, y, w, h, tint) {
  ctx.fillStyle = rgba('#1a120b', 0.7);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = rgba(mix(tint, '#c79b62', 0.5), 0.9);
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  for (let i = 1; i < 3; i += 1) {
    ctx.fillStyle = rgba(mix(tint, '#c79b62', 0.45), 0.85);
    ctx.fillRect(x, y + (h / 3) * i, w, 2);
    ctx.fillStyle = rgba('#000000', 0.35);
    ctx.fillRect(x, y + (h / 3) * i + 2, w, 2);
  }
  ctx.fillStyle = rgba('#ffd9a0', 0.06);
  ctx.fillRect(x + 2, y + 2, w - 4, h / 3 - 4);
}

function barrel(ctx, x, y, w, h, tint) {
  ctx.fillStyle = mix(tint, '#9c6a38', 0.4);
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a1a0f', 0.9);
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 1, y + (h / 3) * i);
    ctx.lineTo(x + w - 1, y + (h / 3) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#120c07', 0.8);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = rgba('#ffd9a0', 0.14);
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 1, w / 2 - 2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

// -- rooms ------------------------------------------------------------------

const SCENES = {
  store(ctx, room, time) {
    baseRoom(ctx, room);
    glow(ctx, 160, 100, 130, '#b07a3c', 0.16);
    shelfUnit(ctx, 20, 38, 76, 106, room.palette.warm);
    shelfUnit(ctx, 224, 38, 76, 106, room.palette.warm);
    const rows = [58, 88, 118];
    for (const rowY of rows) {
      for (let i = 0; i < 3; i += 1) {
        paperLantern(ctx, 32 + i * 25, rowY, 6.8, '#e6c997');
        paperLantern(ctx, 236 + i * 25, rowY + 1, 6.8, '#dcc08e');
      }
    }
    crate(ctx, 128, 102, 42, 48, room.palette.warm);
    crate(ctx, 112, 126, 36, 24, room.palette.warm);
    crate(ctx, 154, 124, 32, 26, room.palette.warm);
    crate(ctx, 136, 84, 28, 20, room.palette.warm);
    // sliver of the cold hall at the far right edge
    ctx.fillStyle = '#080a0d';
    ctx.fillRect(300, 58, 20, 92);
    ctx.fillStyle = 'rgba(120, 160, 180, 0.10)';
    ctx.fillRect(302, 60, 16, 88);
    ctx.strokeStyle = rgba('#d0a46a', 0.5);
    ctx.lineWidth = 2;
    ctx.strokeRect(300, 58, 20, 92);
    dust(ctx, time);
    vignette(ctx);
  },

  workbench(ctx, room, time) {
    baseRoom(ctx, room);
    glow(ctx, 196, 96, 80, '#ffb45e', 0.3);

    // shelf with jars of glue and paint
    ctx.fillStyle = rgba('#3a2a1a', 0.9);
    ctx.fillRect(36, 34, 104, 4);
    for (let i = 0; i < 3; i += 1) {
      const jx = 46 + i * 30;
      ctx.fillStyle = rgba('#8a6a3c', 0.55);
      ctx.fillRect(jx, 18, 16, 16);
      ctx.fillStyle = rgba('#c9a469', 0.35);
      ctx.fillRect(jx + 2, 20, 12, 4);
      ctx.fillStyle = rgba('#1a120a', 0.7);
      ctx.fillRect(jx - 1, 16, 18, 3);
    }

    // pegboard with holes and tools
    ctx.fillStyle = rgba('#4a3520', 0.85);
    ctx.fillRect(150, 34, 124, 58);
    ctx.strokeStyle = rgba('#c79b62', 0.4);
    ctx.lineWidth = 1;
    ctx.strokeRect(150.5, 34.5, 123, 57);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let gx = 0; gx < 8; gx += 1) {
      for (let gy = 0; gy < 4; gy += 1) {
        ctx.fillRect(158 + gx * 14, 42 + gy * 12, 1.6, 1.6);
      }
    }
    // hammer
    ctx.fillStyle = rgba('#e8cfa2', 0.6);
    ctx.fillRect(166, 46, 3, 26);
    ctx.fillRect(161, 44, 13, 6);
    // hand saw
    ctx.fillStyle = rgba('#e8cfa2', 0.5);
    ctx.beginPath();
    ctx.moveTo(186, 46);
    ctx.lineTo(216, 46);
    ctx.lineTo(194, 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(182, 44, 6, 9);
    // shears
    ctx.strokeStyle = rgba('#e8cfa2', 0.6);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(232, 46);
    ctx.lineTo(240, 64);
    ctx.moveTo(240, 46);
    ctx.lineTo(232, 64);
    ctx.stroke();
    // coil of wire
    ctx.strokeStyle = rgba('#c9a469', 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(256, 54, 6, 0, Math.PI * 2);
    ctx.stroke();

    // bench with a vice and a paper stack
    ctx.fillStyle = mix(room.palette.warm, '#b07a3f', 0.55);
    ctx.fillRect(36, 104, 248, 13);
    ctx.fillStyle = rgba('#2c1d12', 0.95);
    ctx.fillRect(36, 117, 248, 6);
    ctx.fillRect(50, 123, 11, 27);
    ctx.fillRect(258, 123, 11, 27);
    ctx.fillStyle = rgba('#ffe0b0', 0.18);
    ctx.fillRect(36, 104, 248, 2);
    // vice
    ctx.fillStyle = '#5b5a54';
    ctx.fillRect(44, 92, 20, 12);
    ctx.fillRect(58, 96, 14, 5);
    ctx.fillStyle = '#8d8a80';
    ctx.fillRect(44, 92, 20, 2);
    // paper stack
    ctx.fillStyle = rgba('#e6d8b8', 0.55);
    ctx.fillRect(96, 96, 34, 8);
    ctx.fillStyle = rgba('#c9b48c', 0.5);
    ctx.fillRect(98, 94, 30, 3);

    // small lantern on the bench
    const lx = 196;
    const ly = 84;
    glow(ctx, lx, ly + 10, 46, '#ffb45e', 0.35);
    ctx.fillStyle = '#2a1c10';
    ctx.fillRect(lx - 10, ly - 4, 20, 4);
    ctx.fillStyle = 'rgba(255, 224, 168, 0.7)';
    roundRect(ctx, lx - 8, ly, 16, 20, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 226, 0.9)';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 12, 2.4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a1c10';
    ctx.lineWidth = 2;
    roundRect(ctx, lx - 8, ly, 16, 20, 3);
    ctx.stroke();
    ctx.fillStyle = '#2a1c10';
    ctx.fillRect(lx - 9, ly + 18, 18, 4);

    // shavings and a mug
    ctx.fillStyle = rgba('#d0a465', 0.55);
    for (let i = 0; i < 7; i += 1) ctx.fillRect(70 + i * 9, 132 + (i % 3) * 3, 7, 1.6);
    ctx.strokeStyle = rgba('#e2c08c', 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(118, 96, 6, 0, Math.PI * 2);
    ctx.stroke();
    dust(ctx, time);
    vignette(ctx);
  },

  glazing(ctx, room, time) {
    baseRoom(ctx, room);
    glow(ctx, 172, 92, 120, '#7fa8b8', 0.2);
    // leaning glass rack
    ctx.strokeStyle = rgba('#c79b62', 0.8);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(38, 146);
    ctx.lineTo(86, 40);
    ctx.moveTo(282, 146);
    ctx.lineTo(234, 40);
    ctx.moveTo(60, 92);
    ctx.lineTo(262, 92);
    ctx.stroke();
    for (let i = 0; i < 5; i += 1) {
      const x = 72 + i * 36;
      const h = 78 + (i % 2) * 14;
      ctx.fillStyle = rgba('#bedeeb', 0.2 + (i % 3) * 0.04);
      ctx.beginPath();
      ctx.moveTo(x, 134);
      ctx.lineTo(x + 22, 134);
      ctx.lineTo(x + 26, 134 - h);
      ctx.lineTo(x + 4, 134 - h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#dff4fa', 0.6);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.35);
      ctx.beginPath();
      ctx.moveTo(x + 8, 128);
      ctx.lineTo(x + 12, 134 - h + 4);
      ctx.stroke();
    }
    // bucket and straw
    ctx.fillStyle = rgba('#6b6a66', 0.85);
    ctx.beginPath();
    ctx.moveTo(24, 132);
    ctx.lineTo(46, 132);
    ctx.lineTo(42, 152);
    ctx.lineTo(28, 152);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#e6d0a4', 0.4);
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(120 + i * 8, 152);
      ctx.lineTo(126 + i * 8, 142);
      ctx.stroke();
    }
    dust(ctx, time);
    vignette(ctx);
  },

  westPassage(ctx, room, time) {
    corridor(ctx, room, time, -1);
  },

  eastPassage(ctx, room, time) {
    corridor(ctx, room, time, 1);
  },

  curtain(ctx, room, time, stage) {
    baseRoom(ctx, room);
    glow(ctx, 160, 80, 120, '#b07a3c', 0.18);

    // wooden arch around the alcove
    ctx.fillStyle = '#2f2013';
    ctx.fillRect(84, 24, 152, 16);
    ctx.fillRect(84, 24, 14, 124);
    ctx.fillRect(222, 24, 14, 124);
    ctx.fillStyle = '#4a3420';
    ctx.fillRect(84, 24, 152, 4);
    ctx.fillRect(84, 24, 4, 124);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(84, 36, 152, 3);

    // dark alcove behind the curtain
    const back = ctx.createLinearGradient(0, 40, 0, 148);
    back.addColorStop(0, '#070605');
    back.addColorStop(1, '#100c08');
    ctx.fillStyle = back;
    ctx.fillRect(98, 40, 124, 108);

    const open = stage >= 3 ? 1 : stage === 2 ? 0.4 : stage === 1 ? 0.06 : 0;
    const gap = open * 68;

    // the Veiled One, half out of the curtain at stage two
    if (stage === 2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(160 - gap / 2 - 1, 40, gap + 2, 110);
      ctx.clip();
      drawSilhouette(ctx, 'veiled', { x: 160, groundY: 150, height: 100, alpha: 0.85 });
      ctx.restore();
    }

    // rail
    ctx.fillStyle = rgba('#c9a769', 0.85);
    ctx.fillRect(100, 40, 120, 4);

    if (stage < 1) {
      // one closed curtain, no gap
      drawCurtainPanel(ctx, 98, 44, 124, 104, 0, 1);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(160, 46);
      ctx.lineTo(160, 146);
      ctx.stroke();
    } else {
      const sway = Math.sin(time * 0.45) * 0.8;
      const edge = 160 - gap / 2;
      drawCurtainPanel(ctx, 98 - open * 18, 44, edge - (98 - open * 18), 104, sway, 1);
      drawCurtainPanel(ctx, 160 + gap / 2, 44, 222 + open * 18 - (160 + gap / 2), 104, -sway, -1);
      // the darker edge of the gap
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(edge - 3, 45, 3, 102);
      ctx.fillRect(160 + gap / 2, 45, 3, 102);
    }

    if (stage >= 3) {
      drawSilhouette(ctx, 'veiled', { x: 160, groundY: 152, height: 112, alpha: 0.97 });
    }

    // stool with a folded cloth
    ctx.fillStyle = rgba('#5c3f26', 0.95);
    ctx.fillRect(140, 138, 40, 5);
    ctx.fillRect(146, 143, 5, 12);
    ctx.fillRect(169, 143, 5, 12);
    ctx.fillStyle = rgba('#a46b52', 0.55);
    ctx.fillRect(146, 132, 28, 6);
    dust(ctx, time);
    vignette(ctx);
  },

  westCorner(ctx, room, time) {
    baseRoom(ctx, room);
    cornerWalls(ctx, room, -1);
    glow(ctx, 140, 96, 130, '#c08748', 0.22);
    crate(ctx, 66, 104, 54, 46, room.palette.warm);
    crate(ctx, 74, 84, 42, 22, room.palette.warm);
    crate(ctx, 60, 132, 48, 18, room.palette.warm);
    crate(ctx, 104, 120, 34, 30, room.palette.warm);
    // coil of rope on a nail
    ctx.strokeStyle = rgba('#d8b988', 0.75);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(246, 78, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(246, 78, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rgba('#d8b988', 0.7);
    ctx.fillRect(245, 60, 2, 12);
    dust(ctx, time);
    vignette(ctx);
  },

  eastCorner(ctx, room, time) {
    baseRoom(ctx, room);
    cornerWalls(ctx, room, 1);
    glow(ctx, 176, 96, 130, '#c08748', 0.22);
    farPassage(ctx);
    barrel(ctx, 176, 106, 40, 44, room.palette.warm);
    barrel(ctx, 220, 118, 34, 36, room.palette.warm);
    barrel(ctx, 256, 122, 30, 30, room.palette.warm);
    // pipes along the wall
    ctx.strokeStyle = rgba('#8f8a7c', 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 40);
    ctx.lineTo(140, 40);
    ctx.quadraticCurveTo(156, 40, 156, 56);
    ctx.lineTo(156, 96);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e0dcc8', 0.25);
    ctx.lineWidth = 1;
    ctx.stroke();
    // cobweb
    ctx.strokeStyle = rgba('#e6e0cc', 0.22);
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(24, 24);
      ctx.lineTo(52 + i * 12, 30 + i * 10);
      ctx.stroke();
    }
    dust(ctx, time);
    vignette(ctx);
  },
};

function corridor(ctx, room, time, dir) {
  baseRoom(ctx, room);
  const vanishX = 160;
  const backY = 66;
  const backH = 84;
  const backW = 74;
  const backX = vanishX - backW / 2;

  // side walls
  ctx.fillStyle = '#0b0908';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(backX, backY);
  ctx.lineTo(backX, backY + backH);
  ctx.lineTo(0, SCENE_H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(SCENE_W, 0);
  ctx.lineTo(backX + backW, backY);
  ctx.lineTo(backX + backW, backY + backH);
  ctx.lineTo(SCENE_W, SCENE_H);
  ctx.closePath();
  ctx.fill();

  glow(ctx, vanishX, backY + backH * 0.55, 100, '#8fb6c8', 0.24);

  // far door
  ctx.fillStyle = '#0a0f13';
  ctx.fillRect(backX, backY, backW, backH);
  ctx.fillStyle = rgba('#9fc4d4', 0.1);
  ctx.fillRect(backX + 4, backY + 4, backW - 8, backH - 8);
  ctx.strokeStyle = rgba('#d8b073', 0.6);
  ctx.lineWidth = 2;
  ctx.strokeRect(backX, backY, backW, backH);
  ctx.fillStyle = rgba('#ffd9a0', 0.22);
  ctx.fillRect(backX + 4, backY + 3, backW - 8, 2);
  ctx.fillStyle = rgba('#e6c388', 0.8);
  ctx.beginPath();
  ctx.arc(backX + backW - 14, backY + backH * 0.56, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // floor boards converging
  ctx.strokeStyle = rgba('#000000', 0.4);
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 12, backY + backH);
    ctx.lineTo(vanishX + i * 88, SCENE_H);
    ctx.stroke();
  }
  // wall boards converging
  ctx.strokeStyle = rgba('#ffd9a0', 0.1);
  for (let i = 0; i < 7; i += 1) {
    const y = 20 + i * 22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(backX, backY + i * 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(SCENE_W, y);
    ctx.lineTo(backX + backW, backY + i * 11);
    ctx.stroke();
  }
  // a lit wall lamp bracket
  const lampX = dir < 0 ? 70 : 250;
  glow(ctx, lampX, 92, 44, '#ffc074', 0.3);
  ctx.fillStyle = rgba('#d8b073', 0.85);
  ctx.fillRect(lampX, 74, 2, 12);
  ctx.beginPath();
  ctx.arc(lampX + 1, 90, 5, 0, Math.PI * 2);
  ctx.fill();
  dust(ctx, time);
  vignette(ctx);
}

// The passage behind the East Corner: cold light a long way back.
function farPassage(ctx) {
  ctx.fillStyle = '#0a0d10';
  ctx.fillRect(34, 58, 64, 92);
  const back = ctx.createLinearGradient(0, 64, 0, 134);
  back.addColorStop(0, 'rgba(120, 158, 176, 0.34)');
  back.addColorStop(1, 'rgba(150, 190, 206, 0.62)');
  ctx.fillStyle = back;
  ctx.fillRect(46, 72, 40, 62);
  // floor and walls running back to it
  ctx.fillStyle = 'rgba(120, 158, 176, 0.2)';
  ctx.beginPath();
  ctx.moveTo(46, 134);
  ctx.lineTo(86, 134);
  ctx.lineTo(98, 150);
  ctx.lineTo(34, 150);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  for (const [x0, y0, x1, y1] of [[46, 72, 34, 58], [86, 72, 98, 58], [46, 134, 34, 150], [86, 134, 98, 150]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#d8b073', 0.6);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(34, 58, 64, 93);
}

function cornerWalls(ctx, room, dir) {
  const cornerX = dir < 0 ? 196 : 132;

  // left plane, catching the wall lamp
  const left = ctx.createLinearGradient(0, 0, cornerX, 0);
  left.addColorStop(0, rgba(mix(room.palette.warm, '#d8a870', 0.55), 0.4));
  left.addColorStop(0.7, rgba(mix(room.palette.warm, '#a8783f', 0.4), 0.22));
  left.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cornerX, 20);
  ctx.lineTo(cornerX, FLOOR_Y);
  ctx.lineTo(0, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  // right plane, in shadow
  const right = ctx.createLinearGradient(cornerX, 0, SCENE_W, 0);
  right.addColorStop(0, 'rgba(0,0,0,0.55)');
  right.addColorStop(0.45, rgba(mix(room.palette.warm, '#6b4f34', 0.25), 0.16));
  right.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(SCENE_W, 0);
  ctx.lineTo(cornerX, 20);
  ctx.lineTo(cornerX, FLOOR_Y);
  ctx.lineTo(SCENE_W, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  // corner edge and skirting
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cornerX, 18);
  ctx.lineTo(cornerX, FLOOR_Y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, FLOOR_Y - 9, SCENE_W, 9);
  ctx.fillStyle = rgba('#c79b62', 0.18);
  ctx.fillRect(0, FLOOR_Y - 11, SCENE_W, 2);

  // ceiling beam
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 0, SCENE_W, 14);
  ctx.fillStyle = rgba('#c79b62', 0.12);
  ctx.fillRect(0, 14, SCENE_W, 2);
}

function drawCurtainPanel(ctx, x, y, w, h, sway, side) {
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, 'rgba(74, 30, 28, 0.95)');
  grad.addColorStop(0.35, 'rgba(122, 52, 44, 0.96)');
  grad.addColorStop(0.6, 'rgba(96, 40, 34, 0.96)');
  grad.addColorStop(1, 'rgba(58, 24, 22, 0.95)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.quadraticCurveTo(x + w + sway * side, y + h * 0.5, x + w - 4, y + h);
  ctx.lineTo(x + 4, y + h);
  ctx.quadraticCurveTo(x - sway * side, y + h * 0.55, x, y);
  ctx.closePath();
  ctx.fill();
  // folds
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
    const fx = x + (w / 4) * i;
    ctx.beginPath();
    ctx.moveTo(fx, y + 2);
    ctx.quadraticCurveTo(fx + sway, y + h * 0.5, fx + 2, y + h - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,190,150,0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const fx = x + (w / 4) * i + 2;
    ctx.beginPath();
    ctx.moveTo(fx, y + 3);
    ctx.lineTo(fx + 1, y + h - 3);
    ctx.stroke();
  }
}

function drawShadow(ctx, roomId, id, room, stage) {
  const spot = room.spots ? room.spots[id] : null;
  if (!spot) return;
  const baseHeight = SCENE_H * 0.64;
  drawSilhouette(ctx, id, {
    x: spot.x * SCENE_W,
    groundY: spot.y * SCENE_H,
    height: baseHeight * spot.s,
    // The Keeper's Shadow is thin, but at the far end it stands against the light.
    alpha: id === 'keepers' ? (roomId === 'eastCorner' ? 1.25 : 0.85) : 0.97,
    stage,
  });
}

export function drawRoomView(ctx, world, roomId, time) {
  const room = ROOM_BY_ID[roomId];
  if (!room) return;
  const scene = SCENES[roomId];
  if (!scene) return;

  if (roomId === 'curtain') {
    const veiled = world.shadows.veiled;
    scene(ctx, room, time, veiled.active ? veiled.stage : 0);
  } else {
    scene(ctx, room, time, 0);
  }

  const present = SHADOW_ORDER.filter((id) => {
    const shadow = world.shadows[id];
    if (!shadow.active || shadow.room !== roomId) return false;
    return shadow.state === 'walk' || shadow.state === 'door';
  });

  if (present.length) {
    // a cold halo behind anything standing here keeps the silhouette readable
    const grad = ctx.createRadialGradient(160, 96, 10, 160, 96, 160);
    grad.addColorStop(0, 'rgba(150,180,200,0.14)');
    grad.addColorStop(1, 'rgba(150,180,200,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  }

  for (const id of present) {
    drawShadow(ctx, roomId, id, room, 0);
  }
}
