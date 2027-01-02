import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { handleRequest, VisitorCounterDO } from './index.ts';

const TRUSTED_ORIGIN = 'https://techbyanurag.me';
const OTHER_TRUSTED_ORIGIN = 'https://notes.techbyanurag.me';

function createHarness({
  clock = () => Date.now(),
  allowLocalhost = false,
  originRateAllowed = true,
  sessionRateAllowed = true,
} = {}) {
  const database = new DatabaseSync(':memory:');
  const sql = {
    exec(query, ...bindings) {
      if (/^\s*(?:SELECT|WITH)\b/i.test(query)) {
        return { toArray: () => database.prepare(query).all(...bindings) };
      }
      if (/^\s*CREATE\b/i.test(query) && query.includes(';')) {
        database.exec(query);
        return { toArray: () => [] };
      }
      database.prepare(query).run(...bindings);
      return { toArray: () => [] };
    },
  };
  const state = {
    storage: { sql },
    blockConcurrencyWhile: (callback) => callback(),
  };
  const durableObject = new VisitorCounterDO(
    state,
    { ALLOW_LOCALHOST: allowLocalhost ? 'true' : 'false' },
    clock,
  );
  const originKeys = [];
  const sessionKeys = [];
  const env = {
    ALLOW_LOCALHOST: allowLocalhost ? 'true' : 'false',
    VISITOR_COUNTER: {
      idFromName: (name) => name,
      get: (name) => {
        assert.equal(name, 'global');
        return { fetch: (request) => durableObject.fetch(request) };
      },
    },
    VISITOR_ORIGIN_LIMITER: {
      limit: async ({ key }) => {
        originKeys.push(key);
        return { success: originRateAllowed };
      },
    },
    VISITOR_LIMITER: {
      limit: async ({ key }) => {
        sessionKeys.push(key);
        return { success: sessionRateAllowed };
      },
    },
  };

  function request(path, { method = 'GET', origin = TRUSTED_ORIGIN, body, headers = {} } = {}) {
    const requestHeaders = new Headers({ Origin: origin, ...headers });
    if (body !== undefined && !requestHeaders.has('Content-Type')) {
      requestHeaders.set('Content-Type', 'application/json');
    }
    return handleRequest(
      new Request(`https://counter.test${path}`, {
        method,
        headers: requestHeaders,
        body,
      }),
      env,
    );
  }

  function postVisit(sessionId, action = 'heartbeat', options = {}) {
    return request('/visit', {
      method: 'POST',
      body: JSON.stringify({ sessionId, action }),
      ...options,
    });
  }

  return { database, env, originKeys, postVisit, request, sessionKeys };
}

async function responseJson(response) {
  return response.json();
}

test('allows only the production Origin allowlist and explicit localhost development mode', async () => {
  const harness = createHarness();
  const allowed = await harness.request('/stats', { origin: OTHER_TRUSTED_ORIGIN });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), OTHER_TRUSTED_ORIGIN);

  const denied = await harness.request('/stats', { origin: 'https://attacker.example' });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  assert.deepEqual(await responseJson(denied), { error: 'Forbidden' });

  const localDenied = await harness.request('/stats', { origin: 'http://localhost:4321' });
  assert.equal(localDenied.status, 403);
  const localAllowed = await createHarness({ allowLocalhost: true }).request('/stats', {
    origin: 'http://localhost:4321',
  });
  assert.equal(localAllowed.status, 200);
  assert.equal(localAllowed.headers.get('Access-Control-Allow-Origin'), 'http://localhost:4321');
});

test('rejects unsupported methods and returns security headers on API responses', async () => {
  const harness = createHarness();
  const response = await harness.request('/stats', { method: 'PUT' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'GET, POST, OPTIONS');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Vary'), 'Origin');
  assert.equal(response.headers.get('Access-Control-Allow-Methods'), 'GET, POST, OPTIONS');

  const wrongEndpointMethod = await harness.request('/visit', { method: 'GET' });
  assert.equal(wrongEndpointMethod.status, 405);
  assert.equal(wrongEndpointMethod.headers.get('Allow'), 'POST, OPTIONS');

  const preflight = await harness.request('/visit', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), TRUSTED_ORIGIN);
});

