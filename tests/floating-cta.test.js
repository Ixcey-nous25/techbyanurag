import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  markDismissed,
  shouldDisplay,
  validateDestination,
  getBrowserStorage,
} from '../public/scripts/floating-cta-utils.js';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('validates absolute HTTPS invite destinations and rejects unsafe schemes', () => {
  assert.equal(validateDestination('https://t.me/anurag'), 'https://t.me/anurag');
  for (const value of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://t.me/anurag',
    '//evil.com',
    '',
    'https://user:pass@t.me/anurag',
    'https://',
  ]) {
    assert.equal(validateDestination(value), null, `expected rejection for ${value}`);
  }
});

test('supports every-load, per-session, and 24-hour cooldown display modes', () => {
  const session = memoryStorage();
  const local = memoryStorage();
  assert.equal(shouldDisplay('every-load', session, local, 100), true);
  markDismissed('every-load', session, local, 100);
  assert.equal(shouldDisplay('every-load', session, local, 101), true);

  assert.equal(shouldDisplay('per-session', session, local, 100), true);
  markDismissed('per-session', session, local, 100);
  assert.equal(shouldDisplay('per-session', session, local, 101), false);

  assert.equal(shouldDisplay('cooldown', session, local, 100), true);
  markDismissed('cooldown', session, local, 100);
  assert.equal(shouldDisplay('cooldown', session, local, 100 + 86_399_999), false);
  assert.equal(shouldDisplay('cooldown', session, local, 100 + 86_400_000), true);

});

test('storage failures do not block display or throw when saving UI state', () => {
  const unavailableStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  assert.equal(shouldDisplay('per-session', unavailableStorage, unavailableStorage, 10), true);
  assert.equal(shouldDisplay('cooldown', unavailableStorage, unavailableStorage, 10), true);
  assert.doesNotThrow(() => markDismissed('per-session', unavailableStorage, unavailableStorage, 10));
  assert.doesNotThrow(() => markDismissed('cooldown', unavailableStorage, unavailableStorage, 10));
  const originalWindow = globalThis.window;
  globalThis.window = Object.defineProperty({}, 'localStorage', {
    get() { throw new Error('blocked'); },
  });
  try {
    assert.equal(getBrowserStorage('localStorage'), null);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test('floating CTA sources contain no inline handlers, unsafe eval, or unsafe DOM HTML APIs', async () => {
  const files = [
    'src/components/WelcomeFloatingCta.astro',
    'public/scripts/floating-cta.js',
    'public/scripts/floating-cta-utils.js',
  ];
  const sources = await Promise.all(files.map((file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8')));
  const config = await readFile(new URL('../src/data/floating-cta.ts', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../public/overlay-effects.css', import.meta.url), 'utf8');
  const source = sources.join('\n');
  assert.doesNotMatch(source, /\bon[a-z]+\s*=/i);
  assert.doesNotMatch(source, /\bunsafe-eval\b|\bnew\s+Function\b/);
  assert.doesNotMatch(source, /\.(?:innerHTML|outerHTML)\b|\binsertAdjacentHTML\b/);
  assert.match(sources[0], /<script is:inline type="module" src="\/scripts\/floating-cta\.js"><\/script>/);
  assert.doesNotMatch(sources[0], /<script(?:\s[^>]*)?>(?!\s*<\/script>)[\s\S]*?<\/script>/);
  assert.match(styles, /\.floating-cta:not\(\[open\]\)\s*\{\s*display:\s*none;/);
  const openOverlayRule = styles.match(/\.floating-cta\[open\]\s*\{([^}]*)\}/)?.[1] ?? '';
  for (const declaration of [
    'position:\\s*fixed',
    'inset:\\s*0',
    'width:\\s*100vw',
    'height:\\s*100dvh',
    'z-index:\\s*2000',
    'display:\\s*grid',
  ]) {
    assert.match(openOverlayRule, new RegExp(declaration), `open overlay missing ${declaration}`);
  }
  for (const field of ['title', 'description', 'channelTitle', 'channelSubtitle', 'ctaLabel', 'ctaUrl', 'secondaryLabel', 'delayMs', 'displayMode']) {
    assert.match(config, new RegExp(`\\b${field}:`), `missing editable ${field} setting`);
  }
});
