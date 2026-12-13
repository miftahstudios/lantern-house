// Renders the game's sounds offline in a browser and measures them.
//   node tools/sound-check.mjs
import { open } from './browser.mjs';

const lab = await open();
let failed = false;
try {
  const page = await lab.newPage({ clock: false });
  const result = await page.evaluate(async () => {
    const { AudioKit } = await import(new URL('../shared/audio.js', location.href.split('#')[0]).href);
    const { SCARES, SCARE_MODES } = await import(new URL('./data/scares.js', location.href.split('#')[0]).href);
    const RATE = 44100;
    // Plays `script` on an offline kit: [seconds, function(kit)].
    async function render(script, seconds = 2) {
      const ctx = new OfflineAudioContext(1, RATE * seconds, RATE);
      const kit = new AudioKit();
      kit.muted = false;
      kit.attach(ctx);
      for (const [at, run] of script) {
        if (at === 0) run(kit);
        else ctx.suspend(at).then(() => { run(kit); ctx.resume(); });
      }
      return (await ctx.startRendering()).getChannelData(0);
    }
    const peak = (data, from = 0, to = data.length / RATE) => {
      let top = 0;
      for (let i = Math.floor(from * RATE); i < Math.floor(to * RATE); i += 1) top = Math.max(top, Math.abs(data[i]));
      return top;
    };
    const rms = (data, from, to) => {
      let sum = 0;
      const a = Math.floor(from * RATE);
      const b = Math.floor(to * RATE);
      for (let i = a; i < b; i += 1) sum += data[i] * data[i];
      return Math.sqrt(sum / (b - a));
    };
    const out = { others: {}, stings: {} };
    for (const name of ['clatter', 'steps', 'doorSlide', 'knock', 'heavyKnock', 'chime', 'lamp', 'dawn']) {
      out.others[name] = peak(await render([[0, (k) => k.play(name)]]));
    }
    for (const [id, { pitch }] of Object.entries(SCARES)) {
      const row = {};
      for (const [mode, { volume }] of Object.entries(SCARE_MODES)) {
        const data = await render([[0, (k) => k.play('sting', { pitch, volume })]]);
        row[mode] = { peak: peak(data), rms: rms(data, 0, 0.4), tail: peak(data, 1.2, 2) };
      }
      out.stings[id] = row;
    }
    // The chime alone, and the chime cut short by the sting's cue at 0.2 s.
    const whole = await render([[0, (k) => k.play('chime', { held: true })]]);
    const cut = await render([[0, (k) => k.play('chime', { held: true })], [0.2, (k) => k.cutBus('chimes')]]);
    out.chime = { before: rms(cut, 0.05, 0.19), afterWhole: rms(whole, 0.25, 0.4), afterCut: rms(cut, 0.25, 0.4) };
    // Leaving for the title in the middle of the sting.
    const stopped = await render([[0, (k) => k.play('sting', { pitch: 220 })], [0.15, (k) => k.cutBus('scares')]]);
    out.stopped = { before: peak(stopped, 0, 0.15), after: peak(stopped, 0.2, 2) };
    const muted = await render([[0, (k) => { k.muted = true; k.play('sting', { pitch: 220 }); }]]);
    out.muted = peak(muted);
    return out;
  });

  const check = (name, pass, detail) => {
    if (!pass) failed = true;
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
  };
  const n = (value) => value.toFixed(3);
  const loudest = Math.max(...Object.values(result.others));
  console.log(`other sounds, peak: ${Object.entries(result.others).map(([k, v]) => `${k} ${n(v)}`).join(', ')}`);
  for (const [id, { full, reduced }] of Object.entries(result.stings)) {
    check(
      `${id}: louder than every other sound, no clipping, Reduced is half`,
      full.peak > loudest && full.peak < 0.9 && Math.abs(reduced.rms / full.rms - 0.5) < 0.02 && full.tail < 0.01,
      `Full peak ${n(full.peak)} rms ${n(full.rms)}; Reduced peak ${n(reduced.peak)} rms ${n(reduced.rms)} (x${n(reduced.rms / full.rms)}); after 1.2 s ${n(full.tail)}`,
    );
  }
  const { chime, stopped, muted } = result;
  check('the chime is cut off', chime.before > 0.02 && chime.afterWhole > 0.01 && chime.afterCut < 0.0001,
    `rms before ${n(chime.before)}; after, left alone ${n(chime.afterWhole)}, cut ${chime.afterCut.toFixed(6)}`);
  check('leaving the night stops the sting', stopped.after < 0.0001, `peak before ${n(stopped.before)}, after ${stopped.after.toFixed(6)}`);
  check('a muted game stays silent', muted === 0, `peak ${muted}`);
  if (lab.errors.length) check('no page errors', false, lab.errors.join('\n'));
} finally {
  await lab.close();
}
if (failed) process.exitCode = 1;
