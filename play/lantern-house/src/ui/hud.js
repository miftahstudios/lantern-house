// The heads-up display: clock, oil gauge, and the door and mirror controls.
import {
  clockLabel,
  oilPercent,
  usageUnits,
  canUseDoors,
  canFlashLamp,
} from '../engine.js';

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function setDisabled(node, disabled) {
  if (node.disabled !== disabled) node.disabled = disabled;
}

export class Hud {
  constructor() {
    this.nightNumber = document.getElementById('nightNumber');
    this.nightName = document.getElementById('nightName');
    this.clock = document.getElementById('clock');
    this.hourFill = document.getElementById('hourFill');
    this.oilValue = document.getElementById('oilValue');
    this.oilFill = document.getElementById('oilFill');
    this.oilHit = document.getElementById('oilHit');
    this.oilTrack = document.getElementById('oilTrack');
    this.usageLabel = document.getElementById('usageLabel');
    this.usageBars = [...document.querySelectorAll('#usageBars i')];
    this.mirrorsBtn = document.getElementById('mirrorsBtn');
    this.muteBtn = document.getElementById('muteBtn');
    this.pauseBtn = document.getElementById('pauseBtn');
    this.hint = document.getElementById('hint');
    this.toastNode = document.getElementById('toast');

    this.doorBtn = {
      west: document.getElementById('westDoor'),
      east: document.getElementById('eastDoor'),
    };
    this.doorState = {
      west: document.getElementById('westDoorState'),
      east: document.getElementById('eastDoorState'),
    };
    this.lampBtn = {
      west: document.getElementById('westLamp'),
      east: document.getElementById('eastLamp'),
    };

    this.hitTimer = 0;
    this.toastTimer = 0;
  }

  setNight(world) {
    if (!world) {
      setText(this.nightNumber, 'THE LANTERN HOUSE');
      setText(this.nightName, 'Watch the rooms. Keep a lamp lit.');
      return;
    }
    setText(this.nightNumber, world.kind === 'long' ? 'THE LONG NIGHT' : `NIGHT ${world.number}`);
    setText(this.nightName, world.subtitle || '');
  }

  update(world) {
    const oil = Math.max(0, oilPercent(world));
    setText(this.clock, clockLabel(world));
    this.hourFill.style.width = `${Math.min(100, (world.tick / world.totalTicks) * 100).toFixed(2)}%`;
    setText(this.oilValue, `${Math.round(oil)}%`);
    this.oilFill.style.width = `${oil.toFixed(2)}%`;
    this.oilFill.classList.toggle('low', oil < 25);

    const units = usageUnits(world);
    setText(
      this.usageLabel,
      world.powerOut
        ? 'OIL OUT'
        : world.phase === 'play'
          ? `USE ${units}`
          : '—',
    );
    this.usageBars.forEach((bar, i) => bar.classList.toggle('on', i < units));

    const doorsAllowed = canUseDoors(world);
    for (const side of ['west', 'east']) {
      const shut = world.doors[side] === 'shut';
      setText(this.doorState[side], shut ? 'SHUT' : 'OPEN');
      this.doorBtn[side].classList.toggle('shut', shut);
      setDisabled(this.doorBtn[side], !doorsAllowed);
      const lampAllowed = canFlashLamp(world, side);
      setDisabled(this.lampBtn[side], !lampAllowed);
      this.lampBtn[side].classList.toggle('lit', world.lamps[side] > 0);
    }

    this.mirrorsBtn.classList.toggle('active', world.mirrorsUp);
    setDisabled(this.mirrorsBtn, world.powerOut || world.phase !== 'play');
  }

  setMuted(muted) {
    setText(this.muteBtn.querySelector('.icon-btn-label'), muted ? 'SOUND OFF' : 'SOUND');
    this.muteBtn.classList.toggle('active', !muted);
  }

  showHint(text) {
    if (text) setText(this.hint, text);
    this.hint.hidden = !text;
  }

  // A knock on the gauge: what the hit on the door spilt.
  showOilHit(percent) {
    this.oilHit.textContent = `-${percent}%`;
    this.oilHit.hidden = false;
    this.oilTrack.classList.add('hit');
    window.clearTimeout(this.hitTimer);
    this.hitTimer = window.setTimeout(() => this.clearOilHit(), 1600);
  }

  clearOilHit() {
    window.clearTimeout(this.hitTimer);
    this.oilHit.hidden = true;
    this.oilTrack.classList.remove('hit');
  }

  toast(text, seconds = 2.2) {
    this.toastNode.textContent = text;
    this.toastNode.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastNode.hidden = true;
    }, seconds * 1000);
  }

  clearToast() {
    this.clearOilHit();
    this.toastNode.hidden = true;
  }
}
