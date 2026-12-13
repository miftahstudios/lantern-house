// Plays the game in a real browser with keys and clicks, and takes the pictures.
//   node tools/browser-check.mjs            every check, on a local server
//   node tools/browser-check.mjs scares     only the checks whose name matches
//   LANTERN_URL=https://... node tools/browser-check.mjs     a deployed build
// Waiting is skipped by moving the page clock on; the last check does not skip.
import fs from 'node:fs';
import path from 'node:path';
import { open, read, runUntil, startLongNight, SHOTS } from './browser.mjs';
import { SHADOW_ORDER } from '../play/lantern-house/data/shadows.js';
import { NIGHT_TUNING } from '../play/lantern-house/data/nights.js';
import { carefulKeeper } from './bot.mjs';

fs.mkdirSync(SHOTS, { recursive: true });
const only = process.argv[2];
const ALL = [1, 2, 3, 4, 5];
const NAMES = { tall: 'Tall', wide: 'Wide', veiled: 'Veiled', keepers: 'Keeper' };
const SIZES = { desktop: [1280, 800], phone: [812, 375], small: [740, 316] };
const lab = await open();
let failed = 0;

function check(name, pass, detail) {
  if (!pass) failed += 1;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
}

const shot = async (page, name) => {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  return `shots/${name}.png`;
};
const levels = (id, level) => Object.fromEntries(SHADOW_ORDER.map((other) => [NAMES[other], other === id ? level : 0]));
const isLost = (s) => s.phase === 'lost';
const isIn = (id) => (s) => s.shadows && ['enter', 'dash'].includes(s.shadows[id].state);

// Counts the sounds the page starts, so a test can tell how many stings played.
async function spySounds(page) {
  await page.evaluate(async () => {
    const { AudioKit } = await import(new URL('../shared/audio.js', location.href.split('#')[0]).href);
    const play = AudioKit.prototype.play;
    window.__played = [];
    AudioKit.prototype.play = function spied(name, options) {
      window.__played.push(options && options.volume ? `${name} x${options.volume}` : name);
      return play.call(this, name, options);
    };
  });
}
const stings = (page) => page.evaluate(() => window.__played.filter((name) => name.startsWith('sting')));

// Steps frame by frame from the loss to the peak, then to the card.
async function watchScare(page, name) {
  const seen = new Set();
  let peak = null;
  let start = null;
  for (let frame = 0; frame < 200; frame += 1) {
    const s = await read(page);
    if (!s.scare) {
      if (start) break;
    } else {
      start ??= s.scare;
      seen.add(s.scare.shadow);
      if (!peak && s.scare.t >= s.scare.peakAt) {
        peak = s.scare;
        await shot(page, name);
      }
    }
    await page.clock.runFor(16);
  }
  const card = await page.locator('.card').innerText();
  return { seen: [...seen], start, peak, card };
}

async function newNight(id, level, size = 'desktop', extra = {}) {
  const [width, height] = SIZES[size];
  const page = await lab.newPage({ width, height, survived: ALL, ...extra });
  await spySounds(page);
  await startLongNight(page, levels(id, level));
  return page;
}

