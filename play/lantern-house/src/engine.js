// The lantern house simulation. No DOM, no timers, no randomness.
// The UI and the verification scripts both drive this same module one fixed
// tick at a time, so the same inputs always produce the same night.

import { SHADOWS, SHADOW_ORDER } from '../data/shadows.js';
import { NIGHT_TUNING, NIGHTS, LONG_NIGHT } from '../data/nights.js';
import { MIRROR_ROOMS } from '../data/rooms.js';

export const TPS = NIGHT_TUNING.ticksPerSecond;
export const OIL_TICKS_PER_PERCENT = NIGHT_TUNING.oilTicksPerPercent;
export const OIL_FULL = NIGHT_TUNING.oilFullPercent * OIL_TICKS_PER_PERCENT;
export const TOTAL_TICKS = Math.round(
  NIGHT_TUNING.hours * NIGHT_TUNING.secondsPerHour * TPS,
);

export function ticksFor(seconds) {
  return Math.max(0, Math.round(seconds * TPS));
}

export function createNight(number) {
  const tuning = NIGHTS.find((night) => night.id === number);
  if (!tuning) throw new Error(`Unknown night ${number}`);
  return createWorld({
    kind: 'night',
    number,
    label: tuning.name,
    subtitle: tuning.subtitle,
    activity: tuning.activity,
    oil: tuning.oil,
    hints: tuning.hints,
  });
}

export function createLongNight(activity) {
  return createWorld({
    kind: 'long',
    number: LONG_NIGHT.id,
    label: LONG_NIGHT.name,
    subtitle: LONG_NIGHT.subtitle,
    activity,
    oil: LONG_NIGHT.oil,
    hints: [],
  });
}

export function createWorld(config) {
  const world = {
    kind: config.kind,
    number: config.number,
    label: config.label,
    subtitle: config.subtitle || '',
    hints: config.hints || [],
    tick: 0,
    totalTicks: TOTAL_TICKS,
    oil: Math.round(config.oil * OIL_TICKS_PER_PERCENT),
    powerOut: false,
    phase: 'play',
    lostTo: null,
    lostBy: null,
    // A shadow that got in while the mirror panel was up, waiting for it to drop.
    entered: null,
    // Ticks since the flask ran dry, or null while there is still oil.
    outage: null,
    // Static bursts on the mirror views, by room id.
    statics: {},
    doors: { west: 'open', east: 'open' },
    mirrorsUp: false,
    mirrorRoom: 'store',
    lamps: { west: 0, east: 0 },
    oilTremble: 0,
    events: [],
    shadows: {},
  };
  const activity = config.activity || {};
  for (const id of SHADOW_ORDER) {
    world.shadows[id] = createShadow(id, activity[id] || 0);
  }
  return world;
}

function createShadow(id, level) {
  const def = SHADOWS[id];
  const clamped = Math.min(5, Math.max(0, level | 0));
  const active = clamped > 0;
  const tune = active ? def.levels[clamped] : null;
  if (def.kind === 'veiled') {
    return {
      id,
      level: clamped,
      active,
      state: 'wait',
      stage: 0,
      timer: active ? ticksFor(tune.stageSeconds) : 0,
      hold: 0,
      pace: 0,
    };
  }
  return {
    id,
    level: clamped,
    active,
    state: 'walk',
    index: 0,
    room: def.route[0].room,
    timer: active ? ticksFor(tune.opportunity) : 0,
    linger: 0,
  };
}

// -- helpers ----------------------------------------------------------------

export function emit(world, type, data) {
  world.events.push({ type, ...data });
}

export function drainEvents(world) {
  if (!world.events.length) return [];
  return world.events.splice(0, world.events.length);
}

export function elapsedSeconds(world) {
  return world.tick / TPS;
}

export function oilPercent(world) {
  return world.oil / OIL_TICKS_PER_PERCENT;
}

export function usageUnits(world) {
  if (world.powerOut || world.phase !== 'play') return 0;
  let units = NIGHT_TUNING.usage.room;
  if (world.mirrorsUp) units += NIGHT_TUNING.usage.mirrors;
  if (world.doors.west === 'shut') units += NIGHT_TUNING.usage.door;
  if (world.doors.east === 'shut') units += NIGHT_TUNING.usage.door;
  return units;
}

export function watchingCurtain(world) {
  return world.mirrorsUp && world.mirrorRoom === 'curtain';
}

