const SESSION_DISMISSED_KEY = 'floating-cta-dismissed';
const COOLDOWN_KEY = 'floating-cta-cooldown-until';
const SKIP_UNTIL_KEY = 'floating-cta-skip-until';
const DAY_MS = 24 * 60 * 60 * 1000;

export function validateDestination(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function shouldDisplay(mode, sessionStorage, localStorage, now = Date.now()) {
  const skipUntil = Number(read(localStorage, SKIP_UNTIL_KEY));
  if (Number.isFinite(skipUntil) && skipUntil > now) return false;

  if (mode === 'per-session') return read(sessionStorage, SESSION_DISMISSED_KEY) !== 'true';
  if (mode === 'cooldown') {
    const cooldownUntil = Number(read(localStorage, COOLDOWN_KEY));
    return !Number.isFinite(cooldownUntil) || cooldownUntil <= now;
  }
  return mode === 'every-load';
}

export function markDismissed(mode, sessionStorage, localStorage, now = Date.now()) {
  if (mode === 'per-session') write(sessionStorage, SESSION_DISMISSED_KEY, 'true');
  if (mode === 'cooldown') write(localStorage, COOLDOWN_KEY, String(now + DAY_MS));
}

export function skipForToday(localStorage, now = Date.now()) {
  write(localStorage, SKIP_UNTIL_KEY, String(now + DAY_MS));
}

export function getBrowserStorage(name) {
  try {
    return window[name];
  } catch {
    return null;
  }
}

function read(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(storage, key, value) {
  try {
    storage?.setItem(key, value);
  } catch {
    // Storage can be disabled or unavailable in private browsing.
  }
}
