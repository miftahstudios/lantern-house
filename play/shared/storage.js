// Small, safe wrapper around localStorage.
// Every read and write is guarded: private mode and full storage must not crash the game.

export function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    return false;
  }
}

export function removeStore(key) {
  try {
    window.localStorage.removeItem(key);
  } catch (err) {
    /* ignore */
  }
}
