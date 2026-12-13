// Boots the game: title, nights, the Long Night, and the render loop.
import * as engine from './engine.js';
import { HINT_SECONDS } from '../data/nights.js';
import { drawLampRoom } from './render/lampRoom.js';
import { Hud } from './ui/hud.js';
import { MirrorPanel } from './ui/mirrorPanel.js';
import { showCard, hideCard } from './ui/cards.js';
import { showTitle } from './ui/title.js';
import { showLongNight } from './ui/longNight.js';
import { bindControls } from './input.js';
import { GameAudio } from './audio.js';
import {
  loadProgress,
  markSurvived,
  noteLongNight,
  longNightUnlocked,
} from './progress.js';
import { sizeCanvas } from '../../shared/dom.js';

const stage = document.getElementById('stage');
const roomCanvas = document.getElementById('roomCanvas');
const roomCtx = roomCanvas.getContext('2d');
const overlay = document.getElementById('overlay');
const portraitTip = document.getElementById('portraitTip');

const hud = new Hud();
const audio = new GameAudio();
const progress = loadProgress();

const idleWorld = engine.createWorld({
  kind: 'idle',
  number: 0,
  label: 'The lantern house',
  activity: {},
  oil: 100,
});
idleWorld.phase = 'idle';

const state = {
  screen: 'title',
  world: null,
  paused: false,
  ending: null,
  time: 0,
  acc: 0,
  doorAnim: { west: 0, east: 0 },
  lampAnim: { west: 0, east: 0 },
  dawn: 0,
  lost: 0,
  hintText: '',
  lastLong: { tall: 2, wide: 2, veiled: 1, keepers: 1 },
  portraitDismissed: false,
};

const mirrorPanel = new MirrorPanel({
  root: document.getElementById('mirrorPanel'),
  canvas: document.getElementById('mirrorCanvas'),
  mapHost: document.getElementById('mirrorMap'),
  nameNode: document.getElementById('mirrorRoomName'),
  noteNode: document.getElementById('mirrorRoomNote'),
  onSelect: (roomId) => {
    if (state.screen !== 'play' || state.paused || !state.world) return;
    engine.selectMirror(state.world, roomId);
  },
});

// -- screens ---------------------------------------------------------------

function beginPlay() {
  hideCard(overlay);
  mirrorPanel.setOpen(false);
  state.screen = 'play';
  state.paused = false;
  state.ending = null;
  state.dawn = 0;
  state.lost = 0;
  state.acc = 0;
  state.hintText = '';
  state.doorAnim = { west: 0, east: 0 };
  state.lampAnim = { west: 0, east: 0 };
  hud.setNight(state.world);
  hud.showHint('');
  hud.clearToast();
  mirrorPanel.sync(state.world);
  audio.startNight();
}

function startNight(number) {
  state.world = engine.createNight(number);
  audio.unlock();
  beginPlay();
}

function startLong(activity) {
  state.lastLong = { ...activity };
  state.world = engine.createLongNight(activity);
  audio.unlock();
  beginPlay();
}

function openTitle() {
  state.screen = 'title';
  state.world = null;
  state.paused = false;
  state.ending = null;
  state.dawn = 0;
  state.lost = 0;
  audio.stopNight();
  mirrorPanel.setOpen(false);
  hud.setNight(null);
  hud.showHint('');
  showTitle(overlay, {
    progress,
    onNight: startNight,
    onLong: openLongNight,
    onMute: toggleMute,
    muted: audio.muted,
  });
}

function openLongNight() {
  state.screen = 'long';
  state.world = null;
  state.paused = false;
  audio.stopNight();
  mirrorPanel.setOpen(false);
  hud.setNight(null);
  hud.update(idleWorld);
  showLongNight(overlay, {
    activity: state.lastLong,
    best: progress.longNightBest,
    onStart: startLong,
    onBack: openTitle,
  });
}

// -- controls --------------------------------------------------------------

function actDoor(side) {
  if (state.screen !== 'play' || state.paused || !state.world) return;
  audio.unlock();
  if (engine.toggleDoor(state.world, side)) return;
  if (state.world.mirrorsUp) hud.toast('The mirrors are up. Lower them to use the doors.');
  else if (state.world.powerOut) hud.toast('The doors sprang open. There is no power to close them.');
}

function actLamp(side) {
  if (state.screen !== 'play' || state.paused || !state.world) return;
  audio.unlock();
  if (engine.flashLamp(state.world, side)) return;
  if (state.world.mirrorsUp) hud.toast('The mirrors are up. Lower them to use the door lamps.');
  else if (state.world.powerOut) hud.toast('The lamp is dead. There is no oil to spare.');
  else hud.toast('The door is open and something stands in the light. You can already see it.');
}