const checks = {
  // Each shadow let in on purpose, with nobody touching the doors.
  async scares() {
    for (const size of Object.keys(SIZES)) {
      for (const id of SHADOW_ORDER) {
        const page = await newNight(id, 1, size);
        const lost = await runUntil(page, isLost, { step: 16 * 3 });
        const name = `scare-${id}-${size}`;
        const scare = await watchScare(page, name);
        const heard = await stings(page);
        const retry = page.getByRole('button', { name: 'RETRY NIGHT' });
        const offered = await retry.isVisible();
        if (id === 'tall') await shot(page, `card-${size}`);
        await retry.click();
        await page.clock.runFor(3000);
        const after = await read(page);
        const again = await stings(page);
        check(
          `scares: ${id} on ${size}`,
          lost.lostTo === id && lost.lostBy === 'door' && scare.seen.join() === id && scare.peak && heard.length === 1 &&
            scare.card.includes('The lamps have gone out.') && offered && after.phase === 'play' && !after.scare && again.length === 1,
          `lost to ${lost.lostTo} at ${lost.second} s; lunge ${scare.peak.lunge} s; sound ${heard}; card "The lamps have gone out."; ` +
            `Retry gives a new night with no second scare; ${name}.png`,
        );
        await page.context().close();
      }
    }
  },

  // In while the panel is up: lowering it is the end. Left up, it is pulled down.
  async panel() {
    for (const id of SHADOW_ORDER) {
      const page = await newNight(id, 1);
      await runUntil(page, isIn(id), { step: 48 });
      await page.keyboard.press('Space');
      const inside = await runUntil(page, (s) => s.entered, { step: 48 });
      if (id === 'keepers') await shot(page, 'panel-entered-keepers');
      await page.keyboard.press('a');
      await page.keyboard.press('d');
      await page.clock.runFor(1000);
      const waiting = await read(page);
      await page.keyboard.press('Space');
      await page.clock.runFor(48);
      const lost = await read(page);
      await page.keyboard.press('a');
      await page.keyboard.press('Space');
      const scare = await watchScare(page, `panel-down-${id}`);
      const heard = await stings(page);
      check(
        `panel: ${id} gets in behind the raised panel`,
        waiting.phase === 'play' && waiting.mirrorsUp && waiting.doors.west === 'open' && waiting.doors.east === 'open' &&
          lost.lostTo === id && lost.lostBy === 'panelDown' && scare.start.t < 0.15 && heard.length === 1,
        `inside at ${inside.second} s; 1 s later still waiting, doors dead; scare running ${scare.start.t.toFixed(3)} s after the panel dropped; ` +
          `"${scare.card.split('\n').find((line) => line.includes('mirrors'))}"`,
      );
      await page.context().close();
    }
    const page = await newNight('keepers', 1);
    await runUntil(page, isIn('keepers'), { step: 48 });
    await page.keyboard.press('Space');
    const inside = await runUntil(page, (s) => s.entered, { step: 48 });
    const lost = await runUntil(page, isLost, { step: 48 });
    check(
      'panel: held up, it is pulled down',
      lost.lostBy === 'panelPulled' && Math.abs(lost.second - inside.second - NIGHT_TUNING.panelLimitSeconds) < 0.2,
      `${(lost.second - inside.second).toFixed(2)} s after it got in (${lost.lostBy})`,
    );
    await page.context().close();
  },

  // Both doors shut and the mirrors up from midnight, until the flask is dry.
  async oil() {
    for (const ending of ['scare', 'dawn']) {
      // The small screen draws faster, and the second ending takes a whole night.
      const [width, height] = ending === 'scare' ? SIZES.desktop : SIZES.small;
      const page = await lab.newPage({ width, height });
      await spySounds(page);
      await page.locator('.night-btn').first().click();
      if (ending === 'scare') {
        await page.keyboard.press('a');
        await page.keyboard.press('d');
        await page.keyboard.press('Space');
        await page.clock.runFor(32);
        const start = await read(page);
        const use = await page.locator('#usageLabel').innerText();
        const bars = await page.locator('#usageBars i.on').count();
        const dry = await runUntil(page, (s) => s.powerOut, { step: 96 });
        const expected = (100 * NIGHT_TUNING.drainSecondsPerPercent) / 4;
        check(
          'oil: empty-flask time, table against game',
          Math.abs(dry.second - dry.outage / 50 - expected) < 0.1 && use === 'USE 4' && bars === 4 && dry.doors.west === 'open' && !dry.mirrorsUp,
          `table ${expected} s (minute ${(expected / 60).toFixed(2)}); game ${(dry.second - dry.outage / 50).toFixed(2)} s, started at ${start.second} s; gauge "${use}", ${bars} bars`,
        );
        await page.evaluate(() => { window.__played = []; });
        await page.clock.runFor(1500);
        await shot(page, 'oil-out-dark');
        // A pause freezes the beat.
        await page.keyboard.press('p');
        const held = await read(page);
        await page.clock.runFor(10000);
        const still = await read(page);
        await page.keyboard.press('p');
        const lost = await runUntil(page, isLost, { step: 16 });
        const chimes = await page.evaluate(() => window.__played.filter((n) => n === 'chime').length);
        const scare = await watchScare(page, 'oil-out-scare');
        const heard = await stings(page);
        check(
          'oil: the dark beat, then the Keeper\'s Shadow (asleep on Night 1)',
          held.outage === still.outage && lost.outage === NIGHT_TUNING.oilOut.scareAt * 50 && lost.lostTo === 'keepers' && lost.lostBy === 'oilOut' &&
            lost.shadows.keepers.active === false && heard.length === 1 && 
            // one more than the beat's own: the chime that the sting cuts off
            chimes === NIGHT_TUNING.oilOut.chimesAt.length + 1,
          `${lost.outage / 50} s of dark, ${chimes - 1} chimes and one cut off by the sting, 10 s of pause added nothing; "${scare.card.split('\n').find((l) => l.includes('flask'))}"`,
        );
      } else {
        // Both doors shut until the oil left will last to three seconds before dawn
        // with one door open again.
        await page.keyboard.press('a');
        await page.keyboard.press('d');
        const budget = (s) => (s.oil * NIGHT_TUNING.drainSecondsPerPercent) / 2; // seconds left at 2 units
        const total = NIGHT_TUNING.hours * NIGHT_TUNING.secondsPerHour;
        await runUntil(page, (s) => s.second + budget(s) <= total - 3, { step: 96 });
        await page.keyboard.press('d');
        const dry = await runUntil(page, (s) => s.powerOut, { step: 96 });
        const won = await runUntil(page, (s) => s.phase !== 'play', { step: 48 });
        await page.clock.runFor(3500);
        const card = await page.locator('.card').innerText();
        const heard = await stings(page);
        await shot(page, 'oil-out-dawn');
        check(
          'oil: 6 AM in the middle of the dark beat saves the night',
          won.phase === 'won' && won.outage > 0 && heard.length === 0 && card.includes('Dawn breaks.'),
          `flask dry at ${dry.second} s, dawn at ${won.second} s, ${(won.outage / 50).toFixed(1)} s into the beat; no sting; "${card.split('\n').find((l) => l.includes('dawn'))}"`,
        );
      }
      await page.context().close();
    }
  },

  // The Veiled One runs into a shut door.
  async dash() {
    const page = await newNight('veiled', 5);
    await runUntil(page, isIn('veiled'), { step: 48 });
    await page.keyboard.press('a');
    let before = await read(page);
    const gauge = await page.locator('#oilValue').innerText();
    const hit = await runUntil(page, (s) => {
      if (s.shadows.veiled.state === 'dash') before = s;
      return s.shadows.veiled.state !== 'dash';
    }, { step: 16 });
    let moved = '';
    for (let i = 0; i < 6 && !moved; i += 1) {
      moved = await page.evaluate(() => document.getElementById('roomCanvas').style.transform);
      if (!moved) await page.clock.runFor(16);
    }
    const label = await page.locator('#oilHit').innerText();
    const after = await page.locator('#oilValue').innerText();
    await shot(page, 'dash-blocked');
    const cost = before.oil - hit.oil;
    check(
      'dash: a blocked dash costs 3% and the gauge shows it',
      hit.phase === 'play' && cost >= 3 && cost < 3.05 && label === '-3%' && moved.startsWith('translate'),
      `oil ${before.oil}% -> ${hit.oil}% (one frame of normal use included); gauge ${gauge} -> ${after} with "${label}"; house shakes (${moved})`,
    );
    await page.context().close();
  },

  // Reduced: chosen in Settings, remembered, slower, still and quieter.
  async reduced() {
    const page = await newNight('tall', 1);
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'SETTINGS' }).click();
    await page.getByRole('button', { name: 'REDUCED' }).click();
    await shot(page, 'settings');
    await page.getByRole('button', { name: 'BACK' }).click();
    await page.getByRole('button', { name: 'RESUME' }).click();
    await runUntil(page, isLost, { step: 16 });
    const scare = await watchScare(page, 'scare-reduced');
    const heard = await stings(page);
    await page.reload();
    const kept = await page.evaluate(() => localStorage.getItem('lanternHouse.scares'));
    check(
      'reduced: slower lunge, no shake, half volume, remembered',
      scare.peak.lunge === 0.6 && scare.peak.shake === false && heard.join() === 'sting x0.5' && kept === '"reduced"',
      `lunge ${scare.peak.lunge} s, shake ${scare.peak.shake}, ${heard}, stored ${kept}`,
    );
    await page.context().close();

    const modes = [];
    for (const [reducedMotion, stored] of [['no-preference', null], ['reduce', null], ['reduce', 'full'], ['no-preference', 'reduced']]) {
      const p = await lab.newPage({ reducedMotion });
      if (stored) {
        await p.getByRole('button', { name: 'SETTINGS' }).click();
        await p.getByRole('button', { name: stored.toUpperCase() }).click();
        await p.reload();
      }
      await p.getByRole('button', { name: 'SETTINGS' }).click();
      modes.push(await p.locator('.setting-choices [aria-pressed="true"]').last().innerText());
      await p.context().close();
    }
    check('reduced: the default follows the device, a choice always wins', modes.join() === 'FULL,REDUCED,FULL,REDUCED',
      `no preference: ${modes[0]}; asks for less motion: ${modes[1]}; asks, but chose Full: ${modes[2]}; chose Reduced: ${modes[3]}`);
  },

  // A pause freezes the scare; leaving drops it.
  async hygiene() {
    const page = await newNight('wide', 1);
    await runUntil(page, isLost, { step: 16 });
    await page.clock.runFor(120);
    await page.keyboard.press('p');
    const a = await read(page);
    await page.clock.runFor(5000);
    const b = await read(page);
    const hidden = await page.locator('#scareCanvas').isHidden();
    await page.getByRole('button', { name: 'TITLE' }).click();
    await page.clock.runFor(5000);
    const c = await read(page);
    const title = await page.locator('.card h1').innerText();
    const heard = await stings(page);
    check(
      'hygiene: pause freezes the scare, the title screen drops it',
      a.scare && a.scare.t === b.scare.t && hidden && !c.scare && c.screen === 'title' && title.includes('Lantern House') && heard.length === 1,
      `frozen at ${a.scare.t.toFixed(3)} s through 5 s of pause; after TITLE nothing follows for 5 s; stings heard: ${heard.length}`,
    );
    await page.context().close();
  },

  // Static and the far figure, after the Keeper's Shadow moves.
  async mirrors() {
    const page = await newNight('keepers', 1);
    await runUntil(page, (s) => s.shadows?.keepers.room === 'eastCorner', { step: 96 });
    await page.keyboard.press('Space');
    await page.clock.runFor(32);
    await page.getByRole('button', { name: 'East Corner' }).click();
    await page.clock.runFor(64);
    const burst = await read(page);
    await shot(page, 'static-burst');
    await page.clock.runFor(1500);
    const calm = await read(page);
    await shot(page, 'keeper-far-back');
    check('mirrors: static after the Keeper\'s Shadow moves, then it stands far back', Boolean(burst.statics.eastCorner) && !calm.statics.eastCorner,
      `burst on the East Corner view, gone 1.5 s later; static-burst.png, keeper-far-back.png`);
    await page.context().close();
  },

  // Nothing scrolls or falls off the screen.
  async layout() {
    const bad = [];
    for (const [width, height] of [...Object.values(SIZES), [390, 844]]) {
      const page = await lab.newPage({ width, height, survived: ALL });
      const look = async (name) => {
        await page.clock.runFor(300);
        const faults = await page.evaluate(() => {
          const o = document.getElementById('overlay');
          const off = [...document.querySelectorAll('button, .card, .hud > *')]
            .filter((n) => n.offsetParent)
            .filter((n) => {
              const r = n.getBoundingClientRect();
              return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
            });
          return off.length + (!o.hidden && o.scrollHeight > o.clientHeight ? 1 : 0);
        });
        if (faults) bad.push(`${width}x${height} ${name}`);
      };
      await look('title');
      if (width === 740) await shot(page, 'title-small');
      await page.getByRole('button', { name: 'SETTINGS' }).click();
      await look('settings');
      await page.getByRole('button', { name: 'BACK' }).click();
      await page.getByRole('button', { name: /THE LONG NIGHT/ }).click();
      await look('long night');
      await page.getByRole('button', { name: 'BACK' }).click();
      await page.locator('.night-btn').first().click();
      await look('lamp room');
      await shot(page, `lamp-room-${width}`);
      await page.keyboard.press('Space');
      await look('mirrors');
      await page.keyboard.press('p');
      await look('pause');
      await page.context().close();
    }
    check('layout: every screen fits without scrolling', bad.length === 0, bad.join('; ') || '1280x800, 812x375, 740x316 and 390x844');
  },

  // The hints a first-time player reads, and none on Night 2.
  async hints() {
    const page = await lab.newPage({ survived: [1] });
    await page.locator('.night-btn').first().click();
    const shown = [];
    let west = 'open';
    for (let s = 0; s < 61; s += 0.5) {
      const text = (await page.locator('#hint').isVisible()) ? await page.locator('#hint').innerText() : '';
      if (text && !shown.includes(text)) shown.push(text);
      const now = await read(page);
      const want = now.shadows.tall.state === 'enter' ? 'shut' : 'open';
      if (want !== west) await page.keyboard.press('a');
      west = want;
      await page.clock.runFor(500);
    }
    const last = await page.locator('#hint').isVisible();
    const order = ['MIRRORS', 'DOOR', 'LAMP', 'flask'].map((word) => shown.findIndex((t) => t.includes(word)));
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'TITLE' }).click();
    await page.locator('.night-btn').nth(1).click();
    let second = 0;
    for (let s = 0; s < 20; s += 0.5) {
      if (await page.locator('#hint').isVisible()) second += 1;
      await page.clock.runFor(500);
    }
    check('hints: mirrors, doors, lamps, oil, gone by 1 AM; none on Night 2',
      order.every((at, i) => at >= 0 && (!i || at > order[i - 1])) && !last && second === 0, shown.map((t) => t.split('.')[0]).join(' | '));
    await page.context().close();
  },

  // One loss at real speed inside an iframe, timed and listened to live.
  async realtime() {
    const page = await lab.newPage({ width: 900, height: 500, clock: false });
    await page.evaluate(() => {
      document.body.innerHTML = '<iframe style="width:740px;height:316px;border:0"></iframe>';
      document.querySelector('iframe').src = location.href.replace('#dev', '?dev');
    });
    const frame = page.frameLocator('iframe');
    await frame.locator('.night-btn').first().waitFor();
    const inner = page.frames()[1];
    await inner.evaluate(async () => {
      const { AudioKit } = await import(new URL('../shared/audio.js', location.href).href);
      const play = AudioKit.prototype.play;
      const log = { night: 0, scare: 0, marks: {} };
      window.__log = log;
      AudioKit.prototype.play = function spied(name, options) {
        if (!log.ear) {
          log.ear = this.ctx.createAnalyser();
          log.ear.fftSize = 2048;
          this.master.connect(log.ear);
        }
        return play.call(this, name, options);
      };
      const data = new Float32Array(2048);
      const { state } = window.__lantern;
      const listen = () => {
        const now = performance.now();
        const { scare, screen } = state;
        if (scare) {
          log.marks.start ??= now;
          if (scare.t >= scare.peakAt) log.marks.peak ??= now;
          if (scare.t >= scare.blackAt) log.marks.black ??= now;
        }
        if (log.marks.start && screen === 'card') log.marks.card ??= now;
        if (log.ear) {
          log.ear.getFloatTimeDomainData(data);
          const top = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
          const part = scare ? 'scare' : 'night';
          if (!log.marks.card) log[part] = Math.max(log[part], top);
        }
        requestAnimationFrame(listen);
      };
      listen();
    });
    await frame.locator('.night-btn').first().click();
    await frame.getByRole('button', { name: 'RETRY NIGHT' }).waitFor({ timeout: 40000 });
    const log = await inner.evaluate(() => ({ night: window.__log.night, scare: window.__log.scare, marks: window.__log.marks }));
    const { start, peak, black, card } = log.marks;
    check('realtime: the scare at real speed inside an iframe, with live sound',
      Math.abs(peak - start - 350) < 80 && Math.abs(card - black - 500) < 80 && log.scare > log.night * 2 && log.scare < 1,
      `lunge ${(peak - start).toFixed(0)} ms, hold ${(black - peak).toFixed(0)} ms, black ${(card - black).toFixed(0)} ms; live peak level ${log.scare.toFixed(3)} against ${log.night.toFixed(3)} in the night before`);
    await page.context().close();
  },

  // A whole Night 1 at real speed, played through the keyboard by the careful keeper.
  async night() {
    const [width, height] = SIZES.phone;
    const page = await lab.newPage({ width, height, clock: false });
    const before = lab.errors.length;
    await page.locator('.night-btn').first().click();
    const began = Date.now();
    const heap = () => page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
    const heapStart = await heap();
    const keeper = carefulKeeper(await import('../play/lantern-house/src/engine.js'), { tall: true });
    let wasShadow = 'walk';
    for (;;) {
      const s = await read(page);
      if (s.phase !== 'play') break;
      const world = { ...s, lamps: {} };
      const tall = s.shadows.tall.state;
      if (wasShadow === 'enter' && tall === 'knock') keeper.hear({ type: 'knock', door: 'west' }, world);
      wasShadow = tall;
      for (const shadow of Object.values(world.shadows)) shadow.timer = 0;
      for (const cmd of keeper.step(world)) {
        if (cmd.type === 'door') await page.keyboard.press(cmd.side === 'west' ? 'a' : 'd');
        if (cmd.type === 'lamp') await page.keyboard.press(cmd.side === 'west' ? 'q' : 'e');
        if (cmd.type === 'mirrors') await page.keyboard.press('Space');
        if (cmd.type === 'select') await page.locator(`.tile[data-room="${cmd.room}"]`).click();
      }
      await page.waitForTimeout(60);
    }
    const seconds = (Date.now() - began) / 1000;
    const end = await read(page);
    const heapEnd = await heap();
    await page.waitForTimeout(2600);
    const card = end.phase === 'won' ? await page.locator('.card').innerText() : '';
    await shot(page, 'night-1-dawn');
    const errors = lab.errors.slice(before);
    check('night: Night 1 to dawn at real speed with the keyboard',
      end.phase === 'won' && Math.abs(seconds - 360) < 12 && card.includes('Dawn breaks.') && errors.length === 0,
      `${end.phase} after ${seconds.toFixed(1)} real seconds, oil ${end.oil}%, score ${end.score}, console errors ${errors.length}, memory ${heapStart} -> ${heapEnd} MB`);
    await page.context().close();
  },
};

try {
  for (const [name, run] of Object.entries(checks)) {
    if (only && !name.includes(only)) continue;
    try {
      await run();
    } catch (err) {
      check(name, false, err.stack);
    }
  }
  check('no page errors in any run', lab.errors.length === 0, lab.errors.join('\n      ') || `none (${lab.base})`);
} finally {
  await lab.close();
}
if (failed) process.exitCode = 1;
