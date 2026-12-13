// Shared helpers for the browser checks: a private static server, a headless
// browser and a page whose clock the script moves by hand. The fast-forward is
// the page clock only; the game itself is played with real keys and clicks.
import { spawn } from 'node:child_process';
import path from 'node:path';
import url from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
export const SHOTS = path.join(ROOT, 'shots');
const PORT = 3117;

// LANTERN_URL points the checks at a deployed build instead of a local server.
export async function open() {
  let server = null;
  let base = process.env.LANTERN_URL;
  if (!base) {
    server = spawn(process.execPath, [path.join(ROOT, 'tools', 'serve.mjs')], {
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((resolve, reject) => {
      server.stdout.once('data', resolve);
      server.once('exit', () => reject(new Error(`could not serve on port ${PORT}`)));
    });
    base = `http://localhost:${PORT}/play/lantern-house/`;
  }
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  const errors = [];

  async function newPage({ width = 1280, height = 800, clock = true, survived = [], ...context } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, ...context });
    const page = await ctx.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => msg.type() === 'error' && errors.push(`console: ${msg.text()} ${msg.location().url}`));
    page.on('response', (res) => res.status() >= 400 && errors.push(`${res.status()} ${res.url()}`));
    await page.addInitScript((nights) => {
      if (nights.length && !localStorage.getItem('lanternHouse.progress.v1')) {
        localStorage.setItem('lanternHouse.progress.v1', JSON.stringify({ survived: nights, longNightBest: 0 }));
      }
    }, survived);
    if (clock) await page.clock.install();
    // #dev only lets the script read the state; nothing below changes it.
    await page.goto(`${base}#dev`, { waitUntil: 'load' });
    // Well ahead of the page's own clock, so a slow connection cannot overtake it.
    if (clock) await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
    return page;
  }

  async function close() {
    await browser.close();
    if (server) server.kill();
  }
  return { newPage, close, errors, base };
}

export const read = (page) =>
  page.evaluate(() => {
    const { state, engine } = window.__lantern;
    const w = state.world;
    return {
      screen: state.screen,
      paused: state.paused,
      scare: state.scare ? { ...state.scare, cues: state.scare.cues.length } : null,
      ...(w ? engine.snapshot(w) : {}),
    };
  });

// Runs the page clock on until `test(state)` is true, in small steps.
export async function runUntil(page, test, { step = 100, limit = 400000 } = {}) {
  for (let ms = 0; ms < limit; ms += step) {
    const now = await read(page);
    if (test(now)) return now;
    await page.clock.runFor(step);
  }
  throw new Error('runUntil: never happened');
}

// The Long Night screen, with its sliders moved by the arrow keys.
export async function startLongNight(page, levels) {
  await page.getByRole('button', { name: /THE LONG NIGHT/ }).click();
  for (const [name, level] of Object.entries(levels)) {
    const slider = page.getByRole('slider', { name: new RegExp(name) });
    await slider.focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < level; i += 1) await page.keyboard.press('ArrowRight');
  }
  await page.getByRole('button', { name: 'START THE LONG NIGHT' }).click();
}