test('rejects oversized, malformed, wrongly typed, and invalid visit payloads', async () => {
  const harness = createHarness();
  const largeBody = JSON.stringify({ sessionId: 'a'.repeat(1_100), action: 'heartbeat' });
  assert.equal(
    (await harness.request('/visit', { method: 'POST', body: largeBody })).status,
    413,
  );
  assert.equal(
    (await harness.request('/visit', { method: 'POST', body: '{bad json' })).status,
    400,
  );
  assert.equal(
    (
      await harness.request('/visit', {
        method: 'POST',
        body: JSON.stringify({ sessionId: 'a'.repeat(20), action: 'heartbeat' }),
        headers: { 'Content-Type': 'text/plain' },
      })
    ).status,
    415,
  );

  for (const payload of [
    { sessionId: '', action: 'heartbeat' },
    { sessionId: 'short', action: 'heartbeat' },
    { sessionId: 'a'.repeat(65), action: 'heartbeat' },
    { sessionId: 'a'.repeat(20), action: 'remove' },
    { sessionId: 'a'.repeat(20), action: 'heartbeat', ip: '203.0.113.1' },
  ]) {
    const response = await harness.request('/visit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 400);
  }

  const forgedLength = await harness.request('/visit', {
    method: 'POST',
    body: JSON.stringify({ sessionId: 'a'.repeat(20), action: 'heartbeat' }),
    headers: { 'Content-Length': '999999' },
  });
  assert.equal(forgedLength.status, 413);
});

test('counts each anonymous session at most once per 24 hours and stats are read-only', async () => {
  let now = 1_000_000;
  const harness = createHarness({ clock: () => now });
  const sessionId = '8a32e823-97e2-4cba-9db6-feb63b598f80';

  assert.deepEqual(await responseJson(await harness.postVisit(sessionId)), { live: 1, total: 1 });
  now += 23 * 60 * 60 * 1_000;
  assert.deepEqual(await responseJson(await harness.postVisit(sessionId)), { live: 1, total: 1 });
  assert.deepEqual(await responseJson(await harness.request('/stats')), { live: 1, total: 1 });

  now += 60 * 60 * 1_000 - 1;
  assert.deepEqual(await responseJson(await harness.postVisit(sessionId)), { live: 1, total: 1 });
  now += 1;
  assert.deepEqual(await responseJson(await harness.postVisit(sessionId)), { live: 1, total: 2 });
});

test('expires live sessions after 60 seconds and removes a session on leave', async () => {
  let now = 5_000_000;
  const harness = createHarness({ clock: () => now });
  const firstSession = '3b8c5a91-8a77-4be6-912c-e0531ef4e211';
  const secondSession = '686c1647-04be-47c1-b285-c24e8ecb193f';

  assert.deepEqual(await responseJson(await harness.postVisit(firstSession)), { live: 1, total: 1 });
  assert.deepEqual(await responseJson(await harness.postVisit(secondSession)), { live: 2, total: 2 });
  assert.deepEqual(
    await responseJson(await harness.postVisit(firstSession, 'leave')),
    { live: 1, total: 2 },
  );

  now += 60_001;
  assert.deepEqual(await responseJson(await harness.request('/stats')), { live: 0, total: 2 });
});

test('applies edge and per-session rate limits without leaking internal details', async () => {
  const edgeLimited = createHarness({ originRateAllowed: false });
  const deniedByEdge = await edgeLimited.postVisit('6f136547-7528-4e84-9d8b-03d4a39ef05c');
  assert.equal(deniedByEdge.status, 429);
  assert.deepEqual(await responseJson(deniedByEdge), { error: 'Rate limit exceeded' });
  assert.deepEqual(edgeLimited.originKeys, [TRUSTED_ORIGIN]);
  assert.deepEqual(edgeLimited.sessionKeys, []);

  const statsLimited = await createHarness({ originRateAllowed: false }).request('/stats');
  assert.equal(statsLimited.status, 429);

  const sessionLimited = createHarness({ sessionRateAllowed: false });
  const deniedBySession = await sessionLimited.postVisit('6f136547-7528-4e84-9d8b-03d4a39ef05c');
  assert.equal(deniedBySession.status, 429);
  assert.deepEqual(sessionLimited.sessionKeys, ['6f136547-7528-4e84-9d8b-03d4a39ef05c']);

  let now = 10_000_000;
  const durableObjectLimited = createHarness({ clock: () => now });
  const id = '0cd6db5a-2db1-4df0-b8ac-508459b11569';
  for (let count = 0; count < 30; count += 1) {
    assert.equal((await durableObjectLimited.postVisit(id)).status, 200);
  }
  const tooMany = await durableObjectLimited.postVisit(id);
  assert.equal(tooMany.status, 429);
  assert.deepEqual(await responseJson(tooMany), { error: 'Rate limit exceeded' });
  now += 60_001;
  assert.equal((await durableObjectLimited.postVisit(id)).status, 200);
});

test('returns generic JSON when rate-limit or Durable Object bindings fail', async () => {
  const rateBindingFailure = createHarness();
  rateBindingFailure.env.VISITOR_ORIGIN_LIMITER.limit = async () => {
    throw new Error('binding diagnostic must stay private');
  };
  const rateResponse = await rateBindingFailure.request('/stats');
  assert.equal(rateResponse.status, 503);
  assert.deepEqual(await responseJson(rateResponse), { error: 'Service unavailable' });

  const durableObjectFailure = createHarness();
  durableObjectFailure.env.VISITOR_COUNTER.get = () => {
    throw new Error('Durable Object diagnostic must stay private');
  };
  const objectResponse = await durableObjectFailure.request('/stats');
  assert.equal(objectResponse.status, 503);
  assert.deepEqual(await responseJson(objectResponse), { error: 'Service unavailable' });
});

test('SQLite stores only anonymous session identifiers and timestamps, never request PII', async () => {
  const harness = createHarness();
  const tableNames = harness.database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map(({ name }) => name);
  const columns = tableNames.flatMap((table) =>
    harness.database.prepare(`PRAGMA table_info(${table})`).all().map(({ name }) => name),
  );

  assert.deepEqual(new Set(tableNames), new Set([
    'counter_state',
    'live_sessions',
    'counted_visits',
    'session_request_windows',
  ]));
  assert.equal(
    columns.some((column) => /(?:ip|user.?agent|cookie|email|name|token)/i.test(column)),
    false,
  );
});