// Which shadow, if any, can be seen in a doorway. The Keeper's Shadow never
// shows there: its chime and the East Corner mirror are its only tells.
export function doorwayShadowVisible(world, side) {
  // In the dark, and once the night is over, the doorways are empty.
  if (world.powerOut || world.phase !== 'play') return null;
  for (const id of SHADOW_ORDER) {
    const shadow = world.shadows[id];
    if (!shadow.active) continue;
    const def = SHADOWS[id];
    if (def.kind === 'veiled') {
      if (side === 'west' && shadow.state === 'dash' && shadow.timer < ticksFor(1.2)) return id;
      continue;
    }
    if (def.kind === 'keeper' || def.doorSide !== side) continue;
    if (shadow.state === 'door' || shadow.state === 'knock' || shadow.state === 'enter') return id;
  }
  return null;
}

// Once a shadow is inside, the door and lamp buttons are dead.
export function canUseDoors(world) {
  return world.phase === 'play' && !world.mirrorsUp && !world.powerOut && !world.entered;
}

export function canFlashLamp(world, side) {
  if (!canUseDoors(world)) return false;
  // A shadow already standing in the open doorway is seen, so the lamp is off.
  if (world.doors[side] === 'open' && doorwayShadowVisible(world, side)) return false;
  return true;
}

// -- commands ---------------------------------------------------------------

export function toggleDoor(world, side) {
  if (!canUseDoors(world)) return false;
  world.doors[side] = world.doors[side] === 'shut' ? 'open' : 'shut';
  emit(world, 'door', { side, state: world.doors[side] });
  return true;
}

export function setDoor(world, side, state) {
  if (!canUseDoors(world)) return false;
  if (world.doors[side] === state) return false;
  world.doors[side] = state;
  emit(world, 'door', { side, state });
  return true;
}

export function toggleMirrors(world) {
  if (world.phase !== 'play' || world.powerOut) return false;
  world.mirrorsUp = !world.mirrorsUp;
  emit(world, 'mirrors', { up: world.mirrorsUp });
  // Something got in while the panel was up: lowering it is the end.
  if (!world.mirrorsUp && world.entered) lose(world, world.entered.id, 'panelDown');
  return true;
}

export function selectMirror(world, roomId) {
  if (!world.mirrorsUp || !MIRROR_ROOMS.has(roomId)) return false;
  if (world.mirrorRoom === roomId) return true;
  world.mirrorRoom = roomId;
  emit(world, 'mirrorSelect', { room: roomId });
  return true;
}

export function flashLamp(world, side) {
  if (!canFlashLamp(world, side)) return false;
  world.lamps[side] = ticksFor(NIGHT_TUNING.doorLampSeconds);
  emit(world, 'lamp', { side });
  return true;
}

// -- simulation -------------------------------------------------------------

export function stepWorld(world) {
  if (world.phase !== 'play') return world.phase;
  if (world.tick >= world.totalTicks) {
    win(world);
    return world.phase;
  }

  world.tick += 1;
  // Dawn wins every tie: nothing can take the night on its last tick.
  if (world.tick >= world.totalTicks) {
    win(world);
    return world.phase;
  }
  stepStatics(world);
  if (world.powerOut) {
    stepOutage(world);
    return world.phase;
  }
  if (world.lamps.west > 0) world.lamps.west -= 1;
  if (world.lamps.east > 0) world.lamps.east -= 1;
  if (world.oilTremble > 0) world.oilTremble -= 1;

  if (world.entered) {
    // The house holds still. The panel may hide the keeper only for so long.
    world.entered.timer -= 1;
    if (world.entered.timer <= 0) {
      lose(world, world.entered.id, 'panelPulled');
      return world.phase;
    }
  } else {
    for (const id of SHADOW_ORDER) {
      if (world.phase !== 'play' || world.entered) break;
      updateShadow(world, world.shadows[id]);
    }
    if (world.phase !== 'play') return world.phase;
  }

  world.oil -= usageUnits(world);
  if (world.oil <= 0) runDry(world);
  return world.phase;
}

// The flask is empty: lamps dead, doors open, panel down.
function runDry(world) {
  world.oil = 0;
  world.powerOut = true;
  world.mirrorsUp = false;
  world.doors.west = 'open';
  world.doors.east = 'open';
  world.lamps.west = 0;
  world.lamps.east = 0;
  emit(world, 'powerOut', {});
  // A shadow already inside was only waiting for the panel to drop.
  if (world.entered) lose(world, world.entered.id, 'panelPulled');
  else world.outage = 0;
}

