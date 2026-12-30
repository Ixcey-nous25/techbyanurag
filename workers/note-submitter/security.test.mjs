import assert from 'node:assert/strict';
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import worker from './index.ts';
import { renderSafeNoteMarkdown } from '../../src/lib/render-note-markdown.ts';

const ORIGIN = 'https://techbyanurag.me';
const PRIVATE_KEY = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
}).privateKey;
globalThis.crypto ??= webcrypto;

const validPayload = () => ({
  title: 'A safe note title',
  description: 'A sufficiently long description.',
  tags: ['recon', 'safe-tag'],
  difficulty: 'intermediate',
  body: 'A safe Markdown paragraph with **formatting**.',
  turnstileToken: 'turnstile-test-token',
});

const makeEnv = (overrides = {}) => ({
  ALLOWED_ORIGINS: ORIGIN,
  GITHUB_APP_ID: '6467604',
  GITHUB_INSTALLATION_ID: '199466930',
  GITHUB_APP_PRIVATE_KEY: PRIVATE_KEY,
  GITHUB_OWNER: 'Ixcey-nous25',
  GITHUB_REPOSITORY: 'techbyanurag',
  GITHUB_BASE_BRANCH: 'main',
  TURNSTILE_HOSTNAME: 'techbyanurag.me',
  TURNSTILE_ACTION: 'note_submission',
  TURNSTILE_SECRET_KEY: 'turnstile-test-secret',
  SUBMISSION_LIMITER: { limit: async () => ({ success: true }) },
  ...overrides,
});

