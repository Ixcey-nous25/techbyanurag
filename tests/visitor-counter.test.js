import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

const ROOT = new URL('../', import.meta.url);

async function read(path) {
  return readFile(new URL(path, ROOT), 'utf8');
}

function createBrowser({
  endpoint = 'https://counter.example',
  response,
  storage = new Map(),
  hidden = false,
  allowLocalhost = false,
} = {}) {
  const events = {};
  const requests = [];
  const liveNode = { textContent: '—' };
  const totalNode = { textContent: '—' };
  const attributes = {};
  const widget = {
    dataset: { endpoint, allowLocalhost: String(allowLocalhost) },
    title: 'Live visitors and total visits',
    querySelector(selector) {
      if (selector === '[data-live-count]') return liveNode;
      if (selector === '[data-total-count]') return totalNode;
      return null;
    },
    setAttribute(name, value) {
      attributes[name] = value;
    },
  };
  const storageApi = {
    getItem(key) {
      return storage.get(key) ?? null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
  };
  const document = {
    readyState: 'complete',
    visibilityState: hidden ? 'hidden' : 'visible',
    querySelector(selector) {
      return selector === '[data-visitor-counter]' ? widget : null;
    },
    addEventListener(name, handler) {
      events[`document:${name}`] = handler;
    },
  };
  const window = {
    crypto: { randomUUID: () => '8a32e823-97e2-4cba-9db6-feb63b598f80' },
    sessionStorage: storageApi,
    clearTimeout() {},
    setTimeout() {
      return 1;
    },
    addEventListener(name, handler) {
      events[`window:${name}`] = handler;
    },
  };
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (typeof response === 'function') return response(url, options);
    if (response instanceof Error) throw response;
    return {
      ok: true,
      json: async () => response ?? { live: 4, total: 1_248 },
    };
  };
  const context = vm.createContext({
    document,
    fetch,
    Intl,
    Number,
    URL,
    Uint8Array,
    window,
  });

  return { attributes, context, document, events, liveNode, requests, storage, totalNode, widget, window };
}

async function flushTasks() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

test('renders validated safe integer counts using textContent and anonymous session storage', async () => {
  const browser = createBrowser();
  const script = await read('public/scripts/visitor-counter.js');
  vm.runInContext(script, browser.context);
  await flushTasks();

  assert.equal(browser.requests.length, 1);
  assert.equal(browser.requests[0].url, 'https://counter.example/visit');
  assert.equal(browser.requests[0].options.credentials, 'omit');
  assert.deepEqual(JSON.parse(browser.requests[0].options.body), {
    sessionId: '8a32e823-97e2-4cba-9db6-feb63b598f80',
    action: 'heartbeat',
  });
  assert.equal(browser.storage.get('visitor-counter-session-id'), '8a32e823-97e2-4cba-9db6-feb63b598f80');
  assert.equal(browser.liveNode.textContent, '4');
  assert.equal(browser.totalNode.textContent, '1,248');
  assert.equal(
    browser.attributes['aria-label'],
    'Live visitors: 4. Total visitors: 1,248.',
  );
});

test('rejects unsafe endpoints and invalid numeric responses without rendering them', async () => {
  const script = await read('public/scripts/visitor-counter.js');
  for (const endpoint of ['javascript:alert(1)', 'http://counter.example', 'http://localhost:8788']) {
    const invalidEndpoint = createBrowser({ endpoint });
    vm.runInContext(script, invalidEndpoint.context);
    assert.equal(invalidEndpoint.requests.length, 0, `unsafe endpoint ${endpoint} was requested`);
  }

  const localDevelopment = createBrowser({
    endpoint: 'http://localhost:8788',
    allowLocalhost: true,
  });
  vm.runInContext(script, localDevelopment.context);
  await flushTasks();
  assert.equal(localDevelopment.requests[0].url, 'http://localhost:8788/visit');

  const invalidCounts = createBrowser({ response: { live: NaN, total: -1 } });
  vm.runInContext(script, invalidCounts.context);
  await flushTasks();
  assert.equal(invalidCounts.liveNode.textContent, '—');
  assert.equal(invalidCounts.totalNode.textContent, '—');
});

test('handles unavailable storage, offline service, visibility and pagehide safely', async () => {
  const offline = createBrowser({ response: new Error('offline') });
  Object.defineProperty(offline.window, 'sessionStorage', {
    get() {
      throw new Error('storage disabled');
    },
  });
  vm.runInContext(await read('public/scripts/visitor-counter.js'), offline.context);
  await flushTasks();
  assert.equal(offline.requests.length, 1);
  assert.equal(offline.liveNode.textContent, '—');
  assert.equal(offline.totalNode.textContent, '—');

  const hidden = createBrowser({ hidden: true });
  vm.runInContext(await read('public/scripts/visitor-counter.js'), hidden.context);
  assert.equal(hidden.requests.length, 0);
  hidden.document.visibilityState = 'visible';
  hidden.events['document:visibilitychange']();
  await flushTasks();
  assert.equal(hidden.requests.length, 1);
  hidden.events['window:pagehide']();
  await flushTasks();
  assert.equal(hidden.requests.length, 2);
  assert.equal(JSON.parse(hidden.requests[1].options.body).action, 'leave');
  assert.equal(hidden.requests[1].options.keepalive, true);
});

test('client transitions reuse one controller and install no inline or unsafe DOM code', async () => {
  const browser = createBrowser();
  const script = await read('public/scripts/visitor-counter.js');
  vm.runInContext(script, browser.context);
  const secondModuleContext = vm.createContext({
    document: browser.context.document,
    fetch: browser.context.fetch,
    Intl,
    Number,
    URL,
    Uint8Array,
    window: browser.window,
  });
  vm.runInContext(script, secondModuleContext);
  await flushTasks();
  assert.equal(browser.requests.length, 1);
  assert.equal(Object.keys(browser.events).filter((event) => event === 'document:astro:page-load').length, 1);

  const component = await read('src/components/VisitorCounter.astro');
  const layout = await read('src/layouts/BaseLayout.astro');
  const architecturePage = await read('src/pages/architecture.astro');
  const controller = script;
  assert.match(component, /<script is:inline type="module" src="\/scripts\/visitor-counter\.js"><\/script>/);
  assert.doesNotMatch(component, /<script(?:\s[^>]*)?>(?!\s*<\/script>)[\s\S]*?<\/script>/);
  for (const source of [component, controller]) {
    assert.doesNotMatch(source, /\bon[a-z]+\s*=/i);
    assert.doesNotMatch(source, /\bunsafe-eval\b|\bnew\s+Function\b/);
    assert.doesNotMatch(source, /\.(?:innerHTML|outerHTML)\b|\binsertAdjacentHTML\b/);
  }
  assert.match(layout, /if \(visitorCounterUrl\) connectSources\.add\(visitorCounterUrl\)/);
  assert.doesNotMatch(layout, /simpleanalytics|scripts\.simpleanalyticscdn\.com/i);
  assert.doesNotMatch(architecturePage, /Simple Analytics|site\.analytics/i);
  assert.match(component, /<span class="visitor-counter-total-label">visitors<\/span>/);
  assert.match(controller, /Total visitors: \$\{numberFormat\.format\(payload\.total\)\}/);
});
