import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './index.ts';

const ORIGIN = 'https://techbyanurag.me';
const serviceRole = 'test-service-role-key';
const payload = {
  name: 'Test Sender',
  email: 'person@example.test',
  subject: 'A project question',
  message: 'I would like to discuss a security research collaboration.',
  turnstileToken: 'test-turnstile-response',
  company: '',
};

function request({ origin = ORIGIN, method = 'POST', body = payload, ip = '192.0.2.10' } = {}) {
  const headers = new Headers();
  if (origin !== null) headers.set('Origin', origin);
  if (ip) headers.set('CF-Connecting-IP', ip);
  if (method === 'POST') headers.set('Content-Type', 'application/json');
  return new Request('https://contact-submitter.example.workers.dev/', {
    method,
    headers,
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

function env(overrides = {}) {
  return {
    CONTACT_LIMITER: { async limit() { return { success: true }; } },
    TURNSTILE_SECRET_KEY: ' test-turnstile-secret ',
    SUPABASE_URL: 'https://project.example.test',
    SUPABASE_SERVICE_ROLE_KEY: serviceRole,
    ...overrides,
  };
}

async function withFetchMock(t, handler) {
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    return handler(url, init);
  };
  t.after(() => { globalThis.fetch = previousFetch; });
  return calls;
}

function assertCors(response, origin = ORIGIN) {
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  assert.match(response.headers.get('Vary') ?? '', /Origin/);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
}

test('allows only the contact origin and loopback development origins', async () => {
  const denied = await worker.fetch(request({ origin: 'https://techbyanurag.me.attacker.test' }), env());
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  for (const origin of [ORIGIN, 'http://localhost:4321', 'http://127.0.0.1:8787']) {
    const response = await worker.fetch(request({ method: 'OPTIONS', origin }), env());
    assert.equal(response.status, 204);
    assertCors(response, origin);
  }
});

test('rejects malformed or out-of-range fields before external calls', async (t) => {
  const calls = await withFetchMock(t, () => {
    throw new Error('Invalid submissions must not reach external services.');
  });
  const invalid = [
    { ...payload, email: 'not-an-email' },
    { ...payload, message: 'too short' },
    { ...payload, name: 'x' },
    { ...payload, extra: 'unexpected' },
    { ...payload, company: 'filled honeypot' },
  ];
  for (const [index, body] of invalid.entries()) {
    const response = await worker.fetch(
      request({ body, ip: `192.0.2.${20 + index}` }),
      env(),
    );
    assert.equal(response.status, 400);
    assertCors(response);
    assert.equal(typeof (await response.json()).error, 'string');
  }
  assert.equal(calls.length, 0);
});

test('verifies Turnstile before writing to Supabase and returns no submitted data', async (t) => {
  const calls = await withFetchMock(t, async (url, init) => {
    if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      const body = init.body;
      assert.ok(body instanceof FormData);
      assert.equal(body.get('secret'), 'test-turnstile-secret');
      assert.equal(body.get('response'), payload.turnstileToken);
      assert.equal(body.get('remoteip'), '192.0.2.10');
      return Response.json({ success: true, hostname: 'techbyanurag.me', action: 'contact' });
    }
    assert.equal(url.href, 'https://project.example.test/rest/v1/contact_messages');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.get('apikey'), serviceRole);
    assert.equal(init.headers.get('Authorization'), `Bearer ${serviceRole}`);
    assert.deepEqual(JSON.parse(init.body), {
      name: payload.name,
      email: payload.email,
      subject: payload.subject,
      message: payload.message,
    });
    return new Response(null, { status: 201 });
  });

  const response = await worker.fetch(request(), env());
  assert.equal(response.status, 202);
  assertCors(response);
  const responseText = await response.text();
  assert.deepEqual(JSON.parse(responseText), {
    ok: true,
    message: 'Thanks — your message has been received.',
  });
  assert.equal(calls.length, 2);
  assert.doesNotMatch(responseText, /person@example\.test|service-role-key|turnstile-secret/);
});

test('accepts a verified hostname when Turnstile omits the optional action', async (t) => {
  const calls = await withFetchMock(t, async (url) => {
    if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return Response.json({ success: true, hostname: 'techbyanurag.me', action: '' });
    }
    return new Response(null, { status: 201 });
  });
  const response = await worker.fetch(request({ ip: '192.0.2.40' }), env());
  assert.equal(response.status, 202);
  assert.equal(calls.length, 2);
});

test('rejects a mismatched Turnstile action or hostname even when success is true', async (t) => {
  let verification = { success: true, hostname: 'techbyanurag.me', action: 'other' };
  const calls = await withFetchMock(t, async () => Response.json(verification));
  const actionResponse = await worker.fetch(request({ ip: '192.0.2.41' }), env());
  assert.equal(actionResponse.status, 400);
  assert.equal(calls.length, 1);

  verification = { success: true, hostname: 'attacker.example', action: 'contact' };
  const hostnameResponse = await worker.fetch(request({ ip: '192.0.2.42' }), env());
  assert.equal(hostnameResponse.status, 400);
  assert.equal(calls.length, 2);
});

test('uses modern Supabase secret keys as apikey without treating them as JWTs', async (t) => {
  const modernKey = 'sb_secret_test-modern-key';
  await withFetchMock(t, async (url, init) => {
    if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return Response.json({ success: true, hostname: 'techbyanurag.me', action: 'contact' });
    }
    assert.equal(init.headers.get('apikey'), modernKey);
    assert.equal(init.headers.get('Authorization'), null);
    return new Response(null, { status: 201 });
  });
  const response = await worker.fetch(request({ ip: '192.0.2.43' }), env({
    SUPABASE_SERVICE_ROLE_KEY: modernKey,
  }));
  assert.equal(response.status, 202);
});

test('fails closed when Turnstile rejects a token and never writes it', async (t) => {
  const calls = await withFetchMock(t, async () =>
    Response.json({ success: false, hostname: 'techbyanurag.me', action: 'contact' }));
  const response = await worker.fetch(request({ ip: '192.0.2.50' }), env());
  assert.equal(response.status, 400);
  assertCors(response);
  assert.equal(calls.length, 1);
  assert.deepEqual(await response.json(), {
    error: 'Complete the verification challenge and try again.',
    fieldErrors: { turnstileToken: 'Verification failed. Please try again.' },
  });
});

test('fails closed if the rate-limit binding is unavailable or rejects', async () => {
  const missing = await worker.fetch(request(), env({ CONTACT_LIMITER: undefined }));
  assert.equal(missing.status, 503);
  assert.doesNotMatch(await missing.text(), /rate limiter is unavailable/);

  const limited = await worker.fetch(request({ ip: '192.0.2.60' }), env({
    CONTACT_LIMITER: { async limit() { return { success: false }; } },
  }));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
});

test('does not disclose storage or upstream failures', async (t) => {
  await withFetchMock(t, async (url) => {
    if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return Response.json({ success: true, hostname: 'techbyanurag.me', action: 'contact' });
    }
    return new Response('private storage diagnostic', { status: 500 });
  });
  const response = await worker.fetch(request({ ip: '192.0.2.70' }), env());
  assert.equal(response.status, 503);
  const text = await response.text();
  assert.doesNotMatch(text, /private storage diagnostic|test-service-role-key/);
  assert.deepEqual(JSON.parse(text), {
    error: 'Your message could not be sent. Please try again later.',
  });
});