function installGithubMock(t, options = {}) {
  const previousFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    requests.push({ url, method, init });

    if (url.pathname.endsWith('/siteverify')) {
      return Response.json(options.turnstileResponse ?? {
        success: true,
        hostname: 'techbyanurag.me',
        action: 'note_submission',
        'error-codes': [],
      });
    }
    if (url.pathname.endsWith('/access_tokens')) {
      if (options.tokenFailure) {
        return Response.json(options.tokenFailure, { status: options.tokenStatus ?? 401 });
      }
      return Response.json({ token: 'installation-test-token' }, { status: 201 });
    }
    if (url.pathname.endsWith('/git/ref/heads/main')) {
      return Response.json({ object: { sha: 'base-sha' } });
    }
    if (url.pathname.endsWith('/git/refs') && method === 'POST') {
      return Response.json({ ref: 'refs/heads/note-submission/test' }, { status: 201 });
    }
    if (url.pathname.includes('/contents/') && method === 'PUT') {
      options.contentRequest = { url, body: JSON.parse(init.body) };
      return Response.json({ content: { path: url.pathname } }, { status: 201 });
    }
    if (url.pathname.endsWith('/pulls') && method === 'POST') {
      options.pullRequestRequest = JSON.parse(init.body);
      if (options.pullRequestFailure) {
        return Response.json(options.pullRequestFailure, { status: 422 });
      }
      return Response.json({
        number: 42,
        html_url: 'https://github.com/Ixcey-nous25/techbyanurag/pull/42',
      }, { status: 201 });
    }
    if (url.pathname.includes('/git/refs/heads/') && method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected mocked API request: ${method} ${url}`);
  };
  t.after(() => {
    globalThis.fetch = previousFetch;
  });
  return { requests, options };
}

function makeRequest({
  method = 'POST',
  origin = ORIGIN,
  payload = validPayload(),
  contentType = 'application/json',
  body,
} = {}) {
  const headers = {};
  if (origin !== null) headers.Origin = origin;
  if (contentType) headers['Content-Type'] = contentType;
  const init = { method, headers };
  if (method === 'POST') init.body = body ?? JSON.stringify(payload);
  return new Request('https://note-submitter.example.workers.dev/', init);
}

function assertSecurityHeaders(response, expectedOrigin = ORIGIN) {
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), expectedOrigin);
  assert.match(response.headers.get('Vary') ?? '', /Origin/);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
}

async function submit(payload, options = {}) {
  return worker.fetch(makeRequest({ payload, ...options }), makeEnv(options.env));
}

test('sanitizes Markdown HTML and dangerous URI schemes in the site renderer', async () => {
  const html = await renderSafeNoteMarkdown([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<svg onload=alert(1)>',
    '[javascript](javascript:alert(1))',
    '[data](data:text/html,alert(1))',
    '[vbscript](vbscript:msgbox(1))',
    'Safe **Markdown** remains.',
  ].join('\n\n'));
  assert.doesNotMatch(html, /<script|<img|<svg|onerror|onload|javascript:|data:|vbscript:/i);
  assert.match(html, /Safe <strong>Markdown<\/strong> remains/);

  const code = await renderSafeNoteMarkdown('```html\n<script>alert(1)</script>\n```');
  assert.doesNotMatch(code, /<script>/i);
  assert.match(code, /(?:&lt;|&#x3c;)script/i);
});

test('rejects raw HTML and unsafe link schemes before writing a note', async (t) => {
  installGithubMock(t);
  for (const body of [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '[x](javascript:alert(1))',
    '[x](data:text/html,alert(1))',
    '[x](vbscript:msgbox(1))',
    '[x](java&#x73;cript:alert(1))',
  ]) {
    const response = await submit({ ...validPayload(), body });
    assert.equal(response.status, 400, body);
    const result = await response.json();
    assert.ok(result.fieldErrors.body, body);
    assertSecurityHeaders(response);
  }
});

test('returns field-specific errors for invalid lengths, tags, and difficulty', async (t) => {
  installGithubMock(t);
  const response = await submit({
    title: 'x',
    description: 'short',
    tags: [...Array(9).fill('tag'), '!!!', 'x'.repeat(33)],
    difficulty: 'expert',
    body: 'short',
    turnstileToken: '',
  });
  assert.equal(response.status, 400);
  assertSecurityHeaders(response);
  const { fieldErrors } = await response.json();
  assert.match(fieldErrors.title, /at least 4/);
  assert.match(fieldErrors.description, /at least 10/);
  assert.match(fieldErrors.tags, /no more than 8/);
  assert.match(fieldErrors.tags, /32 characters or fewer/);
  assert.match(fieldErrors.tags, /at least one letter or number/);
  assert.match(fieldErrors.difficulty, /valid difficulty/);
  assert.match(fieldErrors.body, /at least 20/);
  assert.match(fieldErrors.turnstileToken, /verification challenge/);
});

test('rejects unexpected and prototype-polluting keys and non-object JSON', async (t) => {
  installGithubMock(t);
  const prototypePayload = `{"title":"Safe title","description":"Valid description","tags":[],"difficulty":"beginner","body":"A safe body long enough for validation.","turnstileToken":"token","__proto__":{"isAdmin":true}}`;
  for (const body of [
    prototypePayload,
    JSON.stringify({ ...validPayload(), constructor: { prototype: { isAdmin: true } } }),
    JSON.stringify({ ...validPayload(), prototype: {} }),
    JSON.stringify({ ...validPayload(), unexpected: true }),
    'null',
    '[]',
    '"string"',
  ]) {
    const response = await worker.fetch(makeRequest({ body }), makeEnv());
    assert.equal(response.status, 400);
    assertSecurityHeaders(response);
  }
});

test('rejects malformed JSON, invalid UTF-8, and a streamed body over the byte limit', async (t) => {
  installGithubMock(t);
  const malformed = await worker.fetch(makeRequest({ body: '{"title":' }), makeEnv());
  assert.equal(malformed.status, 400);
  assert.deepEqual((await malformed.json()).fieldErrors, {});
  assertSecurityHeaders(malformed);

  const invalidUtf8 = await worker.fetch(makeRequest({
    body: new Uint8Array([0xc3, 0x28]),
  }), makeEnv());
  assert.equal(invalidUtf8.status, 400);
  assert.ok((await invalidUtf8.json()).fieldErrors.body);
  assertSecurityHeaders(invalidUtf8);

  const oversized = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(24_001).fill(0x20));
      controller.close();
    },
  });
  const oversizedRequest = new Request('https://note-submitter.example.workers.dev/', {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: oversized,
    duplex: 'half',
  });
  const tooLarge = await worker.fetch(oversizedRequest, makeEnv());
  assert.equal(tooLarge.status, 413);
  assert.ok((await tooLarge.json()).fieldErrors.body);
  assertSecurityHeaders(tooLarge);
});

test('enforces JSON media type, root POST route, and POST-only methods', async (t) => {
  installGithubMock(t);
  const wrongType = await worker.fetch(makeRequest({ contentType: 'application/jsonp' }), makeEnv());
  assert.equal(wrongType.status, 415);
  assertSecurityHeaders(wrongType);

  for (const method of ['GET', 'PUT', 'DELETE', 'PATCH']) {
    const response = await worker.fetch(makeRequest({ method }), makeEnv());
    assert.equal(response.status, 405, method);
    assertSecurityHeaders(response);
  }

  const wrongPath = await worker.fetch(
    new Request('https://note-submitter.example.workers.dev/submit', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload()),
    }),
    makeEnv()
  );
  assert.equal(wrongPath.status, 404);
  assertSecurityHeaders(wrongPath);
});

test('answers valid preflight requests with the exact CORS policy', async () => {
  const response = await worker.fetch(new Request(
    'https://note-submitter.example.workers.dev/',
    {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    }
  ), makeEnv());
  assert.equal(response.status, 204);
  assertSecurityHeaders(response);
  assert.equal(response.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
  assert.equal(response.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal(response.headers.get('Access-Control-Max-Age'), '86400');
});

test('rejects missing and spoofed origins using exact matching', async (t) => {
  installGithubMock(t);
  for (const request of [
    makeRequest({ origin: null }),
    makeRequest({ origin: 'https://techbyanurag.me.evil.com' }),
    makeRequest({ origin: 'https://eviltechbyanurag.me' }),
  ]) {
    const response = await worker.fetch(request, makeEnv());
    assert.equal(response.status, 403);
    assertSecurityHeaders(response);
  }
});

test('rate limiting fails closed before Turnstile or GitHub calls', async (t) => {
  const mock = installGithubMock(t);
  let limitedBy = '';
  const env = makeEnv({
    SUBMISSION_LIMITER: {
      limit: async ({ key }) => {
        limitedBy = key;
        return { success: false };
      },
    },
  });
  const request = makeRequest();
  request.headers.set('CF-Connecting-IP', '192.0.2.10');
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 429);
  assert.equal(limitedBy, '192.0.2.10');
  assert.equal(mock.requests.length, 0);
  assertSecurityHeaders(response);

  const missingLimiter = await worker.fetch(
    makeRequest(),
    makeEnv({ SUBMISSION_LIMITER: undefined })
  );
  assert.equal(missingLimiter.status, 500);
  assert.equal(mock.requests.length, 0);
  assertSecurityHeaders(missingLimiter);

  const invalidBaseBranch = await worker.fetch(
    makeRequest(),
    makeEnv({ GITHUB_BASE_BRANCH: 'main\n@everyone' })
  );
  assert.equal(invalidBaseBranch.status, 500);
  assert.equal(mock.requests.length, 0);
  assertSecurityHeaders(invalidBaseBranch);
});

test('maps Turnstile invalid, reused, hostname, and action failures to the field', async (t) => {
  const mock = installGithubMock(t, {
    turnstileResponse: {
      success: false,
      hostname: 'techbyanurag.me',
      action: 'note_submission',
      'error-codes': ['timeout-or-duplicate'],
    },
  });
  const env = makeEnv();
  const request = makeRequest();
  request.headers.set('CF-Connecting-IP', '192.0.2.11');
  const reused = await worker.fetch(request, env);
  assert.equal(reused.status, 400);
  assert.match((await reused.json()).fieldErrors.turnstileToken, /already used/);
  assertSecurityHeaders(reused);
  const siteverifyRequest = mock.requests.find(({ url }) => url.pathname.endsWith('/siteverify'));
  assert.equal(JSON.parse(siteverifyRequest.init.body).remoteip, '192.0.2.11');

  mock.options.turnstileResponse = {
    success: true,
    hostname: 'wrong.example',
    action: 'note_submission',
    'error-codes': [],
  };
  const wrongHost = await submit(validPayload(), {
    env,
  });
  assert.equal(wrongHost.status, 400);
  assert.match((await wrongHost.json()).fieldErrors.turnstileToken, /unexpected host/);

  mock.options.turnstileResponse = {
    success: true,
    hostname: 'techbyanurag.me',
    action: 'unexpected_action',
    'error-codes': [],
  };
  const wrongAction = await submit(validPayload(), { env });
  assert.equal(wrongAction.status, 400);
  assert.match((await wrongAction.json()).fieldErrors.turnstileToken, /action was invalid/);
});

test('valid submission writes quoted frontmatter and a bounded safe path', async (t) => {
  const mock = installGithubMock(t);
  const response = await submit({
    ...validPayload(),
    title: 'Safe title\n---\nlayout: evil',
    description: 'A description: \nlayout: evil',
    tags: ['Recon \n Methodology'],
    difficulty: 'advanced',
    body: 'Safe Markdown content with a [safe link](https://example.com).',
  });
  assert.equal(response.status, 201);
  assertSecurityHeaders(response);

  const path = mock.options.contentRequest.url.pathname;
  const slug = path.match(/\/src\/content\/notes\/([a-z0-9-]+)\.md$/)?.[1];
  assert.ok(slug);
  assert.ok(slug.length <= 64);
  assert.match(slug, /^[a-z0-9-]+$/);
  assert.doesNotMatch(slug, /\.\.|%2e/i);
  assert.doesNotMatch(slug, /[\\/\u0000]/);

  const file = Buffer.from(mock.options.contentRequest.body.content, 'base64').toString('utf8');
  assert.match(file, /^title: "Safe title---layout: evil"$/m);
  assert.match(file, /^description: "A description: layout: evil"$/m);
  assert.match(file, /^tags: \["recon-methodology"\]$/m);
  assert.match(file, /^difficulty: "advanced"$/m);
  assert.doesNotMatch(file, /^layout: evil$/m);

  const branchRequest = mock.requests.find(({ url, method }) => method === 'POST' && url.pathname.endsWith('/git/refs'));
  const branch = JSON.parse(branchRequest.init.body).ref;
  assert.match(branch, /^refs\/heads\/note-submission\/[a-z0-9-]+$/);
  assert.doesNotMatch(branch, /@|close|issue/i);
  assert.match(mock.options.contentRequest.body.message, /^Submit note for review: [a-z0-9-]+$/);
  assert.doesNotMatch(mock.options.contentRequest.body.message, /@|close\s+#/i);
  assert.match(mock.options.pullRequestRequest.title, /^Note submission: [a-z0-9-]+$/);
  assert.doesNotMatch(mock.options.pullRequestRequest.body, /@|close\s+#/i);
});

test('normalizes traversal, null-byte, Unicode, and reserved-name titles into safe slugs', async (t) => {
  const mock = installGithubMock(t);
  for (const title of ['../../etc/passwd', 'nul\u0000../escape', '日本語 title', 'CON!']) {
    const response = await submit({ ...validPayload(), title });
    assert.equal(response.status, 201);
  }
  const paths = mock.requests
    .filter(({ url, method }) => method === 'PUT' && url.pathname.includes('/contents/'))
    .map(({ url }) => url.pathname);
  assert.equal(paths.length, 4);
  for (const path of paths) {
    const slug = path.match(/\/src\/content\/notes\/([a-z0-9-]+)\.md$/)?.[1];
    assert.ok(slug);
    assert.ok(slug.length <= 64);
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.doesNotMatch(slug, /\.\.|%2e/i);
    assert.doesNotMatch(slug, /[\\/\u0000]/);
  }
  assert.match(paths.at(-1), /\/notes\/note-[a-f0-9]{8}\.md$/);
});

test('keeps secrets and stack traces out of API failure logs and client responses', async (t) => {
  const mock = installGithubMock(t, {
    pullRequestFailure: {
      message: 'Rejected',
      token: 'installation-test-token',
      private_key: PRIVATE_KEY,
      secret: 'turnstile-test-secret',
      stack: 'Error: private detail\\n    at internal (worker.js:1:2)',
    },
  });
  const logs = [];
  const originalError = console.error;
  console.error = (...args) => logs.push(args);
  t.after(() => {
    console.error = originalError;
  });
  const response = await submit(validPayload());
  assert.equal(response.status, 502);
  const responseText = await response.text();
  assert.doesNotMatch(responseText, /installation-test-token|turnstile-test-secret|PRIVATE KEY|stack/i);
  assert.match(responseText, /review request could not be created/i);
  const logText = JSON.stringify(logs);
  assert.doesNotMatch(logText, /installation-test-token|turnstile-test-secret|PRIVATE KEY|internal \(worker\.js/);
  assert.match(logText, /422/);
  assert.equal(mock.options.pullRequestRequest.head.startsWith('note-submission/'), true);
});

test('form status handling uses text nodes and prevents unsafe autocomplete/double-submit', async () => {
  const page = await readFile(new URL('../../src/pages/notes/index.astro', import.meta.url), 'utf8');
  const formScript = page.slice(page.indexOf('interface SubmissionResponse'));
  assert.match(page, /autocomplete="off"/);
  assert.match(page, /novalidate/);
  assert.match(formScript, /let isSubmitting = false/);
  assert.match(formScript, /status\.textContent/);
  assert.doesNotMatch(formScript, /\.innerHTML\s*=|insertAdjacentHTML/);
});

test('public Supabase roles retain read access but lose note write privileges', async () => {
  const migration = await readFile(
    new URL('../../supabase/migrations/20261230130000_revoke_public_note_writes.sql', import.meta.url),
    'utf8'
  );
  assert.match(migration, /REVOKE ALL ON TABLE public\.notes FROM anon, authenticated/i);
  assert.match(migration, /GRANT SELECT ON TABLE public\.notes TO anon, authenticated/i);
  assert.match(migration, /DROP POLICY IF EXISTS "notes_insert"/i);
  assert.match(migration, /DROP POLICY IF EXISTS "notes_update"/i);
  assert.match(migration, /DROP POLICY IF EXISTS "notes_delete"/i);
});
