// Verification runs for the lantern house. Node only:
//   node tools/verify.mjs
// It drives the same engine module the browser uses and prints each check.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import * as engine from '../play/lantern-house/src/engine.js';
import { NIGHTS, NIGHT_TUNING, HINT_SECONDS } from '../play/lantern-house/data/nights.js';
import { SHADOWS, SHADOW_ORDER } from '../play/lantern-house/data/shadows.js';
import { SCARES, SCARE_MODES, SCARE_TIMES } from '../play/lantern-house/data/scares.js';
import { createScare, stepScare, scareDone, scarePose } from '../play/lantern-house/src/scare.js';
import { playNight, applyCommand } from './bot.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const TPS = engine.TPS;
const results = [];

function check(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
}

const VEILED_ONLY = { tall: 0, wide: 0, veiled: 1, keepers: 0 };
const KEEPER_ONLY = { tall: 0, wide: 0, veiled: 0, keepers: 1 };

function testWorld(activity, oil = 100) {
  return engine.createWorld({ kind: 'long', number: 6, label: 'test', activity, oil });
}

// Steps until `stop` is true (or the night ends) and returns the events, each
// stamped with its tick.
function stepUntil(world, stop = () => false) {
  const events = [];
  while (world.phase === 'play' && !stop(world)) {
    engine.stepWorld(world);
    for (const event of engine.drainEvents(world)) events.push({ ...event, tick: world.tick });
  }
  return events;
}

const inSeconds = (ticks) => (ticks / TPS).toFixed(2);

// ---------------------------------------------------------------------------
// 1. Determinism: record a Night 2 run, replay it twice, compare every minute.
// ---------------------------------------------------------------------------
{
  const recorder = engine.createNight(2);
  const log = playNight(engine, recorder).commands;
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
  // The same on the busiest night, every tick compared, through a blocked dash,
  // an empty flask and the dark beat.
  const full = () => {
    const world = engine.createNight(5);
    const byTick = new Map();
    for (const entry of hard.commands) byTick.set(entry.tick, [...(byTick.get(entry.tick) || []), entry.cmd]);
    const trace = [];
    while (world.phase === 'play') {
      for (const cmd of byTick.get(world.tick) || []) applyCommand(world, cmd, engine);
      engine.stepWorld(world);
      trace.push(JSON.stringify(engine.snapshot(world)), JSON.stringify(engine.drainEvents(world)));
    }
    return { world, trace: trace.join('\n') };
  };
  const hard = playNight(engine, engine.createNight(5), 'careful');
  const [a, b] = [full(), full()];
  check(
    '1c. Determinism (Night 5, every tick of two replays)',
    a.trace === b.trace && a.world.phase === hard.phase && a.world.tick === hard.seconds * TPS,
    `${hard.commands.length} commands, ${a.world.tick} ticks identical; ended ${a.world.phase} (${a.world.lostBy}) like the recording`,
  );
  check(
    '1b. No Math.random anywhere in the game source',
    !containsRandom(),
    containsRandom() ? 'Math.random found' : `none in ${sourceFiles().length} files under play/`,
  );
}

function sourceFiles() {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|html|css)$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(ROOT, 'play'));
  return files;
}

function containsRandom() {
  return sourceFiles().some((file) => fs.readFileSync(file, 'utf8').includes('Math.random'));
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
    `table: usage ${usage} units x 1% per ${NIGHT_TUNING.drainSecondsPerPercent} s -> ${expectedSeconds.toFixed(1)} s = minute ${expectedMinute.toFixed(2)}. ` +
      `Game emptied at ${emptySeconds.toFixed(2)} s (minute ${(emptySeconds / 60).toFixed(2)}), tick ${world.tick}, ` +
      `powerOut=${world.powerOut}, doors ${world.doors.west}/${world.doors.east}, mirrorsUp=${world.mirrorsUp}`,
  );
}