// The dark beat after the flask runs dry. Only the Keeper's Shadow moves in it,
// on a fixed timeline, even on nights when it was asleep.
function stepOutage(world) {
  world.outage += 1;
  for (const at of NIGHT_TUNING.oilOut.chimesAt) {
    if (world.outage === ticksFor(at)) emit(world, 'chime', { soft: true });
  }
  if (world.outage >= ticksFor(NIGHT_TUNING.oilOut.scareAt)) lose(world, 'keepers', 'oilOut');
}

// A shadow's panel-down entry ends the night. With the panel up it is inside,
// unseen, until the panel drops.
function enterRoom(world, shadow) {
  if (world.mirrorsUp) {
    world.entered = { id: shadow.id, timer: ticksFor(NIGHT_TUNING.panelLimitSeconds) };
    return;
  }
  lose(world, shadow.id, 'door');
}

// A move in a mirrored room puts a burst of static on that room's view. It can
// still be caught for a few seconds after the move, then it is gone.
function markStatic(world, roomId) {
  if (!MIRROR_ROOMS.has(roomId)) return;
  world.statics[roomId] = {
    burst: ticksFor(NIGHT_TUNING.staticBurst.seconds),
    fresh: ticksFor(NIGHT_TUNING.staticBurst.catchSeconds),
  };
}

function stepStatics(world) {
  for (const [roomId, mark] of Object.entries(world.statics)) {
    mark.fresh -= 1;
    if (world.mirrorsUp && world.mirrorRoom === roomId) mark.burst -= 1;
    // A burst that has started on screen always plays to its end.
    const started = mark.burst < ticksFor(NIGHT_TUNING.staticBurst.seconds);
    if (mark.burst <= 0 || (mark.fresh <= 0 && !started)) delete world.statics[roomId];
  }
}

// How strong the static burst is on the view being watched: 1 at first, 0 when over.
export function staticLevel(world) {
  const mark = world.mirrorsUp ? world.statics[world.mirrorRoom] : null;
  return mark ? mark.burst / ticksFor(NIGHT_TUNING.staticBurst.seconds) : 0;
}

function updateShadow(world, shadow) {
  if (!shadow.active) return;
  const def = SHADOWS[shadow.id];
  if (def.kind === 'veiled') updateVeiled(world, shadow, def);
  else updateWalker(world, shadow, def);
}

function updateWalker(world, shadow, def) {
  const tune = def.levels[shadow.level];
  const route = def.route;
  const lastIndex = route.length - 1;
  const doorShut = world.doors[def.doorSide] === 'shut';

  if (shadow.state === 'knock') {
    if (shadow.timer > 0) {
      shadow.timer -= 1;
      return;
    }
    shadow.state = 'walk';
    shadow.index = def.retreatIndex;
    shadow.room = route[def.retreatIndex].room;
    markStatic(world, shadow.room);
    shadow.timer = ticksFor(tune.opportunity);
    shadow.linger = 0;
    return;
  }

  if (shadow.state === 'enter') {
    if (doorShut) {
      // The keeper got the door shut during the grace window.
      if (def.kind !== 'keeper') emit(world, 'knock', { door: def.doorSide, heavy: false });
      shadow.state = 'knock';
      shadow.timer = ticksFor(tune.knockWait);
      return;
    }
    if (shadow.timer > 0) {
      shadow.timer -= 1;
      return;
    }
    enterRoom(world, shadow);
    return;
  }

  // The Keeper's Shadow freezes while the mirror panel is up.
  if (def.movesOnlyWhenMirrorsDown && world.mirrorsUp) return;

  if (shadow.timer > 0) {
    shadow.timer -= 1;
    return;
  }

  if (shadow.index >= lastIndex - 1) {
    if (shadow.linger > 0) {
      shadow.linger -= 1;
      shadow.timer = ticksFor(tune.opportunity);
      return;
    }
    markStatic(world, shadow.room);
    shadow.index = lastIndex;
    shadow.room = route[lastIndex].room;
    shadow.state = 'door';
    arriveAtDoor(world, shadow, def, tune);
    return;
  }

  markStatic(world, shadow.room);
  shadow.index += 1;
  const step = route[shadow.index];
  shadow.room = step.room;
  markStatic(world, shadow.room);
  if (step.via) {
    world.oilTremble = Math.max(world.oilTremble, ticksFor(2.5));
    emit(world, 'clatter', { room: step.via });
  }
  if (def.kind === 'keeper') emit(world, 'chime', {});
  if (def.lingerRoom && shadow.room === def.lingerRoom) {
    shadow.linger = def.lingerCycles;
  }
  shadow.timer = ticksFor(tune.opportunity);
}

