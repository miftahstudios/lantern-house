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

// Which shadow, if any, stands in a doorway or the blind spot beside it.
export function doorwayShadow(world, side) {
  for (const id of SHADOW_ORDER) {
    const shadow = world.shadows[id];
    if (!shadow.active) continue;
    const def = SHADOWS[id];
    if (def.kind === 'veiled') {
      if (side === 'west' && shadow.state === 'dash') return id;
      continue;
    }
    if (def.doorSide !== side) continue;
    if (shadow.state === 'door' || shadow.state === 'enter' || shadow.state === 'knock') {
      return id;
    }
  }
  return null;
}

// The Keeper's Shadow stays out of the door lamp until it is about to step in.
export function doorwayShadowVisible(world, side) {
  for (const id of SHADOW_ORDER) {
    const shadow = world.shadows[id];
    if (!shadow.active) continue;
    const def = SHADOWS[id];
    if (def.kind === 'veiled') {
      if (side === 'west' && shadow.state === 'dash' && shadow.timer < ticksFor(1.2)) return id;
      continue;
    }
    if (def.doorSide !== side) continue;
    if (shadow.state === 'door' || shadow.state === 'knock') return id;
    if (shadow.state === 'enter') {
      if (def.kind === 'keeper' && shadow.timer > ticksFor(1.0)) continue;
      return id;
    }
  }
  return null;
}

export function canUseDoors(world) {
  return world.phase === 'play' && !world.mirrorsUp && !world.powerOut;
}

export function canFlashLamp(world, side) {
  if (world.phase !== 'play' || world.mirrorsUp || world.powerOut) return false;
  // A shadow already standing in the open doorway is seen, so the lamp is off.
  // The Keeper's Shadow stays out of that light until it is about to step in.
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
  if (world.lamps.west > 0) world.lamps.west -= 1;
  if (world.lamps.east > 0) world.lamps.east -= 1;
  if (world.oilTremble > 0) world.oilTremble -= 1;

  for (const id of SHADOW_ORDER) {
    if (world.phase !== 'play') break;
    updateShadow(world, world.shadows[id]);
  }
  if (world.phase !== 'play') return world.phase;

  if (!world.powerOut) {
    world.oil -= usageUnits(world);
    if (world.oil <= 0) {
      world.oil = 0;
      world.powerOut = true;
      world.mirrorsUp = false;
      world.doors.west = 'open';
      world.doors.east = 'open';
      emit(world, 'powerOut', {});
    }
  }

  if (world.tick >= world.totalTicks) win(world);
  return world.phase;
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
    lose(world, shadow.id);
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
    shadow.index = lastIndex;
    shadow.room = route[lastIndex].room;
    shadow.state = 'door';
    arriveAtDoor(world, shadow, def, tune);
    return;
  }

  shadow.index += 1;
  const step = route[shadow.index];
  shadow.room = step.room;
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
      shadow.state = 'wait';
      shadow.stage = 0;
      shadow.timer = ticksFor(tune.stageSeconds);
      shadow.hold = 0;
      return;
    }
    lose(world, shadow.id);
    return;
  }

  if (shadow.state === 'knock') {
    if (shadow.timer > 0) {
      shadow.timer -= 1;
      return;
    }
    shadow.state = 'wait';
    shadow.stage = 0;
    shadow.timer = ticksFor(tune.stageSeconds);
    shadow.hold = 0;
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
    emit(world, 'veilStage', { stage: shadow.stage });
    return;
  }

  // Stage four: the next timer sends it down the west passage.
  shadow.state = 'dash';
  shadow.timer = ticksFor(tune.dash);
  shadow.pace = ticksFor(0.35);
  emit(world, 'dashStart', {});
}

function win(world) {
  if (world.phase !== 'play') return;
  world.phase = 'won';
  world.score = Math.round(oilPercent(world)) * 10;
  emit(world, 'dawn', { score: world.score });
}

function lose(world, shadowId) {
  if (world.phase !== 'play') return;
  world.phase = 'lost';
  world.lostTo = shadowId;
  world.doors.west = 'open';
  world.doors.east = 'open';
  world.mirrorsUp = false;
  emit(world, 'lampsOut', { shadow: shadowId });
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
    shadows,
  };
}

export function clockLabel(world) {
  const hour = Math.floor(world.tick / (TPS * NIGHT_TUNING.secondsPerHour));
  if (world.tick >= world.totalTicks) return '6 AM';
  return hour === 0 ? '12 AM' : `${hour} AM`;
}
