(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const revealTargets = Array.from(document.querySelectorAll('[data-reveal]'));
  let revealObserver;

  const revealAll = () => {
    revealTargets.forEach((element) => element.classList.add('is-visible'));
  };

  if (reducedMotion.matches || revealTargets.length === 0) {
    revealAll();
  } else if ('IntersectionObserver' in window) {
    root.classList.add('site-motion-ready');
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -32px 0px', threshold: 0.08 });

    revealTargets.forEach((element) => revealObserver.observe(element));
  } else {
    revealAll();
  }

  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', (event) => {
      if (!event.matches) return;
      root.classList.remove('site-motion-ready');
      revealObserver?.disconnect();
      revealAll();
      document.querySelectorAll('[data-tilt-state]').forEach((element) => {
        element.removeAttribute('data-tilt-state');
      });
      document.querySelectorAll('[data-hero-scene]').forEach((element) => {
        element.dataset.parallaxX = 'center';
        element.dataset.parallaxY = 'middle';
      });
    });
  }

  if (reducedMotion.matches || !finePointer.matches) return;

  const pendingUpdates = new Map();
  let animationFrame;

  function getPointerState(element, clientX, clientY) {
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return null;

    const horizontal = (clientX - bounds.left) / bounds.width;
    const vertical = (clientY - bounds.top) / bounds.height;
    const x = horizontal < 0.34 ? 'left' : horizontal > 0.66 ? 'right' : 'center';
    const y = vertical < 0.34 ? 'top' : vertical > 0.66 ? 'bottom' : 'middle';
    return `${y}-${x}`;
  }

  function flushPointerUpdates() {
    animationFrame = undefined;

    for (const [element, update] of pendingUpdates) {
      pendingUpdates.delete(element);
      if (!element.isConnected) continue;

      const state = getPointerState(element, update.clientX, update.clientY);
      if (!state) continue;

      if (update.kind === 'tilt') {
        element.dataset.tiltState = state;
      } else {
        const [vertical, horizontal] = state.split('-');
        element.dataset.parallaxX = horizontal;
        element.dataset.parallaxY = vertical;
      }
    }
  }

  function trackPointer(element, kind) {
    element.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      pendingUpdates.set(element, {
        clientX: event.clientX,
        clientY: event.clientY,
        kind,
      });
      if (animationFrame === undefined) {
        animationFrame = window.requestAnimationFrame(flushPointerUpdates);
      }
    }, { passive: true });

    element.addEventListener('pointerleave', () => {
      pendingUpdates.delete(element);
      if (kind === 'tilt') {
        element.removeAttribute('data-tilt-state');
      } else {
        element.dataset.parallaxX = 'center';
        element.dataset.parallaxY = 'middle';
      }
    }, { passive: true });
  }

  document.querySelectorAll('[data-tilt-card]').forEach((element) => {
    trackPointer(element, 'tilt');
  });
  document.querySelectorAll('[data-hero-scene]').forEach((element) => {
    trackPointer(element, 'parallax');
  });
})();
