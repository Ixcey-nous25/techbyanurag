interface Env {
  ALLOWED_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  GITHUB_APP_ID: string;
  GITHUB_BASE_BRANCH: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_OWNER: string;
  GITHUB_PRIVATE_KEY: string;
  GITHUB_REPOSITORY: string;
  SUBMISSION_LIMITER: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  TURNSTILE_HOSTNAME: string;
  TURNSTILE_SECRET_KEY: string;
}

interface NoteSubmission {
  title: string;
  description: string;
  tags: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  body: string;
  turnstileToken: string;
}

const API_ROOT = 'https://api.github.com';
const MAX_REQUEST_BYTES = 24_000;

function getAllowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  const configuredOrigins = env.ALLOWED_ORIGINS ?? env.ALLOWED_ORIGIN ?? '';
  const allowedOrigins = configuredOrigins.split(',').map((value) => value.trim());
  return origin && allowedOrigins.includes(origin) ? origin : null;
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  origin: string
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function parseSubmission(value: unknown): NoteSubmission | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;

  if (
    typeof record.title !== 'string' ||
    typeof record.description !== 'string' ||
    typeof record.body !== 'string' ||
    typeof record.turnstileToken !== 'string' ||
    !Array.isArray(record.tags)
  ) {
    return null;
  }

  const title = record.title.trim();
  const description = record.description.trim();
  const body = record.body.trim();
  const turnstileToken = record.turnstileToken.trim();
  if (
    title.length < 4 ||
    title.length > 120 ||
    description.length < 10 ||
    description.length > 300 ||
    body.length < 20 ||
    body.length > 16_000 ||
    turnstileToken.length === 0 ||
    turnstileToken.length > 2_048 ||
    record.tags.length > 8
  ) {
    return null;
  }

  const difficulty = record.difficulty;
  if (
    difficulty !== 'beginner' &&
    difficulty !== 'intermediate' &&
    difficulty !== 'advanced'
  ) {
    return null;
  }

  const tags: string[] = [];
  for (const tag of record.tags) {
    if (typeof tag !== 'string' || tag.trim().length > 32) return null;
    const normalized = tag
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!normalized) return null;
    if (!tags.includes(normalized)) tags.push(normalized);
  }

  return { title, description, body, tags, difficulty, turnstileToken };
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function createAppJwt(env: Env): Promise<string> {
  const pem = env.GITHUB_PRIVATE_KEY.replace(/\\n/g, '\n');
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const keyBytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    'pkcs8',
    keyBytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const now = Math.floor(Date.now() / 1_000);
  const unsigned = `${encodeJson({ alg: 'RS256', typ: 'JWT' })}.${encodeJson({
    iat: now - 60,
    exp: now + 540,
    iss: env.GITHUB_APP_ID,
  })}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned)
  );
  return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
}

async function githubRequest<T>(
  path: string,
  token: string,
  method = 'GET',
  body?: Record<string, unknown>
): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Anurag-Note-Creator',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
  return (await response.json()) as T;
}

async function createInstallationToken(env: Env): Promise<string> {
  const response = await fetch(
    `${API_ROOT}/app/installations/${encodeURIComponent(env.GITHUB_INSTALLATION_ID)}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${await createAppJwt(env)}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Anurag-Note-Creator',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        repositories: [env.GITHUB_REPOSITORY],
        permissions: { contents: 'write', pull_requests: 'write' },
      }),
    }
  );
  if (!response.ok) throw new Error(`GitHub token request returned ${response.status}`);
  const payload: unknown = await response.json();
  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof (payload as Record<string, unknown>).token !== 'string'
  ) {
    throw new Error('GitHub returned an invalid installation token');
  }
  return (payload as { token: string }).token;
}

async function verifyTurnstile(
  token: string,
  remoteIp: string,
  env: Env
): Promise<boolean> {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: remoteIp,
    }),
  });
  if (!response.ok) throw new Error(`Turnstile validation returned ${response.status}`);

  const result: unknown = await response.json();
  if (typeof result !== 'object' || result === null) return false;
  const data = result as Record<string, unknown>;
  return data.success === true && data.hostname === env.TURNSTILE_HOSTNAME;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8_192;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function slugify(value: string): string {
  return (
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'note'
  );
}

