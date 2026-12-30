import { Lexer } from 'marked';

interface Env {
  ALLOWED_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  GITHUB_APP_ID: string;
  GITHUB_BASE_BRANCH: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_OWNER: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_REPOSITORY: string;
  SUBMISSION_LIMITER: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  TURNSTILE_HOSTNAME: string;
  TURNSTILE_ACTION?: string;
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

type NoteField = 'title' | 'description' | 'tags' | 'difficulty' | 'body' | 'turnstileToken';
type FieldErrors = Partial<Record<NoteField, string>>;

interface SubmissionValidation {
  note: NoteSubmission | null;
  fieldErrors: FieldErrors;
  error?: string;
}

interface TurnstileResult {
  success: boolean;
  fieldError?: string;
}

type RequestBodyResult =
  | { ok: true; body: string }
  | { ok: false; reason: 'too-large' | 'invalid-utf8' | 'read-failed' };

interface GitHubApiResponse {
  payload: unknown;
  status: number;
  rawBody: string;
}

class GitHubApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

const API_ROOT = 'https://api.github.com';
const MAX_REQUEST_BYTES = 24_000;
const PRIMARY_ALLOWED_ORIGIN = 'https://techbyanurag.me';
const ALLOWED_SUBMISSION_FIELDS = new Set([
  'title',
  'description',
  'tags',
  'difficulty',
  'body',
  'turnstileToken',
]);
const RESERVED_SLUGS = new Set([
  'aux',
  'con',
  'nul',
  'prn',
  ...Array.from({ length: 9 }, (_, index) => `com${index + 1}`),
  ...Array.from({ length: 9 }, (_, index) => `lpt${index + 1}`),
]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getAllowedOrigin(
  request: Request,
  env: Env | null | undefined
): string | null {
  const origin = request.headers.get('Origin');
  const configuredOrigins =
    typeof env?.ALLOWED_ORIGINS === 'string'
      ? env.ALLOWED_ORIGINS
      : typeof env?.ALLOWED_ORIGIN === 'string'
        ? env.ALLOWED_ORIGIN
        : '';
  const allowedOrigins = configuredOrigins.split(',').map((value) => value.trim());
  return origin && allowedOrigins.includes(origin) ? origin : null;
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  origin: string
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function validateEnvironment(env: Env | null | undefined): string | null {
  const requiredBindings: Array<[string, unknown]> = [
    ['GITHUB_APP_ID', env?.GITHUB_APP_ID],
    ['GITHUB_INSTALLATION_ID', env?.GITHUB_INSTALLATION_ID],
    ['GITHUB_APP_PRIVATE_KEY', env?.GITHUB_APP_PRIVATE_KEY],
    ['GITHUB_OWNER', env?.GITHUB_OWNER],
    ['GITHUB_REPOSITORY', env?.GITHUB_REPOSITORY],
    ['GITHUB_BASE_BRANCH', env?.GITHUB_BASE_BRANCH],
    ['TURNSTILE_SECRET_KEY', env?.TURNSTILE_SECRET_KEY],
    ['TURNSTILE_HOSTNAME', env?.TURNSTILE_HOSTNAME],
  ];
  const missing = requiredBindings.find(([, value]) => !isNonEmptyString(value));
  if (missing) return `Missing Worker binding: ${missing[0]}`;
  const baseBranch = env?.GITHUB_BASE_BRANCH;
  if (
    !isNonEmptyString(baseBranch) ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(baseBranch) ||
    baseBranch.includes('..') ||
    baseBranch.includes('//') ||
    baseBranch.endsWith('/')
  ) {
    return 'Invalid Worker binding: GITHUB_BASE_BRANCH';
  }
  if (
    env?.TURNSTILE_ACTION !== undefined &&
    !isNonEmptyString(env.TURNSTILE_ACTION)
  ) {
    return 'Invalid Worker binding: TURNSTILE_ACTION';
  }
  if (typeof env?.SUBMISSION_LIMITER?.limit !== 'function') {
    return 'Missing Worker binding: SUBMISSION_LIMITER';
  }
  return null;
}

function privateKeyVariants(value: unknown): string[] {
  if (!isNonEmptyString(value)) return [];
  const trimmed = value.trim();
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1).trim()
      : trimmed;
  const normalized = unquoted
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\r\n?/g, '\n');
  const compact = normalized.replace(
    /-----BEGIN (?:RSA )?PRIVATE KEY-----|-----END (?:RSA )?PRIVATE KEY-----|\s/g,
    ''
  );
  const jsonEscaped = JSON.stringify(value).slice(1, -1);
  return [...new Set([value, trimmed, unquoted, normalized, compact, jsonEscaped])];
}

function redactSensitiveText(
  text: string,
  env: Env | null | undefined,
  additionalSecrets: unknown[] = []
): string {
  const secrets = [
    ...privateKeyVariants(env?.GITHUB_APP_PRIVATE_KEY),
    env?.TURNSTILE_SECRET_KEY,
    ...additionalSecrets,
  ];
  let redacted = text;
  for (const secret of secrets) {
    if (isNonEmptyString(secret)) {
      redacted = redacted.split(secret).join('[REDACTED]');
    }
  }
  return redacted
    .replace(
      /-----BEGIN (?:RSA )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA )?PRIVATE KEY-----/g,
      '[REDACTED PRIVATE KEY]'
    )
    .replace(
      /("(?:access_token|token|private_?key|secret|authorization)"\s*:\s*)"(?:(?:\\.)|[^"\\])*"/gi,
      '$1"[REDACTED]"'
    )
    .replace(
      /("(?:stack|stacktrace)"\s*:\s*)"(?:(?:\\.)|[^"\\])*"/gi,
      '$1"[REDACTED]"'
    )
    .replace(/(?:\r?\n)\s*at\s+[^\r\n]+/g, '\n[REDACTED STACK TRACE]')
    .replace(/(Bearer\s+)[^\s"',}]+/gi, '$1[REDACTED]');
}

function errorMessage(error: unknown, env: Env | null | undefined): string {
  const message = error instanceof Error ? error.message : 'Unknown failure';
  return redactSensitiveText(message, env);
}

function isDifficulty(value: unknown): value is NoteSubmission['difficulty'] {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced';
}

function stripMetadataControls(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
}

function stripBodyControls(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
}

function decodeUrlEntities(value: string): string {
  return value.replace(
    /&(?:#x([0-9a-f]+)|#([0-9]+)|(colon|tab|newline));?/gi,
    (entity, hex: string | undefined, decimal: string | undefined, named: string | undefined) => {
      if (named) {
        if (named.toLowerCase() === 'colon') return ':';
        return named.toLowerCase() === 'tab' ? '\t' : '\n';
      }
      const codePoint = Number.parseInt(hex ?? decimal ?? '', hex ? 16 : 10);
      return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity;
    }
  );
}

function hasSafeMarkdownUrl(value: string): boolean {
  let decoded = decodeUrlEntities(value);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  const normalized = decoded.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase();
  const scheme = normalized.match(/^([a-z][a-z0-9+.-]*):/)?.[1];
  return !scheme || scheme === 'http' || scheme === 'https' || scheme === 'mailto';
}

function markdownBodyError(body: string): string | null {
  const pending = [...Lexer.lex(body)];
  while (pending.length > 0) {
    const token = pending.pop();
    if (!token) continue;
    if (token.type === 'html') {
      return 'Remove raw HTML from the note; use Markdown formatting instead.';
    }
    if (
      (token.type === 'link' || token.type === 'image') &&
      !hasSafeMarkdownUrl(token.href)
    ) {
      return 'Use only http, https, mailto, or relative links.';
    }
    if ('tokens' in token && Array.isArray(token.tokens)) {
      pending.push(...token.tokens);
    }
  }
  return null;
}

function parseSubmission(value: unknown): SubmissionValidation {
  if (!isRecord(value)) {
    return { note: null, fieldErrors: {}, error: 'The request body must be a JSON object.' };
  }
  const unexpectedField = Object.keys(value).find(
    (key) => !ALLOWED_SUBMISSION_FIELDS.has(key)
  );
  if (unexpectedField) {
    return {
      note: null,
      fieldErrors: {},
      error: 'The submission contains an unsupported field.',
    };
  }

  const record = value;
  const fieldErrors: FieldErrors = {};
  const title =
    typeof record.title === 'string' ? stripMetadataControls(record.title) : '';
  const description =
    typeof record.description === 'string' ? stripMetadataControls(record.description) : '';
  const body = typeof record.body === 'string' ? stripBodyControls(record.body) : '';
  const turnstileToken =
    typeof record.turnstileToken === 'string' ? record.turnstileToken.trim() : '';

  if (!title) fieldErrors.title = 'Title is required.';
  else if (title.length < 4) fieldErrors.title = 'Title must be at least 4 characters.';
  else if (title.length > 120) fieldErrors.title = 'Title must be 120 characters or fewer.';

  if (!description) fieldErrors.description = 'Short description is required.';
  else if (description.length < 10) {
    fieldErrors.description = 'Short description must be at least 10 characters.';
  } else if (description.length > 300) {
    fieldErrors.description = 'Short description must be 300 characters or fewer.';
  }

  if (!body) fieldErrors.body = 'Note content is required.';
  else if (body.length < 20) fieldErrors.body = 'Note content must be at least 20 characters.';
  else if (body.length > 16_000) {
    fieldErrors.body = 'Note content must be 16,000 characters or fewer.';
  }
  else {
    const bodyError = markdownBodyError(body);
    if (bodyError) fieldErrors.body = bodyError;
  }

  if (!turnstileToken) {
    fieldErrors.turnstileToken = 'Complete the verification challenge.';
  } else if (turnstileToken.length > 2_048) {
    fieldErrors.turnstileToken = 'The verification response is too long. Reload the challenge.';
  }

  const tags: string[] = [];
  const tagIssues = new Set<string>();
  if (!Array.isArray(record.tags)) {
    tagIssues.add('Enter tags as a comma-separated list.');
  } else {
    if (record.tags.length > 8) tagIssues.add('Use no more than 8 tags.');
    for (const tag of record.tags) {
      if (typeof tag !== 'string') {
        tagIssues.add('Tags must be text values.');
        continue;
      }
      const trimmedTag = stripMetadataControls(tag);
      if (!trimmedTag) {
        tagIssues.add('Remove empty tags.');
        continue;
      }
      if (trimmedTag.length > 32) {
        tagIssues.add('Each tag must be 32 characters or fewer.');
        continue;
      }
      const normalized = trimmedTag
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      if (!normalized) {
        tagIssues.add('Each tag must contain at least one letter or number.');
        continue;
      }
      if (!tags.includes(normalized)) tags.push(normalized);
    }
  }
  if (tagIssues.size > 0) fieldErrors.tags = [...tagIssues].join(' ');

  const difficulty =
    typeof record.difficulty === 'string'
      ? stripMetadataControls(record.difficulty)
      : record.difficulty;
  if (!isDifficulty(difficulty)) {
    fieldErrors.difficulty = 'Select a valid difficulty level.';
  }

  if (Object.keys(fieldErrors).length > 0 || !isDifficulty(difficulty)) {
    return { note: null, fieldErrors };
  }
  return {
    note: { title, description, body, tags, difficulty, turnstileToken },
    fieldErrors,
  };
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function derLength(length: number): Uint8Array {
  if (length < 0x80) return Uint8Array.of(length);
  const bytes: number[] = [];
  for (let remaining = length; remaining > 0; remaining >>>= 8) {
    bytes.unshift(remaining & 0xff);
  }
  return Uint8Array.from([0x80 | bytes.length, ...bytes]);
}

function wrapPkcs1PrivateKey(pkcs1: Uint8Array): Uint8Array {
  const algorithmIdentifier = Uint8Array.from([
    0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01,
    0x05, 0x00,
  ]);
  const octetString = Uint8Array.from([0x04, ...derLength(pkcs1.length), ...pkcs1]);
  const body = Uint8Array.from([
    0x02, 0x01, 0x00, ...algorithmIdentifier, ...octetString,
  ]);
  return Uint8Array.from([0x30, ...derLength(body.length), ...body]);
}

function normalizePrivateKey(value: unknown): Uint8Array {
  if (!isNonEmptyString(value)) {
    throw new Error('Missing GITHUB_APP_PRIVATE_KEY Worker secret');
  }

  const trimmed = value.trim();
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1).trim()
      : trimmed;
  const pem = unquoted
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\r\n?/g, '\n')
    .trim();
  const match = pem.match(
    /^-----BEGIN (PRIVATE KEY|RSA PRIVATE KEY)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----$/
  );
  if (!match) {
    throw new Error('GITHUB_APP_PRIVATE_KEY must be an unencrypted RSA PEM key');
  }

  let pkcs1: Uint8Array;
  try {
    const binary = atob(match[2].replace(/\s/g, ''));
    pkcs1 = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new Error('GITHUB_APP_PRIVATE_KEY contains invalid PEM data');
  }
  if (pkcs1.length === 0) {
    throw new Error('GITHUB_APP_PRIVATE_KEY contains an empty PEM payload');
  }
  return match[1] === 'RSA PRIVATE KEY' ? wrapPkcs1PrivateKey(pkcs1) : pkcs1;
}

async function createAppJwt(env: Env): Promise<string> {
  try {
    const normalizedKey = normalizePrivateKey(env?.GITHUB_APP_PRIVATE_KEY);
    const keyData = new Uint8Array(normalizedKey.byteLength);
    keyData.set(normalizedKey);
    const key = await crypto.subtle.importKey(
      'pkcs8',
      keyData.buffer,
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
  } catch (error) {
    console.error('GitHub App JWT signing failed:', errorMessage(error, env));
    throw new Error('GitHub App JWT signing failed');
  }
}

async function githubRequest(
  path: string,
  token: string,
  method = 'GET',
  body: Record<string, unknown> | undefined,
  env: Env
): Promise<GitHubApiResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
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
  } catch (error) {
    console.error('GitHub API request failed', {
      method,
      path,
      status: null,
      body: null,
      error: errorMessage(error, env),
    });
    throw new Error(`GitHub API request failed: ${method} ${path}`);
  }

  let responseBody: string;
  try {
    responseBody = await response.text();
  } catch (error) {
    console.error('GitHub API response body could not be read', {
      method,
      path,
      status: response.status,
      body: '[unreadable]',
      error: errorMessage(error, env),
    });
    throw new Error(`GitHub API response could not be read: ${method} ${path}`);
  }
  if (!response.ok) {
    console.error('GitHub API request failed', {
      method,
      path,
      status: response.status,
      body: redactSensitiveText(responseBody, env, [token]),
    });
    throw new GitHubApiError(
      `GitHub API returned ${response.status} for ${method} ${path}`,
      response.status
    );
  }
  if (response.status === 204 && responseBody.length === 0) {
    return { payload: null, status: response.status, rawBody: responseBody };
  }

  try {
    return {
      payload: JSON.parse(responseBody) as unknown,
      status: response.status,
      rawBody: responseBody,
    };
  } catch {
    console.error('GitHub API returned invalid JSON', {
      method,
      path,
      status: response.status,
      body: redactSensitiveText(responseBody, env, [token]),
    });
    throw new Error(`GitHub API returned invalid JSON for ${method} ${path}`);
  }
}

