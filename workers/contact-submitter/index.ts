const MAIN_ORIGIN = 'https://techbyanurag.me';
const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_REQUEST_BYTES = 8192;

interface Env {
  CONTACT_LIMITER?: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  TURNSTILE_SECRET_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  turnstileToken: string;
  company: string;
}

class BodyTooLargeError extends Error {}
class SupabaseStorageError extends Error {
  status: number;
  constructor(status: number) {
    super('Supabase storage rejected the request.');
    this.status = status;
  }
}

function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    if (url.origin !== origin || url.username || url.password) return false;
    if (origin === MAIN_ORIGIN) return true;
    return url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

function corsHeaders(origin: string): Headers {
  return new Headers({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Referrer-Policy': 'no-referrer',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  });
}

function jsonResponse(
  origin: string,
  payload: Record<string, unknown>,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  const headers = corsHeaders(origin);
  new Headers(extraHeaders).forEach((value, key) => headers.set(key, value));
  return new Response(JSON.stringify(payload), { status, headers });
}

function rejectedOriginResponse(): Response {
  return new Response(JSON.stringify({ error: 'Origin is not allowed.' }), {
    status: 403,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function readLimitedBody(body: ReadableStream<Uint8Array> | null): Promise<string> {
  if (!body) return '';
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new BodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function validatePayload(value: unknown): { payload?: ContactPayload; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    return { errors: { form: 'Request must be a JSON object.' } };
  }
  const candidate = value as Record<string, unknown>;
  const fields = ['name', 'email', 'subject', 'message', 'turnstileToken', 'company'];
  if (Object.keys(candidate).length !== fields.length || fields.some((field) => !Object.hasOwn(candidate, field))) {
    return { errors: { form: 'Request contains an invalid set of fields.' } };
  }

  for (const field of fields) {
    if (typeof candidate[field] !== 'string') errors[field] = 'This field must be text.';
  }
  if (Object.keys(errors).length) return { errors };

  const payload = {
    name: (candidate.name as string).trim(),
    email: (candidate.email as string).trim().toLowerCase(),
    subject: (candidate.subject as string).trim(),
    message: (candidate.message as string).trim(),
    turnstileToken: (candidate.turnstileToken as string).trim(),
    company: (candidate.company as string).trim(),
  };
  if (payload.company) return { errors: { form: 'The request could not be accepted.' } };
  if ([...payload.name].length < 2 || [...payload.name].length > 80 || /[\u0000-\u001f\u007f]/u.test(payload.name)) {
    errors.name = 'Name must be 2–80 characters.';
  }
  if (
    payload.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(payload.email) ||
    /[\u0000-\u001f\u007f]/u.test(payload.email)
  ) {
    errors.email = 'Enter a valid email address.';
  }
  if ([...payload.subject].length < 3 || [...payload.subject].length > 120 || /[\u0000-\u001f\u007f]/u.test(payload.subject)) {
    errors.subject = 'Subject must be 3–120 characters.';
  }
  if (
    [...payload.message].length < 20 ||
    [...payload.message].length > 4000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(payload.message)
  ) {
    errors.message = 'Message must be 20–4,000 characters.';
  }
  if (!payload.turnstileToken || payload.turnstileToken.length > 2048) {
    errors.turnstileToken = 'Complete the verification challenge.';
  }
  return Object.keys(errors).length ? { errors } : { payload, errors };
}

async function isRateLimited(request: Request, env: Env): Promise<boolean> {
  if (!env.CONTACT_LIMITER) throw new Error('Contact rate limiter is unavailable.');
  const ip = request.headers.get('CF-Connecting-IP')?.slice(0, 64) || 'unknown';
  const result = await env.CONTACT_LIMITER.limit({ key: ip });
  return !result.success;
}

async function verifyTurnstile(token: string, origin: string, request: Request, secret: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const form = new FormData();
    form.set('secret', secret);
    form.set('response', token);
    const remoteIp = request.headers.get('CF-Connecting-IP');
    if (remoteIp) form.set('remoteip', remoteIp.slice(0, 64));
    const response = await fetch(TURNSTILE_URL, {
      method: 'POST',
      body: form,
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error('turnstile_failure', { success: false, hostname: new URL(origin).hostname, action: 'contact', http_status: response.status });
      return false;
    }
    const result: unknown = JSON.parse(await readLimitedBody(response.body));
    if (!result || typeof result !== 'object') {
      console.error('turnstile_failure', { success: false, hostname: new URL(origin).hostname, action: 'contact' });
      return false;
    }
    const verification = result as { success?: unknown; action?: unknown; hostname?: unknown; 'error-codes'?: unknown };
    const hostname = new URL(origin).hostname;
    const actionIsValid = verification.action === undefined ||
      verification.action === '' ||
      verification.action === 'contact';
    const verified = verification.success === true && actionIsValid && verification.hostname === hostname;
    if (!verified) {
      console.error('turnstile_failure', {
        success: false,
        hostname: typeof verification.hostname === 'string' ? verification.hostname : new URL(origin).hostname,
        action: typeof verification.action === 'string' ? verification.action : 'contact',
        'error-codes': Array.isArray(verification['error-codes'])
          ? verification['error-codes'].filter((code): code is string => typeof code === 'string').slice(0, 8)
          : [],
      });
    }
    return verified;
  } finally {
    clearTimeout(timeout);
  }
}

async function persistContact(payload: ContactPayload, env: Env): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Contact storage is not configured.');
  }
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY.trim();
  if (!serviceKey) throw new Error('Contact storage is not configured.');
  const baseUrl = new URL(env.SUPABASE_URL);
  const isLocal = baseUrl.protocol === 'http:' &&
    (baseUrl.hostname === 'localhost' || baseUrl.hostname === '127.0.0.1');
  if ((baseUrl.protocol !== 'https:' && !isLocal) || baseUrl.username || baseUrl.password) {
    throw new Error('Contact storage configuration is invalid.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const headers = new Headers({
      apikey: serviceKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    });
    if (!serviceKey.startsWith('sb_secret_')) {
      headers.set('Authorization', `Bearer ${serviceKey}`);
    }
    const response = await fetch(new URL('/rest/v1/contact_messages', baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        subject: payload.subject,
        message: payload.message,
      }),
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) throw new SupabaseStorageError(response.status);
  } finally {
    clearTimeout(timeout);
  }
}

async function handlePost(request: Request, env: Env, origin: string): Promise<Response> {
  try {
    if (await isRateLimited(request, env)) {
      return jsonResponse(
        origin,
        { error: 'Too many requests. Please try again in a minute.' },
        429,
        { 'Retry-After': '60' },
      );
    }
  } catch {
    console.warn('Contact rate limiter is unavailable.');
    return jsonResponse(origin, { error: 'The contact form is temporarily unavailable.' }, 503);
  }

  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return jsonResponse(origin, { error: 'Send a JSON request.' }, 415);
  }
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null && !/^\d+$/u.test(contentLength)) {
    return jsonResponse(origin, { error: 'Invalid request body.' }, 400);
  }
  if (contentLength !== null && Number(contentLength) > MAX_REQUEST_BYTES) {
    return jsonResponse(origin, { error: 'Request is too large.' }, 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await readLimitedBody(request.body));
  } catch (error) {
    return jsonResponse(
      origin,
      { error: error instanceof BodyTooLargeError ? 'Request is too large.' : 'Request must contain valid JSON.' },
      error instanceof BodyTooLargeError ? 413 : 400,
    );
  }
  const validation = validatePayload(parsed);
  if (!validation.payload) {
    return jsonResponse(origin, { error: 'Check the highlighted fields.', fieldErrors: validation.errors }, 400);
  }

  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!turnstileSecret) {
    return jsonResponse(origin, { error: 'The contact form is not configured yet.' }, 503);
  }
  let verified: boolean;
  try {
    verified = await verifyTurnstile(validation.payload.turnstileToken, origin, request, turnstileSecret);
  } catch {
    console.error('turnstile_failure', { success: false, hostname: new URL(origin).hostname, action: 'contact' });
    return jsonResponse(origin, { error: 'Verification is temporarily unavailable. Please try again.' }, 503);
  }
  if (!verified) {
    return jsonResponse(origin, {
      error: 'Complete the verification challenge and try again.',
      fieldErrors: { turnstileToken: 'Verification failed. Please try again.' },
    }, 400);
  }

  try {
    await persistContact(validation.payload, env);
  } catch (error) {
    console.error('supabase_failure', {
      supabase_http_status: error instanceof SupabaseStorageError ? error.status : 0,
      hostname: new URL(origin).hostname,
      action: 'contact',
    });
    return jsonResponse(origin, { error: 'Your message could not be sent. Please try again later.' }, 503);
  }
  return jsonResponse(origin, { ok: true, message: 'Thanks — your message has been received.' }, 202);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    if (!isAllowedOrigin(origin)) return rejectedOriginResponse();
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return jsonResponse(origin, { error: 'Method not allowed.' }, 405, { Allow: 'POST, OPTIONS' });
    }
    return handlePost(request, env, origin);
  },
};
