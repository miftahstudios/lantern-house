// The player's own settings, kept in the browser.
import { readStore, writeStore } from '../../shared/storage.js';
import { SCARE_MODES } from '../data/scares.js';

const SCARE_KEY = 'lanternHouse.scares';

// Full by default, or Reduced when the device asks for less motion. Once the
// player picks one, that choice always wins.
export function scareMode() {
  const chosen = readStore(SCARE_KEY, null);
  if (typeof chosen === 'string' && Object.hasOwn(SCARE_MODES, chosen)) return chosen;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

export function setScareMode(mode) {
  writeStore(SCARE_KEY, mode);
}