function actMirrors() {
  if (state.screen !== 'play' || state.paused || !state.world) return;
  audio.unlock();
  if (!engine.toggleMirrors(state.world)) {
    hud.toast('The mirrors have gone dark.');
    return;
  }
  mirrorPanel.setOpen(state.world.mirrorsUp);
  if (state.world.mirrorsUp) mirrorPanel.sync(state.world);
}

function togglePause() {
  if (state.screen !== 'play' || !state.world || state.ending) return;
  state.paused = !state.paused;
  if (state.paused) {
    showCard(overlay, {
      kicker: 'PAUSED',
      title: 'The storm waits.',
      lines: ['The night holds still until you go back to the desk.'],
      buttons: [
        {
          label: 'RESUME',
          primary: true,
          onClick: () => {
            state.paused = false;
            hideCard(overlay);
          },
        },
        { label: 'TITLE', onClick: openTitle },
      ],
    });
  } else {
    hideCard(overlay);
  }
}

function toggleMute() {
  audio.unlock();
  const muted = audio.toggleMute();
  hud.setMuted(muted);
  if (state.screen === 'title') openTitle();
}

function retry() {
  if (!state.world) return;
  if (state.world.kind === 'long') startLong(state.lastLong);
  else startNight(state.world.number);
}

// -- end of night ----------------------------------------------------------

function beginEnding(kind) {
  if (state.ending) return;
  state.ending = { kind, t: 0, shown: false };
  audio.stopNight();
  mirrorPanel.setOpen(false);
}

function showEndCard(kind) {
  const world = state.world;
  if (!world) return;
  state.screen = 'card';
  const oil = Math.round(engine.oilPercent(world));

  if (kind === 'won') {
    if (world.kind === 'long') noteLongNight(progress, engine.oilPercent(world));
    else markSurvived(progress, world.number);

    const buttons = [];
    if (world.kind === 'night' && world.number < 5) {
      buttons.push({
        label: `NIGHT ${world.number + 1}`,
        primary: true,
        onClick: () => startNight(world.number + 1),
      });
    }
    if (world.kind === 'night' && world.number === 5 && longNightUnlocked(progress)) {
      buttons.push({ label: 'THE LONG NIGHT', primary: true, onClick: openLongNight });
    }
    if (world.kind === 'long') {
      buttons.push({ label: 'ANOTHER LONG NIGHT', primary: true, onClick: () => startLong(state.lastLong) });
    }
    buttons.push({ label: 'TITLE', onClick: openTitle });

    const lines = [];
    if (world.kind === 'long') {
      lines.push('The Long Night is survived. The lamps are still lit, and the storm is spent.');
    } else {
      lines.push(`Night ${world.number} is survived. The lamps are still lit.`);
      if (world.number < 5) lines.push(`Night ${world.number + 1} has unlocked.`);
      else if (longNightUnlocked(progress)) lines.push('The Long Night has unlocked.');
    }

    const stats = [
      { label: 'OIL LEFT', value: `${oil}%` },
      { label: 'SCORE', value: `${world.score}` },
    ];
    if (world.kind === 'long') {
      stats.push({ label: 'BEST OIL LEFT', value: `${Math.max(progress.longNightBest, oil)}%` });
    }

    showCard(overlay, {
      tone: 'dawn',
      kicker: '6 AM',
      title: 'Dawn breaks.',
      lines,
      stats,
      buttons,
    });
    return;
  }

  showCard(overlay, {
    tone: 'lost',
    kicker: 'THE LAMPS ARE OUT',
    title: 'The lamps have gone out.',
    lines: [
      'Cold air came in and every lamp blew out at once.',
      'Nothing else happened. The night is lost, and you can try it again.',
    ],
    stats: [{ label: 'CLOCK', value: engine.clockLabel(world) }],
    buttons: [
      { label: 'RETRY NIGHT', primary: true, onClick: retry },
      { label: 'TITLE', onClick: openTitle },
    ],
  });
}

// -- frame loop ------------------------------------------------------------

function updateHints(world) {
  const seconds = engine.elapsedSeconds(world);
  let text = '';
  for (const hint of world.hints) {
    if (seconds >= hint.at && seconds < hint.at + HINT_SECONDS) text = hint.text;
  }
  if (text !== state.hintText) {
    state.hintText = text;
    hud.showHint(text, text ? 10 : 0);
  }
}

