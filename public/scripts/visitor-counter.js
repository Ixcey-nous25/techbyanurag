const controllerKey = '__techbyanuragVisitorCounter';
const existingController = window[controllerKey];

if (existingController) {
  existingController.attach();
} else {
  const sessionStorageKey = 'visitor-counter-session-id';
  const sessionIdPattern = /^[a-zA-Z0-9_-]{16,64}$/;
  const numberFormat = new Intl.NumberFormat();
  let endpoint = '';
  let sessionId = '';
  let timer = 0;
  let started = false;

  function getWidget() {
    return document.querySelector('[data-visitor-counter]');
  }

  function readSessionId() {
    try {
      const storedId = window.sessionStorage.getItem(sessionStorageKey);
      if (storedId && sessionIdPattern.test(storedId)) return storedId;
    } catch {
      // Storage may be disabled; keep the anonymous ID in memory for this page.
    }

    let newId;
    if (typeof window.crypto.randomUUID === 'function') {
      newId = window.crypto.randomUUID();
    } else {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      newId = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    }

    try {
      window.sessionStorage.setItem(sessionStorageKey, newId);
    } catch {
      // The session remains functional without persistence.
    }
    return newId;
  }

  function validateEndpoint(value, allowLocalhost) {
    try {
      const url = new URL(value);
      const localEndpoint =
        allowLocalhost &&
        url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
      if (
        (url.protocol !== 'https:' && !localEndpoint) ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        return '';
      }
      return url.origin;
    } catch {
      return '';
    }
  }

  function renderCounts(payload) {
    if (
      !payload ||
      !Number.isSafeInteger(payload.live) ||
      payload.live < 0 ||
      !Number.isSafeInteger(payload.total) ||
      payload.total < 0
    ) {
      return;
    }

    const widget = getWidget();
    if (!widget) return;
    const liveCount = widget.querySelector('[data-live-count]');
    const totalCount = widget.querySelector('[data-total-count]');
    if (!liveCount || !totalCount) return;

    liveCount.textContent = numberFormat.format(payload.live);
    totalCount.textContent = numberFormat.format(payload.total);
    const label = `Live visitors: ${numberFormat.format(payload.live)}. Total visitors: ${numberFormat.format(payload.total)}.`;
    widget.setAttribute('aria-label', label);
    widget.title = label;
  }

  async function sendVisit(action) {
    if (!endpoint || !sessionId || (action === 'heartbeat' && document.visibilityState !== 'visible')) {
      return;
    }

    try {
      const response = await fetch(`${endpoint}/visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, action }),
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        keepalive: action === 'leave',
      });
      if (!response.ok || action === 'leave') return;
      const payload = await response.json();
      renderCounts(payload);
    } catch {
      // The widget intentionally remains in its loading state while the service is unavailable.
    }
  }

  function scheduleHeartbeat() {
    window.clearTimeout(timer);
    if (!endpoint || document.visibilityState !== 'visible') return;
    timer = window.setTimeout(async () => {
      await sendVisit('heartbeat');
      scheduleHeartbeat();
    }, 30_000);
  }

  function attach() {
    const widget = getWidget();
    if (!widget) return;
    endpoint = validateEndpoint(
      widget.dataset.endpoint || '',
      widget.dataset.allowLocalhost === 'true',
    );
    if (!endpoint || started) return;

    started = true;
    sessionId = readSessionId();
    void sendVisit('heartbeat');
    scheduleHeartbeat();
  }

  const controller = { attach };
  window[controllerKey] = controller;
  document.addEventListener('astro:page-load', attach);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void sendVisit('heartbeat');
      scheduleHeartbeat();
    } else {
      window.clearTimeout(timer);
    }
  });
  window.addEventListener('pagehide', () => {
    window.clearTimeout(timer);
    void sendVisit('leave');
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      attach();
      void sendVisit('heartbeat');
      scheduleHeartbeat();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attach, { once: true });
  } else {
    attach();
  }
}
