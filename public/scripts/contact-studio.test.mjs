import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('contact controller source remains external and CSP-compatible', async () => {
  const source = await readFile(new URL('./contact-studio.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /innerHTML|eval\(/);
  assert.match(source, /astro:before-swap/);
  assert.match(source, /expired-callback/);
  assert.match(source, /turnstile\?\.reset/);
});