function update(dt) {
  if (state.screen === 'play' && state.world && !state.paused && !state.ending) {
    state.acc += dt;
    const tickLength = 1 / engine.TPS;
    let steps = 0;
    while (state.acc >= tickLength && steps < 6) {
      engine.stepWorld(state.world);
      state.acc -= tickLength;
      steps += 1;
      audio.handle(engine.drainEvents(state.world));
      if (state.world.phase !== 'play') break;
    }
    if (steps >= 6) state.acc = 0;
    if (state.world.phase === 'won') beginEnding('won');
    else if (state.world.phase === 'lost') beginEnding('lost');
    if (state.world.phase === 'play') updateHints(state.world);
  }

  const world = state.world || idleWorld;

  // The flask ran dry: the mirrors go dark and the panel must come down.
  if (mirrorPanel.isOpen && !world.mirrorsUp) mirrorPanel.setOpen(false);

  if (state.ending) {
    state.ending.t += dt;
    if (state.ending.kind === 'won') state.dawn = Math.min(1, state.ending.t / 1.8);
    else state.lost = Math.min(1, state.ending.t / 1.8);
    if (state.ending.t >= 2.1 && !state.ending.shown) {
      state.ending.shown = true;
      showEndCard(state.ending.kind);
    }
  }

  for (const side of ['west', 'east']) {
    const doorTarget = world.doors[side] === 'shut' ? 1 : 0;
    state.doorAnim[side] += (doorTarget - state.doorAnim[side]) * Math.min(1, dt * 9);
    const lampTarget = world.lamps[side] > 0 ? 1 : 0;
    state.lampAnim[side] += (lampTarget - state.lampAnim[side]) * Math.min(1, dt * 14);
  }

  hud.update(world);
}

function render(dt) {
  const world = state.world || idleWorld;
  const rect = stage.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sizeCanvas(roomCanvas, rect.width, rect.height, dpr);
  drawLampRoom(roomCtx, rect.width, rect.height, dpr, {
    world,
    time: state.time,
    door: state.doorAnim,
    lamp: state.lampAnim,
    dawn: state.dawn,
    lost: state.lost,
  });

  if (mirrorPanel.isOpen) {
    mirrorPanel.sync(world);
    mirrorPanel.draw(world, dt, Math.floor(state.time * 16));
  }
}

let lastTs = 0;
function loop(timestamp) {
  const dt = lastTs ? Math.min(0.06, (timestamp - lastTs) / 1000) : 0;
  lastTs = timestamp;
  state.time += dt;
  update(dt);
  render(dt);
  requestAnimationFrame(loop);
}

// -- wiring ----------------------------------------------------------------

function blurAndAct(node, action) {
  node.addEventListener('click', () => {
    node.blur();
    action();
  });
}

blurAndAct(document.getElementById('westDoor'), () => actDoor('west'));
blurAndAct(document.getElementById('eastDoor'), () => actDoor('east'));
blurAndAct(document.getElementById('westLamp'), () => actLamp('west'));
blurAndAct(document.getElementById('eastLamp'), () => actLamp('east'));
blurAndAct(document.getElementById('mirrorsBtn'), actMirrors);
blurAndAct(document.getElementById('mirrorClose'), actMirrors);
blurAndAct(document.getElementById('muteBtn'), toggleMute);
blurAndAct(document.getElementById('pauseBtn'), togglePause);

bindControls({
  onDoor: actDoor,
  onLamp: actLamp,
  onMirrors: actMirrors,
  onMute: toggleMute,
  onPause: togglePause,
});

window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('keydown', () => audio.unlock());

document.getElementById('portraitClose').addEventListener('click', () => {
  state.portraitDismissed = true;
  portraitTip.hidden = true;
});

const portraitQuery = window.matchMedia('(orientation: portrait) and (max-width: 820px)');
function updatePortraitTip() {
  portraitTip.hidden = !(portraitQuery.matches && !state.portraitDismissed);
}
if (portraitQuery.addEventListener) portraitQuery.addEventListener('change', updatePortraitTip);

// Pause the accumulator when the page comes back, so the keeper does not lose
// a minute of the night while the tab was hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    lastTs = 0;
    state.acc = 0;
  }
});

hud.setMuted(audio.muted);
hud.setNight(null);
hud.update(idleWorld);
updatePortraitTip();
openTitle();
requestAnimationFrame(loop);

// A small hook for the verification runs (#dev). It exposes the simulation so a
// test can drive a whole night without waiting six real minutes.
const devMode =
  window.location.hash === '#dev' || new URLSearchParams(window.location.search).has('dev');
if (devMode) {
  window.__lantern = { state, engine, startNight, startLong, openTitle, mirrorPanel };
}