async function createInstallationToken(env: Env): Promise<string> {
  const jwt = await createAppJwt(env);
  const response = await githubRequest(
    `/app/installations/${encodeURIComponent(env.GITHUB_INSTALLATION_ID)}/access_tokens`,
    jwt,
    'POST',
    {
      repositories: [env.GITHUB_REPOSITORY],
      permissions: { contents: 'write', pull_requests: 'write' },
    },
    env
  );
  const payload = response.payload;
  if (!isRecord(payload) || !isNonEmptyString(payload.token)) {
    console.error('GitHub installation token response was invalid', {
      status: response.status,
      body: redactSensitiveText(response.rawBody, env, [jwt]),
    });
    throw new Error('GitHub returned an invalid installation token');
  }
  return payload.token;
}

async function verifyTurnstile(
  token: string,
  remoteIp: string,
  env: Env
): Promise<TurnstileResult> {
  let response: Response;
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: remoteIp,
      }),
    });
  } catch (error) {
    console.error('Turnstile siteverify request failed', {
      status: null,
      body: null,
      error: errorMessage(error, env),
    });
    throw new Error('Turnstile siteverify request failed');
  }

  let responseBody: string;
  try {
    responseBody = await response.text();
  } catch (error) {
    console.error('Turnstile siteverify response body could not be read', {
      status: response.status,
      body: '[unreadable]',
      error: errorMessage(error, env),
    });
    throw new Error('Turnstile siteverify response could not be read');
  }

  let result: unknown;
  try {
    result = JSON.parse(responseBody);
  } catch {
    console.error('Turnstile siteverify returned invalid JSON', {
      status: response.status,
      body: redactSensitiveText(responseBody, env, [token]),
    });
    throw new Error('Turnstile siteverify returned invalid JSON');
  }

  const data = isRecord(result) ? result : null;
  const errorCodes = Array.isArray(data?.['error-codes'])
    ? data['error-codes'].filter((value): value is string => typeof value === 'string')
    : [];
  if (!response.ok) {
    console.error('Turnstile siteverify failed', {
      status: response.status,
      errorCodes,
      body: redactSensitiveText(responseBody, env, [token]),
    });
    throw new Error(`Turnstile siteverify returned ${response.status}`);
  }
  if (!data) {
    console.error('Turnstile siteverify returned an invalid response', {
      status: response.status,
      body: redactSensitiveText(responseBody, env, [token]),
    });
    throw new Error('Turnstile siteverify returned an invalid response');
  }
  const hostnameValid =
    typeof data.hostname === 'string' && data.hostname === env.TURNSTILE_HOSTNAME;
  const expectedAction = env.TURNSTILE_ACTION;
  const actionValid =
    !isNonEmptyString(expectedAction) ||
    (typeof data.action === 'string' && data.action === expectedAction);
  if (!hostnameValid) {
    console.error('Turnstile hostname mismatch', {
      expected: env.TURNSTILE_HOSTNAME,
      received: typeof data.hostname === 'string' ? data.hostname : null,
      errorCodes,
    });
  }
  if (!actionValid) {
    console.error('Turnstile action mismatch', {
      expected: expectedAction,
      received: typeof data.action === 'string' ? data.action : null,
      errorCodes,
    });
  }
  if (data.success !== true) {
    console.error('Turnstile verification rejected', { errorCodes });
    return {
      success: false,
      fieldError: errorCodes.includes('timeout-or-duplicate')
        ? 'Verification expired or was already used. Complete a new challenge.'
        : 'Verification failed. Complete the challenge again.',
    };
  }
  if (!hostnameValid) {
    return {
      success: false,
      fieldError: 'The verification response came from an unexpected host. Try again.',
    };
  }
  if (!actionValid) {
    return {
      success: false,
      fieldError: 'The verification action was invalid. Complete the challenge again.',
    };
  }
  return { success: true };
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

