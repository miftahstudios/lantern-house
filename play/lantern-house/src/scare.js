// The scare timeline. No DOM and no timers: the frame loop moves it on, so a
// pause freezes it and dropping the object ends it. Each cue is given out once.
import { SCARES, SCARE_MODES, SCARE_TIMES } from '../data/scares.js';

export function createScare(shadow, modeName = 'full') {
  const mode = SCARE_MODES[modeName] || SCARE_MODES.full;
  const { lead, side } = SCARES[shadow];
  const peakAt = lead + mode.lunge;
  const blackAt = peakAt + SCARE_TIMES.hold;
  const cues = [{ at: lead, name: 'sting' }];
  if (lead > 0) cues.unshift({ at: 0, name: 'chime' });
  return {
    shadow,
    side,
    mode: modeName,
    shake: mode.shake,
    volume: mode.volume,
    lead,
    lunge: mode.lunge,
    peakAt,
    blackAt,
    endAt: blackAt + SCARE_TIMES.black,
    t: 0,
    cues,
  };
}

// Moves the timeline on and returns the names of the cues that came due.
export function stepScare(scare, dt) {
  scare.t = Math.min(scare.endAt, scare.t + dt);
  const due = [];
  while (scare.cues.length && scare.cues[0].at <= scare.t) due.push(scare.cues.shift().name);
  return due;
}

export function scareDone(scare) {
  return scare.t >= scare.endAt;
}

// Where the scare stands: how lit the lamps are, how far the lunge has come
// (0 to 1) and how much of the shake is left.
export function scarePose(scare) {
  const { t, lead, lunge, peakAt, blackAt } = scare;
  const phase = t >= blackAt ? 'black' : t >= peakAt ? 'hold' : t >= lead ? 'lunge' : 'lead';
  const reach = Math.max(0, Math.min(1, (t - lead) / lunge));
  const shake = scare.shake && t >= lead && t < blackAt ? 1 - (t - lead) / (blackAt - lead) : 0;
  // After the lunge it still leans in, slowly, until the black frame.
  const press = Math.max(0, Math.min(1, (t - peakAt) / (blackAt - peakAt)));
  return { phase, reach, press, shake, lamps: Math.max(0, 1 - t / SCARE_TIMES.lampsDie) };
}
