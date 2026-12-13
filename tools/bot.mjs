// Two scripted keepers used by the verification runs. Both are plain functions
// of the simulation, so a run can record its commands once and replay them.
import { SHADOWS } from '../play/lantern-house/data/shadows.js';

const WALKER_IDS = ['tall', 'wide', 'keepers'];

function sideTargets(world, side) {
  return WALKER_IDS.map((id) => world.shadows[id]).filter(
    (shadow) => shadow.active && SHADOWS[shadow.id].doorSide === side,
  );
}

// The perfect keeper. It reads the simulation itself and shuts a door only for
// the moments something stands at it.
export function botStep(world) {
  const commands = [];
  if (world.powerOut || world.phase !== 'play') return commands;
  for (const side of ['west', 'east']) {
    const targets = sideTargets(world, side);
    let danger = targets.some((s) => s.state === 'door' || s.state === 'enter');
    // The Veiled One dashes down the west passage: hold that door until it hits.
    if (side === 'west' && world.shadows.veiled.state === 'dash') danger = true;
    if (world.doors[side] === 'open' && danger) {
      commands.push({ type: 'door', side, state: 'shut' });
    } else if (world.doors[side] === 'shut' && !danger) {
      commands.push({ type: 'door', side, state: 'open' });
    }
  }
  return commands;
}

// The careful keeper. It plays like a person: it lifts the mirrors for a quick
// look at one room at a time, and acts only on what it can see (that view, or a
// shadow standing in an open doorway) and hear (knocks, chimes, running steps),
// half a second after noticing. It keeps a door shut until the door lamp shows
// that the shadow has gone. Give `hear` every event the engine emits.
const GLANCE_EVERY = 3; // seconds with the panel down between two looks
const LOOK_SECONDS = 1; // seconds on one view
const REACT_SECONDS = 0.5;
const CHIME_HOLD = 2; // seconds the east door stays shut after a chime

export function carefulKeeper(engine, active) {
  const at = (seconds) => engine.ticksFor(seconds);
  const rooms = [];
  if (active.tall) rooms.push('westCorner');
  if (active.wide) rooms.push('eastCorner');
  if (active.veiled) rooms.push('curtain', 'curtain');
  const plan = { west: null, east: null }; // { shutAt, openAt } in ticks
  let glances = 0;
  let glanceAt = at(2);
  let lowerAt = 0;

  function shut(side, tick, openAt = Infinity) {
    const current = plan[side];
    if (!current) plan[side] = { shutAt: tick + at(REACT_SECONDS), openAt };
    else current.openAt = Math.max(current.openAt, openAt);
  }

  function hear(event, world) {
    const { tick } = world;
    if (event.type === 'dashStart') shut('west', tick);
    if (event.type === 'chime') shut('east', tick, tick + at(REACT_SECONDS + CHIME_HOLD));
    const side = event.door;
    const hit = event.type === 'knock' || event.type === 'heavyKnock';
    const dashing = side === 'west' && event.type === 'knock' && world.shadows.veiled.state === 'dash';
    if (hit && plan[side] && !dashing) plan[side].openAt = tick;
  }

  function step(world) {
    const out = [];
    const { tick } = world;
    if (world.powerOut || world.phase !== 'play') return out;

    if (world.mirrorsUp) {
      const urgent = ['west', 'east'].some((s) => plan[s] && tick >= plan[s].shutAt && world.doors[s] === 'open');
      if (urgent || tick >= lowerAt) {
        out.push({ type: 'mirrors', up: false });
        glanceAt = tick + at(GLANCE_EVERY);
      }
      return out;
    }

    let busy = false;
    for (const side of ['west', 'east']) {
      if (world.doors[side] === 'open' && engine.doorwayShadowVisible(world, side)) shut(side, tick);
      const entry = plan[side];
      if (!entry) continue;
      busy = true;
      if (world.doors[side] === 'open') {
        if (tick >= entry.shutAt) out.push({ type: 'door', side, state: 'shut' });
      } else if (tick >= entry.openAt) {
        // Flash the lamp: if it is still out there, look again half a second later.
        out.push({ type: 'lamp', side });
        if (engine.doorwayShadowVisible(world, side)) entry.openAt = tick + at(REACT_SECONDS);
        else {
          out.push({ type: 'door', side, state: 'open' });
          plan[side] = null;
        }
      }
    }
    if (!busy && tick >= glanceAt) {
      out.push({ type: 'mirrors', up: true }, { type: 'select', room: rooms[glances % rooms.length] });
      glances += 1;
      lowerAt = tick + at(LOOK_SECONDS);
    }
    return out;
  }

  return { step, hear };
}

export function applyCommand(world, cmd, engine) {
  if (cmd.type === 'door') return engine.setDoor(world, cmd.side, cmd.state);
  if (cmd.type === 'mirrors') {
    if (world.mirrorsUp !== cmd.up) return engine.toggleMirrors(world);
    return false;
  }
  if (cmd.type === 'select') return engine.selectMirror(world, cmd.room);
  if (cmd.type === 'lamp') return engine.flashLamp(world, cmd.side);
  return false;
}

// Plays a whole night with one of the keepers, ten looks a second, and returns
// what happened plus the recorded commands.
export function playNight(engine, world, kind = 'perfect') {
  const active = {};
  for (const [id, s] of Object.entries(world.shadows)) active[id] = s.active;
  const careful = kind === 'careful' ? carefulKeeper(engine, active) : null;
  const commands = [];
  const events = [];
  let units = 0;
  while (world.phase === 'play') {
    if (world.tick % 5 === 0) {
      for (const cmd of careful ? careful.step(world) : botStep(world)) {
        if (applyCommand(world, cmd, engine)) commands.push({ tick: world.tick, cmd });
      }
    }
    units += engine.usageUnits(world);
    engine.stepWorld(world);
    for (const event of engine.drainEvents(world)) {
      events.push({ ...event, tick: world.tick });
      if (careful) careful.hear(event, world);
    }
  }
  return {
    commands,
    events,
    phase: world.phase,
    lostTo: world.lostTo,
    lostBy: world.lostBy,
    seconds: world.tick / engine.TPS,
    oil: engine.oilPercent(world),
    averageUnits: units / world.tick,
  };
}