async function submitPullRequest(
  note: NoteSubmission,
  env: Env
): Promise<{ number: number; url: string }> {
  const token = await createInstallationToken(env);
  const basePath = `/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPOSITORY)}`;
  const baseBranch = encodeURIComponent(env.GITHUB_BASE_BRANCH);
  const baseRef = await githubRequest<{ object?: { sha?: string } }>(
    `${basePath}/git/ref/heads/${baseBranch}`,
    token
  );
  if (typeof baseRef.object?.sha !== 'string') {
    throw new Error('GitHub returned an invalid base branch');
  }

  const suffix = crypto.randomUUID().slice(0, 8);
  const slug = `${slugify(note.title)}-${suffix}`;
  const branch = `note-submission/${slug}`;
  await githubRequest(
    `${basePath}/git/refs`,
    token,
    'POST',
    { ref: `refs/heads/${branch}`, sha: baseRef.object.sha }
  );

  const markdown = [
    '---',
    `title: ${JSON.stringify(note.title)}`,
    `description: ${JSON.stringify(note.description)}`,
    `tags: ${JSON.stringify(note.tags)}`,
    `difficulty: ${JSON.stringify(note.difficulty)}`,
    `pubDate: ${JSON.stringify(new Date().toISOString().slice(0, 10))}`,
    '---',
    '',
    note.body,
    '',
  ].join('\n');

  await githubRequest(
    `${basePath}/contents/src/content/notes/${slug}.md`,
    token,
    'PUT',
    {
      message: `Submit note for review: ${slug}`,
      content: toBase64(new TextEncoder().encode(markdown)),
      branch,
    }
  );

  const pullRequest = await githubRequest<{ number?: number; html_url?: string }>(
    `${basePath}/pulls`,
    token,
    'POST',
    {
      title: `Note submission: ${slug}`,
      head: branch,
      base: env.GITHUB_BASE_BRANCH,
      body: 'Community note submission. Review the content before merging; the site sanitizes rendered Markdown during its build.',
    }
  );
  if (typeof pullRequest.number !== 'number' || typeof pullRequest.html_url !== 'string') {
    throw new Error('GitHub returned an invalid pull request');
  }
  return { number: pullRequest.number, url: pullRequest.html_url };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = getAllowedOrigin(request, env);
    if (!origin) {
      return new Response('Forbidden', {
        status: 403,
        headers: { 'Vary': 'Origin' },
      });
    }

    if (new URL(request.url).pathname !== '/') {
      return jsonResponse({ error: 'Not found.' }, 404, origin);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
          'Vary': 'Origin',
        },
      });
    }
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed.' }, 405, origin);
    }

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    let rateLimit: { success: boolean };
    try {
      rateLimit = await env.SUBMISSION_LIMITER.limit({ key: ip });
    } catch (error) {
      console.error(
        'Note submission rate limit failed:',
        error instanceof Error ? error.message : 'Unknown failure'
      );
      return jsonResponse({ error: 'Submission service is temporarily unavailable.' }, 503, origin);
    }
    if (!rateLimit.success) {
      return jsonResponse({ error: 'Too many submissions. Please try again later.' }, 429, origin);
    }
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
      return jsonResponse({ error: 'Send the note as JSON.' }, 415, origin);
    }

    const contentLength = Number(request.headers.get('Content-Length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return jsonResponse({ error: 'The submission is too large.' }, 413, origin);
    }

    let raw: string;
    try {
      raw = await request.text();
    } catch {
      return jsonResponse({ error: 'Could not read the submission.' }, 400, origin);
    }
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
      return jsonResponse({ error: 'The submission is too large.' }, 413, origin);
    }

    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return jsonResponse({ error: 'The submission is not valid JSON.' }, 400, origin);
    }
    const note = parseSubmission(value);
    if (!note) {
      return jsonResponse({ error: 'Check the required fields and their length limits.' }, 400, origin);
    }

    try {
      const verified = await verifyTurnstile(note.turnstileToken, ip, env);
      if (!verified) {
        return jsonResponse({ error: 'Verification failed. Please complete the challenge again.' }, 400, origin);
      }
      const pullRequest = await submitPullRequest(note, env);
      return jsonResponse(
        { pullRequestNumber: pullRequest.number, pullRequestUrl: pullRequest.url },
        201,
        origin
      );
    } catch (error) {
      console.error(
        'Note submission could not be completed:',
        error instanceof Error ? error.message : 'Unknown failure'
      );
      return jsonResponse(
        { error: 'The review request could not be created. Please try again later.' },
        502,
        origin
      );
    }
  },
};
