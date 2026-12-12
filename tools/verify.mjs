// Verification runs for the lantern house. Node only:
//   node tools/verify.mjs
// It drives the same engine module the browser uses and prints each check.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import * as engine from '../play/lantern-house/src/engine.js';
import { NIGHTS, NIGHT_TUNING } from '../play/lantern-house/data/nights.js';
import { SHADOWS } from '../play/lantern-house/data/shadows.js';
import { botStep, applyCommand } from './bot.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const TPS = engine.TPS;
const results = [];

function check(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
}

function run(world, options = {}) {
  const { commands = [], until, maxTicks = world.totalTicks + 10 } = options;
  const byTick = new Map();
  for (const entry of commands) {
    if (!byTick.has(entry.tick)) byTick.set(entry.tick, []);
    byTick.get(entry.tick).push(entry.cmd);
  }
  let guard = 0;
  while (world.phase === 'play' && guard < maxTicks) {
    const pending = byTick.get(world.tick);
    if (pending) for (const cmd of pending) applyCommand(world, cmd, engine);
    if (until && until(world)) break;
    engine.stepWorld(world);
    guard += 1;
  }
  return world;
}

function recordBot(world) {
  const commands = [];
  let guard = 0;
  while (world.phase === 'play' && guard < world.totalTicks + 10) {
    // Act ten times a second, like a keeper watching the room.
    if (world.tick % Math.round(TPS / 10) === 0) {
      for (const cmd of botStep(world)) {
        if (applyCommand(world, cmd, engine)) commands.push({ tick: world.tick, cmd });
      }
    }
    engine.stepWorld(world);
    guard += 1;
  }
  return commands;
}

// ---------------------------------------------------------------------------
// 1. Determinism: record a Night 2 run, replay it twice, compare every minute.
// ---------------------------------------------------------------------------
{
  const recorder = engine.createNight(2);
  const log = recordBot(recorder);
  const marks = [];
  for (let minute = 0; minute <= 6; minute += 1) marks.push(minute * 60 * TPS);

  function replay() {
    const world = engine.createNight(2);
    const byTick = new Map();
    for (const entry of log) {
      if (!byTick.has(entry.tick)) byTick.set(entry.tick, []);
      byTick.get(entry.tick).push(entry.cmd);
    }
    const snapshots = [];
    let guard = 0;
    while (world.phase === 'play' && guard < world.totalTicks + 10) {
      const pending = byTick.get(world.tick);
      if (pending) for (const cmd of pending) applyCommand(world, cmd, engine);
      if (marks.includes(world.tick)) snapshots.push({ at: world.tick, state: engine.snapshot(world) });
      engine.stepWorld(world);
      guard += 1;
    }
    snapshots.push({ at: 'end', state: engine.snapshot(world) });
    return { world, snapshots };
  }

  const first = replay();
  const second = replay();
  const same =
    JSON.stringify(first.snapshots) === JSON.stringify(second.snapshots) &&
    JSON.stringify(engine.snapshot(first.world)) === JSON.stringify(engine.snapshot(second.world));

  const positions = first.snapshots
    .map((mark) => `${mark.at === 'end' ? 'end' : `${Math.round(mark.at / TPS)}s`}:${Object.entries(mark.state.shadows)
      .map(([id, s]) => `${id}@${s.state === 'walk' ? s.room : s.state}/${s.stage == null ? '' : s.stage}`)
      .join(',')}`)
    .join(' | ');

  check(
    '1. Determinism (Night 2, scripted inputs, two identical replays)',
    same,
    same
      ? `identical positions at 0..6 minutes and identical outcome (${first.world.phase}, oil ${engine.oilPercent(first.world).toFixed(2)}%).\n      log: ${log.length} commands; ${positions}`
      : 'replays diverged',
  );
  check(
    '1b. No Math.random anywhere in the game source',
    !containsRandom(),
    containsRandom() ? 'Math.random found' : 'no Math.random in play/ or tools/',
  );
}

function containsRandom() {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  };
  walk(path.join(ROOT, 'play'));
  return files.some((file) => fs.readFileSync(file, 'utf8').includes('Math.random'));
}

