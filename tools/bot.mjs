// A small scripted keeper used by the verification runs.
// It reads only the simulation state, so its inputs are reproducible: a run can
// record its commands once and replay them as a fixed command table.
import { SHADOWS } from '../play/lantern-house/data/shadows.js';

const WALKER_IDS = ['tall', 'wide', 'keepers'];

function sideTargets(world, side) {
  const out = [];
  for (const id of WALKER_IDS) {
    const shadow = world.shadows[id];
    if (!shadow.active) continue;
    if (SHADOWS[id].doorSide !== side) continue;
    out.push(shadow);
  }
  return out;
}

export function botStep(world) {
  const commands = [];
  for (const side of ['west', 'east']) {
    const targets = sideTargets(world, side);
    const dangerous = targets.some((s) => s.state === 'door' || s.state === 'enter');
    const knocking = targets.some((s) => s.state === 'knock');

    if (world.doors[side] === 'open' && dangerous) {
      commands.push({ type: 'door', side, state: 'shut' });
    } else if (world.doors[side] === 'shut' && knocking) {
      commands.push({ type: 'door', side, state: 'open' });
    }
  }

  // The Veiled One dashes down the west passage: shut that door and hold it.
  const veiled = world.shadows.veiled;
  if (veiled.active && veiled.state === 'dash' && world.doors.west === 'open') {
    commands.push({ type: 'door', side: 'west', state: 'shut' });
  }
  return commands;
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
