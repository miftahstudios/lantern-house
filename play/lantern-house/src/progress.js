// Browser progress: nights survived and the Long Night best.
import { readStore, writeStore } from '../../shared/storage.js';

const KEY = 'lanternHouse.progress.v1';

export function loadProgress() {
  const raw = readStore(KEY, null);
  const progress = { survived: [], longNightBest: 0 };
  if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.survived)) {
      progress.survived = raw.survived.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
    }
    if (typeof raw.longNightBest === 'number' && raw.longNightBest > 0) {
      progress.longNightBest = Math.floor(raw.longNightBest);
    }
  }
  return progress;
}

export function saveProgress(progress) {
  writeStore(KEY, {
    survived: [...progress.survived].sort((a, b) => a - b),
    longNightBest: progress.longNightBest || 0,
  });
}

export function markSurvived(progress, night) {
  if (!progress.survived.includes(night)) {
    progress.survived.push(night);
    progress.survived.sort((a, b) => a - b);
    saveProgress(progress);
  }
}

export function noteLongNight(progress, oilLeftPercent) {
  const best = Math.floor(oilLeftPercent);
  if (best > (progress.longNightBest || 0)) {
    progress.longNightBest = best;
    saveProgress(progress);
  }
}

// The highest night the keeper may open: one past the last night won in order.
export function highestUnlocked(progress) {
  let night = 1;
  while (night < 5 && progress.survived.includes(night)) night += 1;
  return night;
}

export function longNightUnlocked(progress) {
  return progress.survived.includes(5);
}
