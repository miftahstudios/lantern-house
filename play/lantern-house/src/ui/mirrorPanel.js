// The watch-mirrors overlay: one still view, a map of room labels, and the
// audio-only Oil Store label that trembles when pots clatter.
import { ROOMS, ROOM_BY_ID } from '../../data/rooms.js';
import { drawRoomView, SCENE_W, SCENE_H } from '../render/scenes.js';
import { drawStatic, drawStaticBurst } from '../render/static.js';
import { fitTransform } from '../render/palette.js';
import { staticLevel } from '../engine.js';
import { sizeCanvas, clear } from '../../../shared/dom.js';

export class MirrorPanel {
  constructor({ root, canvas, mapHost, nameNode, noteNode, onSelect }) {
    this.root = root;
    this.canvas = canvas;
    this.mapHost = mapHost;
    this.nameNode = nameNode;
    this.noteNode = noteNode;
    this.onSelect = onSelect;
    this.ctx = canvas.getContext('2d');
    this.tiles = new Map();
    this.oilTile = null;
    this.time = 0;
    this.buildMap();
  }

  buildMap() {
    clear(this.mapHost);
    const ordered = [...ROOMS].sort((a, b) => a.map.row - b.map.row || a.map.col - b.map.col);
    for (const room of ordered) {
      const span = room.map.span || 1;
      const isMirror = room.mirror;
      const node = document.createElement(isMirror ? 'button' : 'div');
      node.className = 'tile';
      if (isMirror) node.type = 'button';
      if (room.id === 'oilStore') {
        node.classList.add('tile-oil');
        node.append(document.createTextNode('OIL STORE'));
        const small = document.createElement('small');
        small.textContent = 'AUDIO ONLY';
        node.append(small);
        this.oilTile = node;
      } else if (room.id === 'lampRoom') {
        node.classList.add('tile-lamp');
        node.textContent = 'LAMP ROOM';
      } else {
        node.textContent = room.name;
      }
      node.style.gridColumn = `${room.map.col} / span ${span}`;
      node.style.gridRow = `${room.map.row}`;
      if (isMirror) {
        node.dataset.room = room.id;
        node.addEventListener('click', () => {
          node.blur();
          this.onSelect(room.id);
        });
        this.tiles.set(room.id, node);
      }
      this.mapHost.append(node);
    }
  }

  setOpen(open) {
    this.root.hidden = !open;
  }

  get isOpen() {
    return !this.root.hidden;
  }

  sync(world) {
    const room = ROOM_BY_ID[world.mirrorRoom];
    if (room) {
      if (this.nameNode.textContent !== room.name) this.nameNode.textContent = room.name;
      if (this.noteNode.textContent !== room.note) this.noteNode.textContent = room.note;
    }
    for (const [id, tile] of this.tiles) {
      tile.classList.toggle('active', id === world.mirrorRoom);
    }
    if (this.oilTile) this.oilTile.classList.toggle('tremble', world.oilTremble > 0);
  }

  draw(world, dt, frame) {
    this.time += dt;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sizeCanvas(this.canvas, rect.width, rect.height, dpr);

    const ctx = this.ctx;
    const { scale, ox, oy } = fitTransform(ctx, rect.width, rect.height, SCENE_W, SCENE_H, dpr, '#05070a', 'cover');

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SCENE_W, SCENE_H);
    ctx.clip();
    drawRoomView(ctx, world, world.mirrorRoom, this.time);
    ctx.restore();

    const sceneW = SCENE_W * scale;
    const sceneH = SCENE_H * scale;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, sceneW, sceneH, 0);
    ctx.clip();
    ctx.globalAlpha = 0.62;
    drawStatic(ctx, rect.width, rect.height, frame);
    ctx.globalAlpha = 1;
    drawStaticBurst(ctx, rect.width, rect.height, frame, staticLevel(world));
    ctx.restore();

    // soft glass edge on the mirror itself
    ctx.strokeStyle = 'rgba(160, 200, 210, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, sceneW - 1, sceneH - 1);
  }
}
