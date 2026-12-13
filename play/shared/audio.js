// WebAudio synth kit shared by the games under /play.
// No samples, no instruments, no voices. Every sound is built from oscillators
// and a noise buffer that is filled by a fixed seed, so a run always sounds the same.
import { readStore, writeStore } from './storage.js';

const MUTE_KEY = 'lanternHouse.muted';
const SEED = 0x2f6e2b1;

function makeNoise(ctx, seconds, seed) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let state = seed >>> 0;
  for (let i = 0; i < length; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    data[i] = state / 2147483648 - 1;
  }
  return buffer;
}

export class AudioKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.wind = null;
    this.chimes = null;
    this.scares = null;
    this.held = false;
    this.muted = readStore(MUTE_KEY, false) === true;
    this.started = false;
  }

  get available() {
    return Boolean(this.ctx);
  }

  // Must be called from a user gesture (click, key press) the first time.
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      this.attach(new Ctor());
    }
    if (this.ctx.state === 'suspended' && !this.held) this.ctx.resume();
    this.started = true;
    return this.ctx;
  }

  // Builds the kit on a context. The sound checks pass in an offline one.
  attach(ctx) {
    this.ctx = ctx;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.noise = makeNoise(this.ctx, 2.2, SEED);
  }

  // Freezes every sound where it is (a paused game), and lets it go on again.
  hold(held) {
    this.held = held;
    if (!this.ctx) return;
    if (held) this.ctx.suspend();
    else this.ctx.resume();
  }

  // A bus is a group of sounds that can be cut short together.
  openBus(name, level = 1) {
    if (!this[name]) {
      this[name] = this.ctx.createGain();
      this[name].gain.value = level;
      this[name].connect(this.master);
    }
    return this[name];
  }

  cutBus(name) {
    const bus = this[name];
    if (!bus) return;
    const now = this.ctx.currentTime;
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.012);
    this[name] = null;
  }

  get isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    writeStore(MUTE_KEY, this.muted);
    if (this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }

  // -- building blocks -------------------------------------------------------

  tone(freq, start, duration, options = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const type = options.type || 'sine';
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (options.glideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.glideTo), start + duration);
    }
    const peak = options.gain == null ? 0.18 : options.gain;
    const attack = options.attack == null ? 0.006 : options.attack;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(options.out || this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  hiss(start, duration, options = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = options.filter || 'bandpass';
    filter.frequency.setValueAtTime(options.from || 1200, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, options.to || 1200), start + duration);
    filter.Q.value = options.q == null ? 0.9 : options.q;
    const gain = ctx.createGain();
    const peak = options.gain == null ? 0.12 : options.gain;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(options.out || this.master);
    src.start(start, options.offset || 0);
    src.stop(start + duration + 0.02);
  }

  thump(start, freq, gainValue, duration) {
    this.tone(freq, start, duration, { gain: gainValue, type: 'sine', glideTo: freq * 0.6 });
    this.hiss(start, 0.05, { from: 900, to: 200, gain: gainValue * 0.35 });
  }

  // A short blast of clashing saw waves behind a filter that snaps open: the
  // notes sit a half step and a tritone apart, so they never settle.
  brassHit(start, pitch, out) {
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(500, start);
    filter.frequency.linearRampToValueAtTime(4200, start + 0.05);
    filter.frequency.exponentialRampToValueAtTime(700, start + 0.7);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.2, start + 0.012);
    gain.gain.setValueAtTime(0.2, start + 0.26);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
    filter.connect(gain);
    gain.connect(out);
    for (const ratio of [0.5, 1, 1.0595, 1.4142, 2.11]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch * ratio * 0.94, start);
      osc.frequency.linearRampToValueAtTime(pitch * ratio, start + 0.05);
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + 0.78);
    }
  }

  // -- game sounds -----------------------------------------------------------

  play(name, options = {}) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'clatter': {
        // pots and pans in the oil store: a short, soft cascade
        const offsets = [0, 0.07, 0.13, 0.2, 0.29, 0.38, 0.5, 0.63];
        offsets.forEach((offset, i) => {
          this.hiss(now + offset, 0.09, {
            from: 2600 - i * 120,
            to: 900,
            gain: 0.075 + (i % 3) * 0.02,
            q: 2.4,
          });
        });
        this.tone(180, now + 0.02, 0.16, { gain: 0.05, type: 'triangle' });
        break;
      }
      case 'steps': {
        for (let i = 0; i < 5; i += 1) {
          this.thump(now + i * 0.16, 74 - i * 3, 0.16, 0.12);
        }
        break;
      }
      case 'doorSlide': {
        this.hiss(now, 0.3, { from: 1500, to: 320, gain: 0.13, q: 1.1 });
        this.tone(120, now, 0.22, { gain: 0.06, type: 'triangle', glideTo: 70 });
        break;
      }
      case 'knock': {
        this.thump(now, 92, 0.24, 0.14);
        this.thump(now + 0.17, 86, 0.2, 0.16);
        break;
      }
      case 'heavyKnock': {
        this.thump(now, 62, 0.3, 0.24);
        this.thump(now + 0.24, 58, 0.28, 0.26);
        this.thump(now + 0.5, 54, 0.24, 0.3);
        break;
      }
      case 'chime': {
        // One bell-like note. The soft one rings longer in the dark; the held one
        // is still ringing when something cuts it off.
        const out = this.openBus('chimes');
        const level = options.soft ? 0.7 : 1;
        const ring = options.held ? 3.5 : options.soft ? 1.6 : 1;
        this.tone(784, now, 0.5 * ring, { gain: 0.1 * level, type: 'sine', out });
        this.tone(1175, now + 0.045, 0.6 * ring, { gain: 0.06 * level, type: 'sine', out });
        break;
      }
      case 'lamp': {
        this.hiss(now, 0.18, { from: 4000, to: 2400, gain: 0.05, q: 3 });
        this.tone(660, now, 0.1, { gain: 0.05, type: 'triangle', glideTo: 880 });
        break;
      }
      case 'sting': {
        // Every lamp goes out at once: a whoosh of air and one harsh hit.
        this.cutBus('scares');
        const out = this.openBus('scares', 0.7 * (options.volume == null ? 1 : options.volume));
        this.hiss(now, 0.9, { from: 5200, to: 140, gain: 0.5, q: 0.7, filter: 'lowpass', out });
        this.brassHit(now, options.pitch || 220, out);
        this.tone(88, now, 0.6, { gain: 0.4, type: 'sine', glideTo: 34, out });
        break;
      }
      case 'dawn': {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, now + i * 0.24, 1.6 - i * 0.12, {
            gain: 0.11 - i * 0.012,
            type: 'sine',
            attack: 0.02,
          });
        });
        break;
      }
      case 'click': {
        this.tone(1400, now, 0.045, { gain: 0.05, type: 'square' });
        break;
      }
      case 'select': {
        this.tone(520, now, 0.09, { gain: 0.05, type: 'triangle', glideTo: 700 });
        break;
      }
      default:
        break;
    }
  }

  ambience(on) {
    if (!this.ctx) return;
    if (on) this.startWind();
    else this.stopWind();
  }

  startWind() {
    if (!this.ctx || this.wind) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 1.4);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 150;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
    this.wind = { src, gain, lfo };
  }

  stopWind() {
    if (!this.ctx || !this.wind) return;
    const now = this.ctx.currentTime;
    const { src, gain, lfo } = this.wind;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.6);
    src.stop(now + 0.7);
    lfo.stop(now + 0.7);
    this.wind = null;
  }
}