function arriveAtDoor(world, shadow, def, tune) {
  if (def.kind === 'keeper') {
    emit(world, 'chime', {});
    shadow.state = 'enter';
    shadow.timer = ticksFor(tune.enter);
    return;
  }
  if (world.doors[def.doorSide] === 'shut') {
    emit(world, 'knock', { door: def.doorSide, heavy: false });
    shadow.state = 'knock';
    shadow.timer = ticksFor(tune.knockWait);
    return;
  }
  shadow.state = 'enter';
  shadow.timer = ticksFor(tune.grace);
}

function updateVeiled(world, shadow, def) {
  const tune = def.levels[shadow.level];

  if (shadow.state === 'dash') {
    if (shadow.pace > 0) shadow.pace -= 1;
    if (shadow.pace <= 0) {
      emit(world, 'steps', {});
      shadow.pace = ticksFor(0.9);
    }
    if (shadow.timer > 0) {
      shadow.timer -= 1;
      return;
    }
    if (world.doors[def.doorSide] === 'shut') {
      emit(world, 'heavyKnock', { door: def.doorSide });
      // The door holds, but the hit spills oil from the flask.
      world.oil = Math.max(0, world.oil - def.blockedOilPercent * OIL_TICKS_PER_PERCENT);
      emit(world, 'oilHit', { percent: def.blockedOilPercent });
      shadow.state = 'wait';
      shadow.stage = 0;
      shadow.timer = ticksFor(tune.stageSeconds);
      shadow.hold = 0;
      markStatic(world, def.room);
      return;
    }
    enterRoom(world, shadow);
    return;
  }

  // Watching the alcove resets the five-second freeze window every tick.
  if (watchingCurtain(world)) shadow.hold = ticksFor(def.watchedHold);
  if (shadow.hold > 0) {
    shadow.hold -= 1;
    return;
  }
  if (shadow.timer > 0) {
    shadow.timer -= 1;
    return;
  }

  if (shadow.stage < def.stages - 1) {
    shadow.stage += 1;
    shadow.timer = ticksFor(tune.stageSeconds);
    markStatic(world, def.room);
    emit(world, 'veilStage', { stage: shadow.stage });
    return;
  }

  // Stage four: the next timer sends it down the west passage.
  shadow.state = 'dash';
  shadow.timer = ticksFor(tune.dash);
  shadow.pace = ticksFor(0.35);
  markStatic(world, def.room);
  markStatic(world, def.dashRoom);
  emit(world, 'dashStart', {});
}

function win(world) {
  if (world.phase !== 'play') return;
  world.phase = 'won';
  world.score = Math.round(oilPercent(world)) * 10;
  emit(world, 'dawn', { score: world.score });
}

// how: 'door' (walked in), 'panelDown' (the keeper lowered the mirrors),
// 'panelPulled' (the mirrors were pulled down) or 'oilOut' (the dark beat ended).
function lose(world, shadowId, how) {
  if (world.phase !== 'play') return;
  world.phase = 'lost';
  world.lostTo = shadowId;
  world.lostBy = how;
  world.doors.west = 'open';
  world.doors.east = 'open';
  world.mirrorsUp = false;
  emit(world, 'lampsOut', { shadow: shadowId, how });
}

// -- read-only snapshots (UI and verification) ------------------------------

export function snapshot(world) {
  const shadows = {};
  for (const id of SHADOW_ORDER) {
    const shadow = world.shadows[id];
    shadows[id] = {
      active: shadow.active,
      level: shadow.level,
      state: shadow.state,
      room: shadow.room || 'curtain',
      stage: shadow.stage == null ? null : shadow.stage,
    };
  }
  return {
    tick: world.tick,
    second: Math.round((world.tick / TPS) * 100) / 100,
    phase: world.phase,
    oil: Math.round((world.oil / OIL_TICKS_PER_PERCENT) * 1000) / 1000,
    powerOut: world.powerOut,
    doors: { ...world.doors },
    mirrorsUp: world.mirrorsUp,
    mirrorRoom: world.mirrorRoom,
    score: world.score || 0,
    lostTo: world.lostTo,
    lostBy: world.lostBy,
    entered: world.entered ? { ...world.entered } : null,
    outage: world.outage,
    statics: JSON.parse(JSON.stringify(world.statics)),
    shadows,
  };
}

export function clockLabel(world) {
  const hour = Math.floor(world.tick / (TPS * NIGHT_TUNING.secondsPerHour));
  if (world.tick >= world.totalTicks) return '6 AM';
  return hour === 0 ? '12 AM' : `${hour} AM`;
}