// ---------------------------------------------------------------------------
// 3. Every night to dawn. The perfect keeper wins them all; a careful keeper,
//    who looks and listens like a person, ends Night 1 with 15 to 40% oil.
// ---------------------------------------------------------------------------
{
  const careful = playNight(engine, engine.createNight(1), 'careful');
  check(
    '3. Night 1: a careful keeper reaches dawn with 15 to 40% oil',
    careful.phase === 'won' && careful.oil >= 15 && careful.oil <= 40,
    `phase=${careful.phase} at ${careful.seconds} s of ${NIGHT_TUNING.hours * NIGHT_TUNING.secondsPerHour} s, oil ${careful.oil.toFixed(2)}%, ` +
      `average use ${careful.averageUnits.toFixed(2)} units`,
  );
  const rows = [];
  let allWon = true;
  const worlds = [
    ...NIGHTS.map((night) => [night.name, () => engine.createNight(night.id)]),
    ['Long Night 5/5/5/5', () => engine.createLongNight({ tall: 5, wide: 5, veiled: 5, keepers: 5 })],
  ];
  for (const [name, make] of worlds) {
    const perfect = playNight(engine, make());
    const person = playNight(engine, make(), 'careful');
    const hits = perfect.events.filter((e) => e.type === 'oilHit').length;
    if (perfect.phase !== 'won' || !(perfect.oil > 0)) allWon = false;
    rows.push(
      `${name}: perfect ${perfect.phase} ${perfect.oil.toFixed(1)}% (${hits} dash hits); ` +
        `careful ${person.phase} ${person.oil.toFixed(1)}%${person.phase === 'lost' ? ` at ${person.seconds} s, ${person.lostBy}` : ''}`,
    );
  }
  check('3b. The perfect keeper survives every night and Long Night 5/5/5/5', allWon, rows.join('\n      '));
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
  const watched = testWorld(VEILED_ONLY);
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
  const expectedHold = SHADOWS.veiled.watchedHold + SHADOWS.veiled.levels[1].stageSeconds;

  // Run to the dash and keep the west door shut.
  const dashWorld = testWorld(VEILED_ONLY);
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
  const openDash = testWorld(VEILED_ONLY);
  let openEvents = [];
  for (let i = 0; i < 260 * TPS && openDash.phase === 'play'; i += 1) {
    engine.stepWorld(openDash);
    openEvents.push(...engine.drainEvents(openDash));
  }

  const pass =
    stageWhileWatched === 0 &&
    Math.abs(holdThenStage - expectedHold) < 0.2 &&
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
      `(table: ${expectedHold} s); dash started at ${dashSeconds.toFixed(1)} s; steps events=${steps}; heavy knock=${heavy}; ` +
      `shut door sent it back to stage ${dashWorld.shadows.veiled.stage}; open door outcome=${openDash.phase}`,
  );
}

// ---------------------------------------------------------------------------
// 6. Entry rules: the open door, the raised panel and the panel limit.
// ---------------------------------------------------------------------------
{
  const inside = (w) => Boolean(w.entered);
  const atDoor = (id) => (w) => w.shadows[id].state === 'enter' || w.shadows[id].state === 'dash';
  const rows = [];
  let pass = true;
  for (const id of SHADOW_ORDER) {
    const activity = { tall: 0, wide: 0, veiled: 0, keepers: 0, [id]: 1 };
    const side = SHADOWS[id].doorSide;

    const open = testWorld(activity);
    const openEvents = stepUntil(open);

    // Panel up before it steps in, held up past the limit.
    const held = testWorld(activity);
    stepUntil(held, atDoor(id));
    engine.toggleMirrors(held);
    stepUntil(held, inside);
    const enteredAt = held.tick;
    const quiet = held.phase === 'play' && held.mirrorsUp;
    const heldEvents = stepUntil(held);

    // The same entry, but the keeper lowers the panel.
    const low = testWorld(activity);
    stepUntil(low, atDoor(id));
    engine.toggleMirrors(low);
    stepUntil(low, inside);
    for (let i = 0; i < TPS; i += 1) engine.stepWorld(low);
    const dead =
      !engine.toggleDoor(low, side) && !engine.setDoor(low, side, 'shut') && !engine.flashLamp(low, side) && !engine.canUseDoors(low);
    const tickBefore = low.tick;
    engine.toggleMirrors(low);
    const lowEvents = engine.drainEvents(low).filter((e) => e.type === 'lampsOut');
    const after = !engine.toggleDoor(low, side) && !engine.toggleMirrors(low) && engine.stepWorld(low) === 'lost';

    // Shut out during its grace window.
    const shut = testWorld(activity);
    stepUntil(shut, atDoor(id));
    engine.toggleDoor(shut, side);
    stepUntil(shut, (w) => w.shadows[id].state !== 'enter' && w.shadows[id].state !== 'dash');

    const ok =
      open.lostTo === id && open.lostBy === 'door' && openEvents.filter((e) => e.type === 'lampsOut').length === 1 &&
      quiet && held.lostTo === id && held.lostBy === 'panelPulled' &&
      held.tick - enteredAt === engine.ticksFor(NIGHT_TUNING.panelLimitSeconds) &&
      heldEvents.filter((e) => e.type === 'lampsOut').length === 1 &&
      dead && low.lostTo === id && low.lostBy === 'panelDown' && low.tick === tickBefore && lowEvents.length === 1 && after &&
      shut.phase === 'play';
    pass = pass && ok;
    rows.push(
      `${id}: panel down, lost at once (${open.lostBy}); panel up, waits, pulled down after ${inSeconds(held.tick - enteredAt)} s; ` +
        `panel lowered, lost on the same tick; doors and lamps dead=${dead}; shut out in its grace window=${shut.phase === 'play'}`,
    );
  }
  check('6. Entry with the panel up, the panel limit and the dead buttons', pass, rows.join('\n      '));

  const late = testWorld(KEEPER_ONLY);
  stepUntil(late, atDoor('keepers'));
  engine.toggleMirrors(late);
  stepUntil(late, inside);
  late.tick = late.totalTicks - 10;
  const lateEvents = stepUntil(late);
  check(
    '6b. Dawn still wins while a shadow waits behind the raised panel',
    late.phase === 'won' && !lateEvents.some((e) => e.type === 'lampsOut'),
    `phase=${late.phase} at tick ${late.tick}/${late.totalTicks}`,
  );
}

