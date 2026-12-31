(() => {
  const TRANSITION_PARAM = '__app_transition';
  const DEPARTURE_MS = 210;
  const ARRIVAL_MS = 250;
  const siteHosts = new Set([
    'techbyanurag.me',
    'visualize.techbyanurag.me',
    'notes.techbyanurag.me',
  ]);
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function clearTransition() {
    root.removeAttribute('data-page-transition');
  }

  function consumeArrivalMarker() {
    const url = new URL(window.location.href);
    if (url.searchParams.get(TRANSITION_PARAM) !== '1') return false;

    url.searchParams.delete(TRANSITION_PARAM);
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    return true;
  }

  const arrivedViaTransition = consumeArrivalMarker();
  if (!reducedMotion.matches && arrivedViaTransition) {
    root.dataset.pageTransition = 'arriving';
    window.setTimeout(clearTransition, ARRIVAL_MS);
  }

  window.addEventListener('pageshow', (event) => {
    if (event.persisted || reducedMotion.matches) clearTransition();
  });

  if (reducedMotion.matches) return;

  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const origin = event.target instanceof Element
      ? event.target.closest('a[href]')
      : null;
    if (!(origin instanceof HTMLAnchorElement)) return;
    if (
      origin.hasAttribute('download') ||
      origin.relList.contains('external') ||
      (origin.target && origin.target.toLowerCase() !== '_self')
    ) {
      return;
    }

    const destination = new URL(origin.href);
    const sameOrigin = destination.origin === window.location.origin;
    const approvedSite = destination.protocol === 'https:' &&
      destination.port === '' &&
      siteHosts.has(destination.hostname);
    if (!sameOrigin && !approvedSite) return;
    if (
      sameOrigin &&
      destination.pathname === window.location.pathname &&
      destination.search === window.location.search
    ) {
      return;
    }
    if (destination.searchParams.has(TRANSITION_PARAM)) return;

    event.preventDefault();
    destination.searchParams.set(TRANSITION_PARAM, '1');
    root.dataset.pageTransition = 'departing';
    window.setTimeout(() => window.location.assign(destination.href), DEPARTURE_MS);
  });
})();
