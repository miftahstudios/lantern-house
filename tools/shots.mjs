// Browser checks + screenshots for the lantern house (dev tool).
//   node tools/shots.mjs
// Requires the static server on :3001 and playwright's chromium.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001/play/lantern-house/';
const OUT = 'shots';
fs.mkdirSync(OUT, { recursive: true });

const report = { errors: [], checks: {}, shots: [] };
const browser = await chromium.launch();

function watch(page) {
  page.on('pageerror', (err) => report.errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(`console: ${msg.text()}`);
  });
}

const STEP_SCRIPT = `(function () {
  const { engine } = window.__lantern;
  const w = window.__lantern.state.world;
  if (w.mirrorsUp) engine.toggleMirrors(w);
  for (let i = 0; i < 30000 && w.phase === 'play'; i += 1) {
    if (w.tick % 5 === 0) {
      for (const side of ['west', 'east']) {
        let danger = false;
        let knock = false;
        for (const id of ['tall', 'wide', 'keepers']) {
          const s = w.shadows[id];
          if (!s.active) continue;
          const sideOf = id === 'tall' ? 'west' : 'east';
          if (sideOf !== side) continue;
          if (s.state === 'door' || s.state === 'enter') danger = true;
          if (s.state === 'knock') knock = true;
        }
        if (danger) engine.setDoor(w, side, 'shut');
        else if (knock) engine.setDoor(w, side, 'open');
      }
    }
    engine.stepWorld(w);
    engine.drainEvents(w);
  }
  return { phase: w.phase, oil: engine.oilPercent(w), score: w.score, tick: w.tick };
})()`;

// ---------------------------------------------------------------- desktop
const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const page = await desktop.newPage();
watch(page);
await page.goto(`${BASE}#dev`, { waitUntil: 'load' });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/01-title-desktop.png` });
report.shots.push('01-title-desktop.png');

await page.locator('.night-btn').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/02-lamp-room-desktop.png` });
report.shots.push('02-lamp-room-desktop.png');
report.checks.night1Started = await page.evaluate(() => ({
  night: window.__lantern.state.world.number,
  phase: window.__lantern.state.world.phase,
  clock: document.getElementById('clock').textContent,
  units: document.getElementById('usageLabel').textContent,
}));

await page.keyboard.press('Space');
await page.waitForTimeout(450);
await page.screenshot({ path: `${OUT}/03-mirrors-store-desktop.png` });
report.shots.push('03-mirrors-store-desktop.png');

await page.getByRole('button', { name: 'Workbench Hall' }).click();
await page.waitForTimeout(350);
await page.screenshot({ path: `${OUT}/04-mirrors-workbench-desktop.png` });
report.shots.push('04-mirrors-workbench-desktop.png');

