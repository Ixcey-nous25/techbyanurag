(() => {
  const root = document.documentElement;
  if (root.dataset.siteMotionReady === 'true') return;
  root.dataset.siteMotionReady = 'true';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const pendingUpdates = new Map();
  let revealObserver;
  let animationFrame;

  const revealAll = () => {
    document.querySelectorAll('[data-reveal]').forEach((element) => element.classList.add('is-visible'));
  };

  const initializeReveals = () => {
    revealObserver?.disconnect();
    const targets = document.querySelectorAll('[data-reveal]');
    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
      root.classList.remove('site-motion-ready');
      revealAll();
      return;
    }

    root.classList.add('site-motion-ready');
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -32px 0px', threshold: 0.08 });
    targets.forEach((element) => {
      if (!element.classList.contains('is-visible')) revealObserver.observe(element);
    });
  };

  const pointerState = (element, x, y) => {
    const bounds = element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const horizontal = (x - bounds.left) / bounds.width;
    const vertical = (y - bounds.top) / bounds.height;
    const column = horizontal < 0.34 ? 'left' : horizontal > 0.66 ? 'right' : 'center';
    const row = vertical < 0.34 ? 'top' : vertical > 0.66 ? 'bottom' : 'middle';
    return { row, column };
  };

  const flushPointerUpdates = () => {
    animationFrame = undefined;
    for (const [element, position] of pendingUpdates) {
      pendingUpdates.delete(element);
      if (!element.isConnected) continue;
      const state = pointerState(element, position.x, position.y);
      if (!state) continue;

      if (element.matches('[data-hero-scene]')) {
        element.dataset.parallaxX = state.column;
        element.dataset.parallaxY = state.row;
      } else {
        element.dataset.tiltState = `${state.row}-${state.column}`;
        element.dataset.pointerZone = `${state.row}-${state.column}`;
        if (element.hasAttribute('data-magnetic')) element.dataset.magneticActive = 'true';
      }
    }
  };

  document.addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const target = event.target instanceof Element
      ? event.target.closest('[data-hero-scene], .glass-card, [data-tilt-card], [data-magnetic]')
      : null;
    if (!(target instanceof HTMLElement)) return;
    pendingUpdates.set(target, { x: event.clientX, y: event.clientY });
    if (animationFrame === undefined) animationFrame = window.requestAnimationFrame(flushPointerUpdates);
  }, { passive: true });

  document.addEventListener('pointerout', (event) => {
    if (!(event.target instanceof HTMLElement)) return;
    const target = event.target.closest('[data-hero-scene], .glass-card, [data-tilt-card], [data-magnetic]');
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    target.removeAttribute('data-tilt-state');
    target.removeAttribute('data-pointer-zone');
    target.removeAttribute('data-magnetic-active');
    if (target.matches('[data-hero-scene]')) {
      target.dataset.parallaxX = 'center';
      target.dataset.parallaxY = 'middle';
    }
  }, { passive: true });

  document.addEventListener('astro:page-load', initializeReveals);
  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) {
      if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame);
      animationFrame = undefined;
      pendingUpdates.clear();
      document.querySelectorAll('[data-tilt-state], [data-pointer-zone], [data-magnetic-active]')
        .forEach((element) => {
          element.removeAttribute('data-tilt-state');
          element.removeAttribute('data-pointer-zone');
          element.removeAttribute('data-magnetic-active');
        });
      document.querySelectorAll('[data-hero-scene]').forEach((element) => {
        element.dataset.parallaxX = 'center';
        element.dataset.parallaxY = 'middle';
      });
    }
    initializeReveals();
  });
  initializeReveals();
})();