function createSafeSlug(title: string): string {
  const base = slugify(title);
  const safeBase = RESERVED_SLUGS.has(base) ? 'note' : base;
  const slug = `${safeBase}-${crypto.randomUUID().slice(0, 8)}`;
  if (
    slug.length > 64 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    slug.includes('..') ||
    /[\\/\u0000]/.test(slug) ||
    RESERVED_SLUGS.has(slug)
  ) {
    throw new Error('Generated note filename was invalid');
  }
  return slug;
}

async function submitPullRequest(
  note: NoteSubmission,
  env: Env
): Promise<{ number: number; url: string }> {
  const token = await createInstallationToken(env);
  const basePath = `/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPOSITORY)}`;
  const baseBranch = encodeURIComponent(env.GITHUB_BASE_BRANCH);
  const baseRefResponse = await githubRequest(
    `${basePath}/git/ref/heads/${baseBranch}`,
    token,
    'GET',
    undefined,
    env
  );
  const baseRef = baseRefResponse.payload;
  const baseObject = isRecord(baseRef) && isRecord(baseRef.object) ? baseRef.object : null;
  const baseSha = baseObject?.sha;
  if (!isNonEmptyString(baseSha)) {
    console.error('GitHub base branch response was invalid', {
      status: baseRefResponse.status,
      body: redactSensitiveText(baseRefResponse.rawBody, env, [token]),
    });
    throw new Error('GitHub returned an invalid base branch');
  }

  const slug = createSafeSlug(note.title);
  const branch = `note-submission/${slug}`;
  const notePath = `src/content/notes/${slug}.md`;
  if (!/^src\/content\/notes\/[a-z0-9-]+\.md$/.test(notePath)) {
    throw new Error('Generated note path was invalid');
  }
  const refPath = `${basePath}/git/refs/heads/${branch}`;
  await githubRequest(
    `${basePath}/git/refs`,
    token,
    'POST',
    { ref: `refs/heads/${branch}`, sha: baseSha },
    env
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

  try {
    await githubRequest(
      `${basePath}/contents/${notePath}`,
      token,
      'PUT',
      {
        message: `Submit note for review: ${slug}`,
        content: toBase64(new TextEncoder().encode(markdown)),
        branch,
      },
      env
    );
  } catch (error) {
    if (error instanceof GitHubApiError && error.status >= 400 && error.status < 500) {
      await deleteSubmissionBranch(refPath, token, env);
    }
    throw error;
  }

  let pullRequestResponse: GitHubApiResponse;
  try {
    pullRequestResponse = await githubRequest(
      `${basePath}/pulls`,
      token,
      'POST',
      {
        title: `Note submission: ${slug}`,
        head: branch,
        base: env.GITHUB_BASE_BRANCH,
        body: 'Community note submission. Review the content before merging; the site sanitizes rendered Markdown during its build.',
      },
      env
    );
  } catch (error) {
    if (error instanceof GitHubApiError && error.status >= 400 && error.status < 500) {
      await deleteSubmissionBranch(refPath, token, env);
    }
    throw error;
  }
  const pullRequest = pullRequestResponse.payload;
  if (
    !isRecord(pullRequest) ||
    typeof pullRequest.number !== 'number' ||
    !isNonEmptyString(pullRequest.html_url)
  ) {
    console.error('GitHub pull request response was invalid', {
      status: pullRequestResponse.status,
      body: redactSensitiveText(pullRequestResponse.rawBody, env, [token]),
    });
    throw new Error('GitHub returned an invalid pull request');
  }
  return { number: pullRequest.number, url: pullRequest.html_url };
}

async function deleteSubmissionBranch(
  refPath: string,
  token: string,
  env: Env
): Promise<void> {
  try {
    await githubRequest(refPath, token, 'DELETE', undefined, env);
  } catch (error) {
    console.error('GitHub submission branch cleanup failed:', errorMessage(error, env));
  }
}

async function readRequestBody(request: Request): Promise<RequestBodyResult> {
  const stream = request.body;
  if (!stream) return { ok: false, reason: 'read-failed' };

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        try {
          await reader.cancel();
        } catch {
          console.warn('Could not cancel an oversized note request stream.');
        }
        return { ok: false, reason: 'too-large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'read-failed' };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, body: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: 'invalid-utf8' };
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = getAllowedOrigin(request, env);
    const responseOrigin = origin ?? PRIMARY_ALLOWED_ORIGIN;
    try {
      if (!origin) {
        return jsonResponse({ error: 'Forbidden.' }, 403, responseOrigin);
      }

      if (request.method === 'OPTIONS') {
        if (new URL(request.url).pathname !== '/') {
          return jsonResponse({ error: 'Not found.' }, 404, responseOrigin);
        }
        return new Response(null, {
          status: 204,
          headers: { ...corsHeaders(responseOrigin), 'Access-Control-Max-Age': '86400' },
        });
      }
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed.' }, 405, responseOrigin);
      }
      if (new URL(request.url).pathname !== '/') {
        return jsonResponse({ error: 'Not found.' }, 404, responseOrigin);
      }

      const configurationError = validateEnvironment(env);
      if (configurationError) {
        console.error('Worker configuration invalid:', configurationError);
        return jsonResponse(
          { error: 'Submission service is not configured correctly.' },
          500,
          responseOrigin
        );
      }

      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      let rateLimit: unknown;
      try {
        rateLimit = await env.SUBMISSION_LIMITER.limit({ key: ip });
      } catch (error) {
        console.error('Note submission rate limit failed:', errorMessage(error, env));
        return jsonResponse(
          { error: 'Submission service is temporarily unavailable.' },
          503,
          responseOrigin
        );
      }
      if (!isRecord(rateLimit) || typeof rateLimit.success !== 'boolean') {
        console.error('Note submission rate limiter returned an invalid response');
        return jsonResponse(
          { error: 'Submission service is temporarily unavailable.' },
          503,
          responseOrigin
        );
      }
      if (!rateLimit.success) {
        return jsonResponse(
          { error: 'Too many submissions. Please try again later.' },
          429,
          responseOrigin
        );
      }
      const mediaType = request.headers
        .get('Content-Type')
        ?.split(';', 1)[0]
        .trim()
        .toLowerCase();
      if (mediaType !== 'application/json') {
        return jsonResponse({ error: 'Send the note as JSON.' }, 415, responseOrigin);
      }

      const contentLength = Number(request.headers.get('Content-Length') ?? '0');
      if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
        return jsonResponse(
          {
            error: 'The submission is too large.',
            fieldErrors: { body: 'Shorten the note content and try again.' },
          },
          413,
          responseOrigin
        );
      }

      const bodyResult = await readRequestBody(request);
      if ('reason' in bodyResult) {
        if (bodyResult.reason === 'too-large') {
          return jsonResponse(
            {
              error: 'The submission is too large.',
              fieldErrors: { body: 'Shorten the note content and try again.' },
            },
            413,
            responseOrigin
          );
        }
        if (bodyResult.reason === 'invalid-utf8') {
          return jsonResponse(
            {
              error: 'The request body must be valid UTF-8.',
              fieldErrors: { body: 'The note content must be valid UTF-8.' },
            },
            400,
            responseOrigin
          );
        }
        return jsonResponse(
          {
            error: 'Could not read the submission.',
            fieldErrors: { body: 'Could not read the note content. Please try again.' },
          },
          400,
          responseOrigin
        );
      }

      let value: unknown;
      try {
        value = JSON.parse(bodyResult.body);
      } catch {
        return jsonResponse(
          { error: 'The submission is not valid JSON.', fieldErrors: {} },
          400,
          responseOrigin
        );
      }
      const validation = parseSubmission(value);
      if (!validation.note) {
        return jsonResponse(
          {
            error: validation.error ?? 'Check the highlighted fields and their requirements.',
            fieldErrors: validation.fieldErrors,
          },
          400,
          responseOrigin
        );
      }

      try {
        const verification = await verifyTurnstile(
          validation.note.turnstileToken,
          ip,
          env
        );
        if (!verification.success) {
          return jsonResponse(
            {
              error: 'Verification failed. Please complete the challenge again.',
              fieldErrors: {
                turnstileToken:
                  verification.fieldError ??
                  'Verification failed. Complete the challenge again.',
              },
            },
            400,
            responseOrigin
          );
        }
        const pullRequest = await submitPullRequest(validation.note, env);
        return jsonResponse(
          { pullRequestNumber: pullRequest.number, pullRequestUrl: pullRequest.url },
          201,
          responseOrigin
        );
      } catch (error) {
        console.error('Note submission could not be completed:', errorMessage(error, env));
        return jsonResponse(
          { error: 'The review request could not be created. Please try again later.' },
          502,
          responseOrigin
        );
      }
    } catch (error) {
      console.error('Unhandled note submission failure:', errorMessage(error, env));
      return jsonResponse(
        { error: 'The submission could not be completed.' },
        500,
        responseOrigin
      );
    }
  },
};