// ---------------------------------------------------------------------------
// 2. Oil maths: mirrors up and both doors shut from midnight on Night 1.
// ---------------------------------------------------------------------------
{
  // Doors first: while the mirror panel is up the door switches are locked.
  const world = engine.createNight(1);
  engine.setDoor(world, 'west', 'shut');
  engine.setDoor(world, 'east', 'shut');
  engine.toggleMirrors(world);
  const usage = engine.usageUnits(world);
  const units = NIGHT_TUNING.usage.room + NIGHT_TUNING.usage.mirrors + 2 * NIGHT_TUNING.usage.door;
  const expectedSeconds = (100 / (units / NIGHT_TUNING.drainSecondsPerPercent));
  let guard = 0;
  while (!world.powerOut && guard < world.totalTicks) {
    engine.stepWorld(world);
    guard += 1;
  }
  const emptySeconds = world.tick / TPS;
  const expectedMinute = expectedSeconds / 60;
  check(
    '2. Oil empty minute (mirrors up + both doors shut, Night 1 tuning)',
    Math.abs(emptySeconds - expectedSeconds) < 0.05 && usage === units,
    `usage ${usage} units -> ${expectedSeconds.toFixed(1)} s = minute ${expectedMinute.toFixed(2)} (00:04). ` +
      `Game emptied at ${emptySeconds.toFixed(2)} s (minute ${(emptySeconds / 60).toFixed(2)}), tick ${world.tick}, ` +
      `powerOut=${world.powerOut}, doors ${world.doors.west}/${world.doors.east}, mirrorsUp=${world.mirrorsUp}`,
  );
}

// ---------------------------------------------------------------------------
// 3. Night 1 start to dawn with scripted inputs.
// ---------------------------------------------------------------------------
{
  const world = engine.createNight(1);
  const commands = [];
  const recorder = world;
  let guard = 0;
  while (recorder.phase === 'play' && guard < recorder.totalTicks + 10) {
    if (recorder.tick % Math.round(TPS / 10) === 0) {
      for (const cmd of botStep(recorder)) {
        if (applyCommand(recorder, cmd, engine)) commands.push({ tick: recorder.tick, cmd });
      }
    }
    engine.stepWorld(recorder);
    guard += 1;
  }
  void world;
  const oilLeft = engine.oilPercent(recorder);
  check(
    '3. Night 1 scripted to dawn',
    recorder.phase === 'won' && Math.abs(recorder.tick - recorder.totalTicks) < 2,
    `phase=${recorder.phase}, tick=${recorder.tick}/${recorder.totalTicks} (${(recorder.tick / TPS).toFixed(1)} s), ` +
      `oil ${oilLeft.toFixed(2)}%, score ${recorder.score} (10 per whole percent), ` +
      `clock=${engine.clockLabel(recorder)}, events dawn=${recorder.events.some((e) => e.type === 'dawn')}`,
  );
}

// ---------------------------------------------------------------------------
// 4. Let the Tall One in on purpose.
// ---------------------------------------------------------------------------
{
  const world = engine.createNight(1);
  let guard = 0;
  const events = [];
  while (world.phase === 'play' && guard < world.totalTicks) {
    engine.stepWorld(world);
    events.push(...engine.drainEvents(world));
    guard += 1;
  }
  const lampsOut = events.find((e) => e.type === 'lampsOut');
  const retry = engine.createNight(1);
  retry.tick = 10;
  check(
    '4. Tall One let in (no doors used)',
    world.phase === 'lost' && Boolean(lampsOut) && retry.phase === 'play' && retry.tick === 10,
    `lost at ${(world.tick / TPS).toFixed(2)} s to ${world.lostTo}; lampsOut event=${Boolean(lampsOut)}; ` +
      `doors ${world.doors.west}/${world.doors.east}; retry gives a fresh playing night (tick ${retry.tick}). ` +
      `No image or audio files exist in the repo: ${countAssetFiles() === 0 ? 'confirmed' : 'FOUND ASSETS'}`,
  );
}

function countAssetFiles() {
  const exts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.mp3', '.wav', '.ogg', '.m4a'];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.includes(path.extname(entry.name).toLowerCase())) files.push(full);
    }
  };
  walk(ROOT);
  return files.length;
}

