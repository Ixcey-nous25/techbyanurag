(() => {
  function initialize() {
    const hub = document.querySelector('[data-profile-hub]');
    if (!(hub instanceof HTMLElement) || hub.dataset.ready === 'true') return;
    hub.dataset.ready = 'true';
    const filters = [...hub.querySelectorAll('[data-profile-filter]')];
    const cards = [...hub.querySelectorAll('[data-profile-card]')];
    for (const filter of filters) {
      filter.addEventListener('click', () => {
        const category = filter.dataset.profileFilter;
        for (const item of filters) item.setAttribute('aria-pressed', String(item === filter));
        for (const card of cards) {
          const visible = category === 'All' || card.dataset.category === category;
          card.hidden = !visible;
          if (visible) card.animate(
            [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
          );
        }
      });
    }
  }
  document.addEventListener('astro:page-load', initialize);
  initialize();
})();