// ---------------------------------------------------------------------------
// 7. The flask runs dry: a fixed dark beat, then the Keeper's Shadow.
// ---------------------------------------------------------------------------
{
  const { chimesAt, scareAt } = NIGHT_TUNING.oilOut;
  const rows = [];
  let pass = scareAt >= 6 && scareAt <= 9;
  for (const night of NIGHTS) {
    const world = engine.createNight(night.id);
    // Run dry with the Tall One standing in the west doorway.
    stepUntil(world, (w) => w.shadows.tall.state === 'enter');
    world.oil = 1;
    engine.stepWorld(world);
    const start = world.tick;
    const empty = !engine.doorwayShadowVisible(world, 'west');
    const doorsOpen = world.doors.west === 'open' && world.doors.east === 'open';
    const dead = !engine.toggleDoor(world, 'west') && !engine.toggleMirrors(world) && !engine.flashLamp(world, 'east');
    engine.drainEvents(world);
    const events = stepUntil(world);
    const chimes = events.filter((e) => e.type === 'chime').map((e) => (e.tick - start) / TPS);
    const ok =
      world.powerOut && doorsOpen && dead && empty && world.lostTo === 'keepers' && world.lostBy === 'oilOut' &&
      world.tick - start === engine.ticksFor(scareAt) && JSON.stringify(chimes) === JSON.stringify(chimesAt) &&
      events.every((e) => e.type === 'chime' || e.type === 'lampsOut') && events.filter((e) => e.type === 'lampsOut').length === 1;
    pass = pass && ok;
    rows.push(`${night.name}: chimes at ${chimes.join(', ')} s, ${world.lostTo} at ${inSeconds(world.tick - start)} s`);
  }
  check('7. Oil out on every night: chimes, then only the Keeper\'s Shadow', pass, rows.join('\n      '));

  // Dawn in the middle of the beat, and on its very last tick.
  const outcomes = [2, scareAt, scareAt + 1 / TPS].map((secondsLeft) => {
    const world = engine.createNight(1);
    world.tick = world.totalTicks - engine.ticksFor(secondsLeft) - 1;
    world.oil = 1;
    const events = stepUntil(world);
    return { secondsLeft, phase: world.phase, scares: events.filter((e) => e.type === 'lampsOut').length };
  });
  check(
    '7b. Dawn during the dark beat saves the night',
    outcomes[0].phase === 'won' && outcomes[1].phase === 'won' && outcomes[2].phase === 'lost' && outcomes[0].scares + outcomes[1].scares === 0,
    outcomes.map((o) => `dawn ${o.secondsLeft.toFixed(2)} s after the oil: ${o.phase}`).join('; '),
  );
}

