const LIVE_WINDOW_MS = 60_000;
const VISIT_WINDOW_MS = 24 * 60 * 60 * 1_000;
const REQUEST_WINDOW_MS = 60_000;
const SESSION_REQUEST_LIMIT = 30;
const MAX_BODY_BYTES = 1_024;
const SESSION_ID_PATTERN = /^[a-zA-Z0-9_-]{16,64}$/;
const MAX_SAFE_COUNT = Number.MAX_SAFE_INTEGER;
const ALLOWED_ORIGINS = new Set([
  'https://techbyanurag.me',
  'https://notes.techbyanurag.me',
  'https://visualize.techbyanurag.me',
]);

type SqlValue = string | number | null | Uint8Array;

interface SqlCursor<T extends Record<string, unknown>> {
  toArray(): T[];
}

interface SqlStorage {
  exec<T extends Record<string, unknown> = Record<string, unknown>>(
    query: string,
    ...bindings: SqlValue[]
  ): SqlCursor<T>;
}

interface DurableObjectState {
  storage: { sql: SqlStorage };
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}

export interface Env {
  VISITOR_COUNTER: DurableObjectNamespace;
  VISITOR_LIMITER: RateLimitBinding;
  VISITOR_ORIGIN_LIMITER: RateLimitBinding;
  ALLOW_LOCALHOST?: string;
}

interface VisitPayload {
  sessionId: string;
  action: 'heartbeat' | 'leave';
}

type ParsedPayload =
  | { ok: true; payload: VisitPayload }
  | { ok: false; response: Response };

function jsonResponse(
  body: unknown,
  status = 200,
  additionalHeaders?: HeadersInit,
): Response {
  const headers = new Headers(additionalHeaders);
  headers.set('Cache-Control', 'no-store');
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Vary', 'Origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

function withCors(response: Response, origin: string | null): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('Vary', 'Origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (origin && isAllowedOrigin(origin, { ALLOW_LOCALHOST: 'true' })) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '600');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isAllowedOrigin(origin: string, env: Pick<Env, 'ALLOW_LOCALHOST'>): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (env.ALLOW_LOCALHOST !== 'true') return false;

  try {
    const url = new URL(origin);
    return (
      url.origin === origin &&
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

async function readJsonPayload(request: Request): Promise<ParsedPayload> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return { ok: false, response: jsonResponse({ error: 'Invalid request' }, 415) };
  }

  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return { ok: false, response: jsonResponse({ error: 'Invalid request' }, 400) };
    }
    if (Number(contentLength) > MAX_BODY_BYTES) {
      return { ok: false, response: jsonResponse({ error: 'Payload too large' }, 413) };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, response: jsonResponse({ error: 'Invalid request' }, 400) };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, response: jsonResponse({ error: 'Payload too large' }, 413) };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const payload: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (
      !payload ||
      typeof payload !== 'object' ||
      !('sessionId' in payload) ||
      !('action' in payload) ||
      Object.keys(payload).length !== 2 ||
      typeof payload.sessionId !== 'string' ||
      !SESSION_ID_PATTERN.test(payload.sessionId) ||
      (payload.action !== 'heartbeat' && payload.action !== 'leave')
    ) {
      return { ok: false, response: jsonResponse({ error: 'Invalid request' }, 400) };
    }

    return {
      ok: true,
      payload: { sessionId: payload.sessionId, action: payload.action },
    };
  } catch {
    return { ok: false, response: jsonResponse({ error: 'Invalid request' }, 400) };
  }
}

function requestMethodError(allow: string): Response {
  return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: allow });
}

async function applyRateLimit(binding: RateLimitBinding, key: string): Promise<boolean> {
  const result = await binding.limit({ key });
  return result.success;
}

export class VisitorCounterDO {
  private readonly ready: Promise<void>;
  private readonly ctx: DurableObjectState;
  private readonly env: Pick<Env, 'ALLOW_LOCALHOST'>;
  private readonly clock: () => number;