// the curtain alcove on a dev-started Night 3
await page.evaluate(() => window.__lantern.startNight(3));
await page.waitForTimeout(300);
await page.keyboard.press('Space');
await page.waitForTimeout(250);
if (await page.locator('#mirrorPanel').isHidden()) await page.keyboard.press('Space');
await page.getByRole('button', { name: 'Curtain Alcove' }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/05-mirrors-curtain-desktop.png` });
report.shots.push('05-mirrors-curtain-desktop.png');

// Night 1 to dawn with the dev hook
await page.evaluate(() => window.__lantern.startNight(1));
await page.waitForTimeout(250);
const dawn = await page.evaluate(STEP_SCRIPT);
await page.waitForTimeout(2600);
report.checks.dawn = dawn;
report.checks.dawnCard = await page.locator('.card').innerText();
report.checks.progressAfterDawn = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('lanternHouse.progress.v1')),
);
await page.screenshot({ path: `${OUT}/06-dawn-desktop.png` });
report.shots.push('06-dawn-desktop.png');

await page.getByRole('button', { name: 'NIGHT 2' }).click();
await page.waitForTimeout(500);
report.checks.night2AfterDawn = await page.evaluate(() => ({
  night: window.__lantern.state.world.number,
  phase: window.__lantern.state.world.phase,
  hud: document.getElementById('nightNumber').textContent,
}));

// let the Tall One in on purpose: no door input at all
await page.evaluate(() => window.__lantern.startNight(2));
await page.waitForTimeout(200);
const loss = await page.evaluate(() => {
  const { engine } = window.__lantern;
  const w = window.__lantern.state.world;
  for (let i = 0; i < 30000 && w.phase === 'play'; i += 1) {
    engine.stepWorld(w);
    engine.drainEvents(w);
  }
  return { phase: w.phase, lostTo: w.lostTo, seconds: w.tick / engine.TPS };
});
await page.waitForTimeout(2400);
report.checks.loss = loss;
report.checks.lossCard = await page.locator('.card').innerText();
report.checks.lossHasImage = await page.evaluate(() => document.querySelectorAll('img').length);
await page.screenshot({ path: `${OUT}/07-lamps-out-desktop.png` });
report.shots.push('07-lamps-out-desktop.png');

await page.getByRole('button', { name: 'RETRY NIGHT' }).click();
await page.waitForTimeout(500);
report.checks.retry = await page.evaluate(() => ({
  phase: window.__lantern.state.world.phase,
  night: window.__lantern.state.world.number,
  tick: window.__lantern.state.world.tick,
  hud: document.getElementById('nightNumber').textContent,
}));
await page.screenshot({ path: `${OUT}/08-retry-desktop.png` });
report.shots.push('08-retry-desktop.png');

// title again, to show unlocked nights
await page.evaluate(() => window.__lantern.openTitle());
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/09-title-after.png` });
report.shots.push('09-title-after.png');

// ---------------------------------------------------------- phone landscape
const phone = await browser.newContext({
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
});
const p2 = await phone.newPage();
watch(p2);
await p2.goto(`${BASE}#dev`, { waitUntil: 'load' });
await p2.waitForTimeout(400);
await p2.screenshot({ path: `${OUT}/10-title-phone-landscape.png` });
await p2.locator('#mirrorPanel').isHidden();
await p2.evaluate(() => window.__lantern.startNight(2));
await p2.waitForTimeout(1200);
await p2.screenshot({ path: `${OUT}/11-lamp-room-phone-landscape.png` });
report.shots.push('11-lamp-room-phone-landscape.png');
await p2.evaluate(() => {
  const w = window.__lantern.state.world;
  if (!w.mirrorsUp) window.__lantern.engine.toggleMirrors(w);
});
await p2.waitForTimeout(450);
await p2.screenshot({ path: `${OUT}/12-mirrors-phone-landscape.png` });
report.shots.push('12-mirrors-phone-landscape.png');
report.checks.phoneLayout = await p2.evaluate(() => ({
  scrollH: document.documentElement.scrollHeight,
  innerH: window.innerHeight,
  stageW: document.getElementById('stage').getBoundingClientRect().width,
  stageH: document.getElementById('stage').getBoundingClientRect().height,
}));

// ----------------------------------------------------------- phone portrait
const portrait = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const p3 = await portrait.newPage();
watch(p3);
await p3.goto(`${BASE}#dev`, { waitUntil: 'load' });
await p3.waitForTimeout(400);
await p3.evaluate(() => window.__lantern.startNight(1));
await p3.waitForTimeout(600);
await p3.screenshot({ path: `${OUT}/13-lamp-room-phone-portrait.png` });
report.shots.push('13-lamp-room-phone-portrait.png');
report.checks.portrait = await p3.evaluate(() => ({
  tipVisible: !document.getElementById('portraitTip').hidden,
  scrollH: document.documentElement.scrollHeight,
  innerH: window.innerHeight,
}));

await browser.close();
report.checks.longNightUnlockShown = report.checks.dawnCard.includes('Night 2 has unlocked');
console.log(JSON.stringify(report, null, 2));