// ---------------------------------------------------------------------------
// 8. A blocked dash spills a fixed amount of oil, and can empty the flask.
// ---------------------------------------------------------------------------
{
  const cost = SHADOWS.veiled.blockedOilPercent;
  function blockedDash(oil) {
    const world = testWorld(VEILED_ONLY, oil);
    stepUntil(world, (w) => w.shadows.veiled.state === 'dash');
    engine.setDoor(world, 'west', 'shut');
    let before = world.oil;
    const events = [];
    while (world.phase === 'play' && world.shadows.veiled.state === 'dash') {
      before = world.oil;
      const units = engine.usageUnits(world);
      engine.stepWorld(world);
      before -= units;
      events.push(...engine.drainEvents(world));
    }
    return { world, events, spilt: (before - world.oil) / engine.OIL_TICKS_PER_PERCENT };
  }
  const normal = blockedDash(100);
  // Just enough oil to reach the hit with less than the cost left.
  const used = (100 * engine.OIL_TICKS_PER_PERCENT - normal.world.oil) / engine.OIL_TICKS_PER_PERCENT;
  const dry = blockedDash(used - cost / 2);
  stepUntil(dry.world);
  check(
    `8. A blocked dash costs exactly ${cost}% oil, and a nearly dry flask goes out`,
    Math.abs(normal.spilt - 3) < 1e-9 && normal.events.some((e) => e.type === 'oilHit') && normal.world.phase === 'play' &&
      dry.events.some((e) => e.type === 'powerOut') && dry.world.lostTo === 'keepers' && dry.world.lostBy === 'oilOut',
    `spilt ${normal.spilt.toFixed(3)}%; with ${(cost / 2).toFixed(1)}% left the hit put the lamps out, then ${dry.world.lostTo} (${dry.world.lostBy})`,
  );
}

// ---------------------------------------------------------------------------
// 9. Every move between rooms puts a static burst on the mirror view.
// ---------------------------------------------------------------------------
{
  const rows = [];
  let pass = true;
  for (const id of SHADOW_ORDER) {
    const world = testWorld({ tall: 0, wide: 0, veiled: 0, keepers: 0, [id]: 5 });
    const mirrorRooms = ['store', 'workbench', 'glazing', 'westPassage', 'eastPassage', 'curtain', 'westCorner', 'eastCorner'];
    let moves = 0;
    let marked = 0;
    let last = world.shadows[id].room || 'curtain';
    while (world.phase === 'play' && moves < 12) {
      if (world.tick % 5 === 0) {
        const s = world.shadows[id];
        const side = SHADOWS[id].doorSide;
        engine.setDoor(world, side, s.state === 'enter' || s.state === 'dash' ? 'shut' : 'open');
      }
      engine.stepWorld(world);
      const s = world.shadows[id];
      const now = id === 'veiled' ? (s.state === 'dash' ? 'westPassage' : 'curtain') : s.room;
      if (now === last) continue;
      moves += 1;
      const affected = [last, now].filter((room) => mirrorRooms.includes(room));
      if (affected.every((room) => world.statics[room])) marked += 1;
      last = now;
    }
    // It must be on screen if the panel comes up shortly after the move.
    const mark = Object.keys(world.statics)[0];
    engine.setDoor(world, SHADOWS[id].doorSide, 'open');
    for (let i = 0; i < TPS; i += 1) engine.stepWorld(world);
    engine.toggleMirrors(world);
    engine.selectMirror(world, mark);
    const seen = engine.staticLevel(world) === 1;
    for (let i = 0; i < engine.ticksFor(NIGHT_TUNING.staticBurst.seconds); i += 1) engine.stepWorld(world);
    const over = engine.staticLevel(world) === 0;
    pass = pass && moves === 12 && marked === moves && seen && over;
    rows.push(`${id}: ${marked}/${moves} moves marked, still seen 1 s later=${seen}, over after ${NIGHT_TUNING.staticBurst.seconds} s on screen=${over}`);
  }
  check('9. Static burst on every room change, the Keeper\'s Shadow included', pass, rows.join('\n      '));
}

// ---------------------------------------------------------------------------
// 10. The Keeper's Shadow: moves only while the panel is down, and never shows
//     in a doorway.
// ---------------------------------------------------------------------------
{
  const world = testWorld(KEEPER_ONLY);
  stepUntil(world, (w) => w.shadows.keepers.room === 'eastCorner');
  engine.toggleMirrors(world);
  for (let i = 0; i < 40 * TPS; i += 1) engine.stepWorld(world);
  const frozen = world.shadows.keepers.room === 'eastCorner' && world.shadows.keepers.state === 'walk';
  engine.toggleMirrors(world);
  let shown = false;
  const chimes = stepUntil(world, (w) => {
    if (engine.doorwayShadowVisible(w, 'east')) shown = true;
    return false;
  }).filter((e) => e.type === 'chime').length;
  check(
    '10. The Keeper\'s Shadow freezes under the raised panel and never shows in the doorway',
    frozen && !shown && chimes === 1 && world.lostTo === 'keepers',
    `40 s with the panel up: stayed in the East Corner=${frozen}; chimes at the door=${chimes}; seen in the doorway=${shown}`,
  );
}