  constructor(
    ctx: DurableObjectState,
    env: Pick<Env, 'ALLOW_LOCALHOST'>,
    clock: () => number = Date.now,
  ) {
    this.ctx = ctx;
    this.env = env;
    this.clock = clock;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const sql = ctx.storage.sql;
      sql.exec(`
        CREATE TABLE IF NOT EXISTS counter_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          total_visits INTEGER NOT NULL CHECK (total_visits >= 0)
        );
        INSERT OR IGNORE INTO counter_state (id, total_visits) VALUES (1, 0);
        CREATE TABLE IF NOT EXISTS live_sessions (
          session_id TEXT PRIMARY KEY,
          last_seen_ms INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS counted_visits (
          session_id TEXT PRIMARY KEY,
          counted_at_ms INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS session_request_windows (
          session_id TEXT PRIMARY KEY,
          window_started_ms INTEGER NOT NULL,
          request_count INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS live_sessions_last_seen_idx
          ON live_sessions (last_seen_ms);
        CREATE INDEX IF NOT EXISTS counted_visits_counted_at_idx
          ON counted_visits (counted_at_ms);
      `);
    });
  }

  async fetch(request: Request): Promise<Response> {
    try {
      await this.ready;
      const origin = request.headers.get('Origin');
      if (!origin || !isAllowedOrigin(origin, this.env)) {
        return jsonResponse({ error: 'Forbidden' }, 403);
      }

      const path = new URL(request.url).pathname;
      if (request.method === 'GET' && path === '/stats') {
        this.pruneExpired(this.clock());
        return jsonResponse(this.snapshot());
      }
      if (path !== '/visit') return jsonResponse({ error: 'Not found' }, 404);
      if (request.method !== 'POST') return requestMethodError('POST, OPTIONS');

      const parsed = await readJsonPayload(request);
      if (parsed.ok === false) return parsed.response;

      const now = this.clock();
      this.pruneExpired(now);
      if (!this.allowSessionRequest(parsed.payload.sessionId, now)) {
        return jsonResponse({ error: 'Rate limit exceeded' }, 429);
      }

      if (parsed.payload.action === 'leave') {
        this.ctx.storage.sql.exec(
          'DELETE FROM live_sessions WHERE session_id = ?',
          parsed.payload.sessionId,
        );
        return jsonResponse(this.snapshot());
      }

      this.ctx.storage.sql.exec(
        `INSERT INTO live_sessions (session_id, last_seen_ms) VALUES (?, ?)
         ON CONFLICT(session_id) DO UPDATE SET last_seen_ms = excluded.last_seen_ms`,
        parsed.payload.sessionId,
        now,
      );
      this.countVisitOnce(parsed.payload.sessionId, now);
      return jsonResponse(this.snapshot());
    } catch {
      return jsonResponse({ error: 'Service unavailable' }, 503);
    }
  }

  private pruneExpired(now: number): void {
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM live_sessions WHERE last_seen_ms <= ?', now - LIVE_WINDOW_MS);
    sql.exec('DELETE FROM counted_visits WHERE counted_at_ms <= ?', now - VISIT_WINDOW_MS);
    sql.exec(
      'DELETE FROM session_request_windows WHERE window_started_ms <= ?',
      now - REQUEST_WINDOW_MS,
    );
  }

  private allowSessionRequest(sessionId: string, now: number): boolean {
    const sql = this.ctx.storage.sql;
    const row = sql
      .exec<{ window_started_ms: number; request_count: number }>(
        'SELECT window_started_ms, request_count FROM session_request_windows WHERE session_id = ?',
        sessionId,
      )
      .toArray()[0];

    if (!row || now - row.window_started_ms >= REQUEST_WINDOW_MS || now < row.window_started_ms) {
      sql.exec(
        `INSERT INTO session_request_windows (session_id, window_started_ms, request_count)
         VALUES (?, ?, 1)
         ON CONFLICT(session_id) DO UPDATE SET
           window_started_ms = excluded.window_started_ms,
           request_count = 1`,
        sessionId,
        now,
      );
      return true;
    }

    if (row.request_count >= SESSION_REQUEST_LIMIT) return false;
    sql.exec(
      'UPDATE session_request_windows SET request_count = request_count + 1 WHERE session_id = ?',
      sessionId,
    );
    return true;
  }

  private countVisitOnce(sessionId: string, now: number): void {
    const sql = this.ctx.storage.sql;
    const previous = sql
      .exec<{ counted_at_ms: number }>(
        'SELECT counted_at_ms FROM counted_visits WHERE session_id = ?',
        sessionId,
      )
      .toArray()[0];
    if (previous && now - previous.counted_at_ms < VISIT_WINDOW_MS) return;

    const current = this.getTotalVisits();
    if (current >= MAX_SAFE_COUNT) throw new Error('Visitor count reached safe integer limit.');
    sql.exec('UPDATE counter_state SET total_visits = total_visits + 1 WHERE id = 1');
    sql.exec(
      `INSERT INTO counted_visits (session_id, counted_at_ms) VALUES (?, ?)
       ON CONFLICT(session_id) DO UPDATE SET counted_at_ms = excluded.counted_at_ms`,
      sessionId,
      now,
    );
  }

  private snapshot(): { live: number; total: number } {
    const liveCount = this.ctx.storage.sql
      .exec<{ live: number }>('SELECT COUNT(*) AS live FROM live_sessions')
      .toArray()[0]?.live;
    if (typeof liveCount !== 'number' || !Number.isSafeInteger(liveCount) || liveCount < 0) {
      throw new Error('Invalid live count.');
    }
    return { live: liveCount, total: this.getTotalVisits() };
  }

  private getTotalVisits(): number {
    const total = this.ctx.storage.sql
      .exec<{ total_visits: number }>(
        'SELECT total_visits FROM counter_state WHERE id = 1',
      )
      .toArray()[0]?.total_visits;
    if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('Invalid total count.');
    }
    return total;
  }
}

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (!origin || !isAllowedOrigin(origin, env)) {
    return withCors(jsonResponse({ error: 'Forbidden' }, 403), null);
  }

  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS') {
    if (path !== '/visit' && path !== '/stats') {
      return withCors(jsonResponse({ error: 'Not found' }, 404), origin);
    }
    return withCors(new Response(null, { status: 204 }), origin);
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    return withCors(requestMethodError('GET, POST, OPTIONS'), origin);
  }
  if (path === '/stats') {
    if (request.method !== 'GET') {
      return withCors(requestMethodError('GET, OPTIONS'), origin);
    }
  } else if (path === '/visit') {
    if (request.method !== 'POST') {
      return withCors(requestMethodError('POST, OPTIONS'), origin);
    }
  } else {
    return withCors(jsonResponse({ error: 'Not found' }, 404), origin);
  }

  let originAllowed: boolean;
  try {
    originAllowed = await applyRateLimit(env.VISITOR_ORIGIN_LIMITER, origin);
  } catch {
    return withCors(jsonResponse({ error: 'Service unavailable' }, 503), origin);
  }
  if (!originAllowed) {
    return withCors(jsonResponse({ error: 'Rate limit exceeded' }, 429), origin);
  }

  let visitPayload: VisitPayload | null = null;
  if (request.method === 'POST') {
    const parsed = await readJsonPayload(request);
    if (parsed.ok === false) return withCors(parsed.response, origin);
    visitPayload = parsed.payload;

    let sessionAllowed: boolean;
    try {
      sessionAllowed = await applyRateLimit(env.VISITOR_LIMITER, visitPayload.sessionId);
    } catch {
      return withCors(jsonResponse({ error: 'Service unavailable' }, 503), origin);
    }
    if (!sessionAllowed) {
      return withCors(jsonResponse({ error: 'Rate limit exceeded' }, 429), origin);
    }
  }

  try {
    const stub = env.VISITOR_COUNTER.get(env.VISITOR_COUNTER.idFromName('global'));
    const internalRequest = request.method === 'GET'
      ? new Request('https://visitor-counter.internal/stats', {
          method: 'GET',
          headers: { Origin: origin },
        })
      : new Request('https://visitor-counter.internal/visit', {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: JSON.stringify(visitPayload),
        });
    return withCors(await stub.fetch(internalRequest), origin);
  } catch {
    return withCors(jsonResponse({ error: 'Service unavailable' }, 503), origin);
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};