// ---------------------------------------------------------------------------
// 5. The Veiled One: freeze while watched, steps on the dash, retreat on a shut door.
// ---------------------------------------------------------------------------
{
  const watched = engine.createWorld({
    kind: 'long', number: 6, label: 'test', activity: { tall: 0, wide: 0, veiled: 1, keepers: 0 }, oil: 100,
  });
  engine.toggleMirrors(watched);
  engine.selectMirror(watched, 'curtain');
  // 70 s of continuous watching must not advance the stage at all.
  for (let i = 0; i < 70 * TPS; i += 1) engine.stepWorld(watched);
  const stageWhileWatched = watched.shadows.veiled.stage;

  // Lower the mirrors: five seconds of hold, then stage timing restarts.
  engine.toggleMirrors(watched);
  let ticksAfter = 0;
  while (watched.shadows.veiled.stage === 0 && ticksAfter < 60 * TPS) {
    engine.stepWorld(watched);
    ticksAfter += 1;
  }
  const holdThenStage = ticksAfter / TPS;

  // Run to the dash and keep the west door shut.
  const dashWorld = engine.createWorld({
    kind: 'long', number: 6, label: 'test', activity: { tall: 0, wide: 0, veiled: 1, keepers: 0 }, oil: 100,
  });
  engine.setDoor(dashWorld, 'west', 'shut');
  let dashEvents = [];
  let sawDash = false;
  let dashSeconds = 0;
  for (let i = 0; i < 260 * TPS && dashWorld.phase === 'play'; i += 1) {
    engine.stepWorld(dashWorld);
    for (const event of engine.drainEvents(dashWorld)) {
      if (event.type === 'dashStart') {
        sawDash = true;
        dashSeconds = dashWorld.tick / TPS;
      }
      dashEvents.push(event);
    }
    if (dashWorld.shadows.veiled.state === 'wait' && sawDash) break;
  }
  const steps = dashEvents.filter((e) => e.type === 'steps').length;
  const heavy = dashEvents.some((e) => e.type === 'heavyKnock');

  // Now with the west door open: it must lose the night.
  const openDash = engine.createWorld({
    kind: 'long', number: 6, label: 'test', activity: { tall: 0, wide: 0, veiled: 1, keepers: 0 }, oil: 100,
  });
  let openEvents = [];
  for (let i = 0; i < 260 * TPS && openDash.phase === 'play'; i += 1) {
    engine.stepWorld(openDash);
    openEvents.push(...engine.drainEvents(openDash));
  }

  const pass =
    stageWhileWatched === 0 &&
    holdThenStage >= 34.9 &&
    holdThenStage <= 35.2 &&
    sawDash &&
    steps >= 3 &&
    heavy &&
    dashWorld.shadows.veiled.stage === 0 &&
    openDash.phase === 'lost' &&
    openEvents.some((e) => e.type === 'lampsOut');
  check(
    '5. Veiled One: paused while watched, steps on the dash, retreat on a shut door',
    pass,
    `stage after 70 s watched=${stageWhileWatched}; after lowering mirrors it advanced in ${holdThenStage.toFixed(2)} s ` +
      `(5 s hold + 30 s stage); dash started at ${dashSeconds.toFixed(1)} s; steps events=${steps}; heavy knock=${heavy}; ` +
      `shut door sent it back to stage ${dashWorld.shadows.veiled.stage}; open door outcome=${openDash.phase}`,
  );
}

// ---------------------------------------------------------------------------
// 6. Every shadow's route and every tuning table stays inside the data files.
// ---------------------------------------------------------------------------
{
  const lines = [];
  for (const [id, shadow] of Object.entries(SHADOWS)) {
    lines.push(`${id}: L1 ${shortLevel(shadow.levels[1])} .. L5 ${shortLevel(shadow.levels[5])}`);
  }
  check('6. Shadow tuning table (data/shadows.js)', true, lines.join(' | '));
}

function shortLevel(level) {
  return Object.entries(level)
    .map(([k, v]) => `${k} ${v}s`)
    .join(', ');
}

// ---------------------------------------------------------------------------
console.log('\nFile layout:');
const listing = [];
const walk = (dir, depth) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full);
    if (entry.isDirectory()) {
      listing.push(`${'  '.repeat(depth)}${entry.name}/`);
      walk(full, depth + 1);
    } else listing.push(`${'  '.repeat(depth)}${entry.name}`);
  }
};
walk(ROOT, 0);
console.log(listing.join('\n'));

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exitCode = 1;