// ---------------------------------------------------------------------------
// 11. Each Long Night slider retunes its own shadow and nothing else.
// ---------------------------------------------------------------------------
{
  const rows = [];
  let pass = true;
  for (const id of SHADOW_ORDER) {
    const times = [];
    for (let level = 0; level <= 5; level += 1) {
      const world = engine.createLongNight({ tall: 0, wide: 0, veiled: 0, keepers: 0, [id]: level });
      const others = SHADOW_ORDER.filter((other) => other !== id).every((other) => !world.shadows[other].active);
      world.oil = Infinity; // only the shadow's own pace matters here
      stepUntil(world);
      pass = pass && others && (level === 0 ? world.phase === 'won' : world.lostTo === id);
      times.push(level === 0 ? 'asleep' : world.tick / TPS);
    }
    for (let level = 2; level <= 5; level += 1) pass = pass && times[level] < times[level - 1];
    rows.push(`${id}: gets in at ${times.map((t) => (typeof t === 'number' ? `${t.toFixed(1)} s` : t)).join(' / ')}`);
  }
  check('11. Long Night sliders 0 to 5 each retune their own shadow', pass, rows.join('\n      '));
}

// ---------------------------------------------------------------------------
// 12. First-night hints: mirrors, doors, door lamps, oil, inside the first hour.
// ---------------------------------------------------------------------------
{
  const hints = NIGHTS[0].hints;
  const order = ['MIRRORS', 'DOOR', 'LAMP', 'flask'].map((word) => hints.findIndex((h) => h.text.startsWith(word) || h.text.includes(`The ${word}`)));
  const inOrder = order.every((index, i) => index >= 0 && (i === 0 || index > order[i - 1]));
  const spaced = hints.every((h, i) => i === 0 || h.at > hints[i - 1].at);
  const end = hints[hints.length - 1].at + HINT_SECONDS;
  check(
    '12. Night 1 hints in order and done before 1 AM; none on other nights',
    inOrder && spaced && end < NIGHT_TUNING.secondsPerHour && NIGHTS.slice(1).every((n) => n.hints.length === 0),
    `${hints.map((h) => `${h.at}s`).join(', ')}; last one gone at ${end} s; hour is ${NIGHT_TUNING.secondsPerHour} s`,
  );
}

// ---------------------------------------------------------------------------
// 13. The scare timeline: one sting, the authored lengths, then it is over.
// ---------------------------------------------------------------------------
{
  const rows = [];
  let pass = true;
  for (const id of SHADOW_ORDER) {
    for (const [name, mode] of Object.entries(SCARE_MODES)) {
      const scare = createScare(id, name);
      const cues = [];
      let shook = false;
      let black = 0;
      // Run well past the end, at an uneven frame rate.
      for (let frame = 0; frame < 400; frame += 1) {
        const dt = frame % 3 === 0 ? 0.004 : 0.011;
        for (const cue of stepScare(scare, dt)) cues.push(cue);
        const pose = scarePose(scare);
        if (pose.shake > 0) shook = true;
        if (pose.phase === 'black' && !black) black = scare.t;
      }
      const lead = SCARES[id].lead;
      const ok =
        cues.join() === (lead ? 'chime,sting' : 'sting') && shook === mode.shake && scareDone(scare) &&
        Math.abs(scare.endAt - (lead + mode.lunge + SCARE_TIMES.hold + SCARE_TIMES.black)) < 1e-9 && black >= scare.blackAt;
      pass = pass && ok;
      rows.push(`${id} ${name}: ${cues.join(' then ')}; lunge ${mode.lunge} s, black at ${scare.blackAt.toFixed(2)} s, card at ${scare.endAt.toFixed(2)} s; shakes=${shook}`);
    }
  }
  pass = pass && SCARE_MODES.reduced.volume === SCARE_MODES.full.volume / 2;
  check('13. Scare timelines: one sting each, Full and Reduced', pass, rows.join('\n      '));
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
