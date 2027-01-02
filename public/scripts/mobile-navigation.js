(() => {
  const isOwnDomain = (href) => {
    try {
      const hostname = new URL(href).hostname.toLowerCase();
      return hostname === 'techbyanurag.me' || hostname.endsWith('.techbyanurag.me');
    } catch {
      return false;
    }
  };
  const island = document.querySelector('[data-dynamic-island]');
  const navigation = island?.querySelector('[data-island-links]');
  const toggle = island?.querySelector('[data-island-toggle]');
  const palette = document.querySelector('[data-command-palette]');
  const openButton = island?.querySelector('[data-palette-open]');
  const closeButton = palette?.querySelector('[data-palette-close]');
  const query = palette?.querySelector('[data-command-query]');
  const results = palette?.querySelector('[data-command-results]');
  const status = palette?.querySelector('[data-command-status]');
  if (
    !(island instanceof HTMLElement) ||
    !(navigation instanceof HTMLElement) ||
    !(toggle instanceof HTMLButtonElement) ||
    !(palette instanceof HTMLDialogElement) ||
    !(openButton instanceof HTMLButtonElement) ||
    !(closeButton instanceof HTMLButtonElement) ||
    !(query instanceof HTMLInputElement) ||
    !(results instanceof HTMLUListElement) ||
    !(status instanceof HTMLElement)
  ) return;

  const links = [...navigation.querySelectorAll('a[data-nav-key]')];
  const homeUrl = links.find((link) => link.dataset.navKey === 'home')?.href;
  const notesUrl = links.find((link) => link.dataset.navKey === 'notes')?.href;
  const visualizationsUrl = links.find((link) => link.dataset.navKey === 'visualizations')?.href;
  const notesIndexEndpoint = island.dataset.notesIndexEndpoint ?? '';
  if (!homeUrl || !notesUrl || !visualizationsUrl) return;

  const routes = links.map((link) => ({
    title: link.textContent?.trim() ?? '',
    detail: new URL(link.href).host,
    href: link.href,
    kind: 'Portal',
  }));
  const scenarios = [
    { id: 'dom-xss', title: 'DOM-Based XSS', detail: '3D vulnerability walkthrough' },
    { id: 'idor-bola', title: 'IDOR / BOLA', detail: '3D vulnerability walkthrough' },
    { id: 'csrf', title: 'CSRF', detail: '3D vulnerability walkthrough' },
  ].map((scenario) => {
    const url = new URL(visualizationsUrl);
    url.searchParams.set('scenario', scenario.id);
    url.hash = 'vuln-simulation';
    return { ...scenario, href: url.href, kind: 'Scenario' };
  });
  let noteCommands = [];
  let noteLoad;
  let noteLoadMessage = '';
  let activeIndex = 0;
  if (island.dataset.portalNavigationReady === 'true') return;
  island.dataset.portalNavigationReady = 'true';

  const overlayRoot = document.createElement('div');
  const overlayBackdrop = document.createElement('button');
  const menuSheet = document.createElement('section');
  const menuClose = document.createElement('button');
  const sheetNavigation = document.createElement('nav');
  const sheetLinks = links.map((sourceLink) => {
    const link = document.createElement('a');
    link.className = 'nav-sheet-link';
    link.dataset.navKey = sourceLink.dataset.navKey ?? '';
    link.href = sourceLink.href;
    if (sourceLink.target === '_blank') {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.textContent = sourceLink.textContent?.trim() ?? '';
    sheetNavigation.append(link);
    return link;
  });
  overlayRoot.dataset.overlayRoot = '';
  overlayRoot.dataset.open = 'false';
  overlayRoot.setAttribute('aria-hidden', 'true');
  overlayBackdrop.type = 'button';
  overlayBackdrop.className = 'nav-overlay-backdrop';
  overlayBackdrop.setAttribute('aria-label', 'Close navigation menu');
  menuSheet.className = 'nav-sheet';
  menuSheet.setAttribute('aria-label', 'Primary navigation menu');
  menuClose.type = 'button';
  menuClose.className = 'nav-sheet-close';
  menuClose.setAttribute('aria-label', 'Close navigation menu');
  menuClose.textContent = '×';
  sheetNavigation.id = 'primary-navigation-sheet';
  sheetNavigation.className = 'nav-sheet-links';
  sheetNavigation.setAttribute('aria-label', 'Primary navigation');
  menuSheet.append(menuClose, sheetNavigation);
  overlayRoot.append(overlayBackdrop, menuSheet);
  document.body.append(overlayRoot);

  let previousBodyOverflow = '';
  let bodyScrollLocked = false;
  const syncBodyScrollLock = () => {
    const shouldLock = island.dataset.open === 'true' || palette.open;
    if (shouldLock && !bodyScrollLocked) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      bodyScrollLocked = true;
    } else if (!shouldLock && bodyScrollLocked) {
      document.body.style.overflow = previousBodyOverflow;
      bodyScrollLocked = false;
    }
  };
  const updateOverlayLinks = () => {
    links.forEach((sourceLink, index) => {
      const sheetLink = sheetLinks[index];
      if (sourceLink.hasAttribute('aria-current')) sheetLink.setAttribute('aria-current', 'page');
      else sheetLink.removeAttribute('aria-current');
      if (sourceLink.hasAttribute('data-parent-active')) sheetLink.setAttribute('data-parent-active', 'true');
      else sheetLink.removeAttribute('data-parent-active');
    });
  };
  const updateActivePill = () => {
    const activeLink = navigation.querySelector('a[data-nav-key][aria-current="page"]');
    if (!activeLink) return;
    const trackRect = navigation.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (!trackRect.width || !linkRect.width) return;
    navigation.style.setProperty('--pill-x', `${linkRect.left - trackRect.left - navigation.clientLeft}px`);
    navigation.style.setProperty('--pill-width', `${linkRect.width}px`);
  };

  const updateActiveRoute = () => {
    const hostname = window.location.hostname;
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    let activeKey = island.dataset.activeKey ?? 'home';
    if (hostname === new URL(visualizationsUrl).hostname) activeKey = 'visualizations';
    else if (hostname === new URL(notesUrl).hostname) activeKey = 'notes';
    else if (path === '/architecture') activeKey = 'architecture';

    links.forEach((link, index) => {
      if (link.dataset.navKey === activeKey) {
        navigation.dataset.activeIndex = String(index);
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    updateActivePill();
    updateOverlayLinks();
  };

  const setMenuOpen = (open) => {
    if (open) document.dispatchEvent(new CustomEvent('site:overlay-open'));
    if (open && palette.open) palette.close();
    island.dataset.open = String(open);
    overlayRoot.dataset.open = String(open);
    overlayRoot.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    syncBodyScrollLock();
    if (open) {
      updateOverlayLinks();
      sheetLinks.find((link) => link.hasAttribute('aria-current'))?.focus();
    }
  };

  const loadNoteCommands = () => {
    if (noteLoad) return noteLoad;
    if (!notesIndexEndpoint) {
      noteLoadMessage = 'Note search is not configured for this build.';
      status.textContent = noteLoadMessage;
      noteLoad = Promise.resolve([]);
      return noteLoad;
    }
    let endpoint;
    try {
      endpoint = new URL(notesIndexEndpoint);
    } catch {
      noteLoadMessage = 'Note search is not configured for this build.';
      status.textContent = noteLoadMessage;
      noteLoad = Promise.resolve([]);
      return noteLoad;
    }
    const localEndpoint = endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname);
    if (endpoint.username || endpoint.password || (endpoint.protocol !== 'https:' && !localEndpoint)) {
      noteLoadMessage = 'Note search is not configured for this build.';
      status.textContent = noteLoadMessage;
      noteLoad = Promise.resolve([]);
      return noteLoad;
    }
    noteLoad = fetch(endpoint.href, { credentials: 'omit', cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('Note index unavailable.');
        return response.json();
      })
      .then((payload) => {
        if (!Array.isArray(payload)) throw new Error('Note index response is invalid.');
        const notesOrigin = new URL(notesUrl).origin;
        noteCommands = payload.flatMap((note) => {
          if (!note || typeof note.title !== 'string' || typeof note.url !== 'string') return [];
          let url;
          try {
            url = new URL(note.url);
          } catch {
            return [];
          }
          if (url.protocol !== 'https:' || url.origin !== notesOrigin || url.username || url.password) return [];
          const tags = Array.isArray(note.tags)
            ? note.tags.filter((tag) => typeof tag === 'string').slice(0, 20)
            : [];
          return [{
            title: note.title.slice(0, 180),
            detail: tags.length ? tags.map((tag) => tag.slice(0, 40)).join(' · ').slice(0, 200) : 'Published study note',
            keywords: `${typeof note.summary === 'string' ? note.summary : ''} ${typeof note.body === 'string' ? note.body : ''}`,
            href: url.href,
            kind: 'Note',
          }];
        });
        return noteCommands;
      })
      .catch(() => {
        noteLoadMessage = 'Published notes are temporarily unavailable in the portal.';
        return [];
      });
    return noteLoad;
  };

  const score = (item, terms) => {
    const haystack = `${item.title} ${item.detail} ${item.keywords ?? ''}`.normalize('NFKC').toLowerCase();
    const stopWords = new Set(['and', 'the', 'for', 'with', 'from', 'into', 'this', 'that', 'are', 'was', 'about']);
    const shortAcronyms = new Set(['sqli', 'xss', 'ad', 'ci', 'cd', 'os', 'ip']);
    const tokens = new Set(haystack.match(/[a-z0-9]+/g) ?? []);
    const searchTerms = terms
      .map((term) => term.replace(/[^a-z0-9-]/g, ''))
      .filter((term) => term && (term.length >= 3 || shortAcronyms.has(term)) && !stopWords.has(term));
    if (!searchTerms.length) return terms.length ? 0 : 0;
    return searchTerms.reduce((total, term) => total + (tokens.has(term) ? 1 : 0), 0);
  };

  const renderResults = () => {
    const terms = query.value.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const commands = [...routes, ...scenarios, ...noteCommands]
      .map((item) => ({ item, score: terms.length ? score(item, terms) : 0 }))
      .filter(({ score: value }) => !terms.length || value > 0)
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
      .slice(0, 30)
      .map(({ item }) => item);
    results.replaceChildren();
    activeIndex = Math.min(activeIndex, Math.max(commands.length - 1, 0));

    for (const [index, command] of commands.entries()) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const text = document.createElement('span');
      const title = document.createElement('span');
      const detail = document.createElement('span');
      const kind = document.createElement('span');
      item.setAttribute('role', 'presentation');
      link.className = 'command-result';
      link.href = command.href;
      if (new URL(command.href).origin !== window.location.origin && !isOwnDomain(command.href)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.id = `command-result-${index}`;
      link.setAttribute('role', 'option');
      link.setAttribute('aria-selected', String(index === activeIndex));
      title.className = 'command-result-title';
      title.textContent = command.title;
      detail.className = 'command-result-detail';
      detail.textContent = command.detail;
      kind.className = 'command-result-kind';
      kind.textContent = command.kind;
      text.append(title, detail);
      link.append(text, kind);
      item.append(link);
      results.append(item);
    }

    const resultMessage = commands.length
      ? `${commands.length} result${commands.length === 1 ? '' : 's'} · ↑ ↓ navigate · Enter open`
      : 'No matching portal, note, or scenario.';
    status.textContent = noteLoadMessage ? `${resultMessage} · ${noteLoadMessage}` : resultMessage;
    const selected = results.querySelector('[aria-selected="true"]');
    if (selected) query.setAttribute('aria-activedescendant', selected.id);
    else query.removeAttribute('aria-activedescendant');
  };

  const openPalette = () => {
    document.dispatchEvent(new CustomEvent('site:overlay-open'));
    setMenuOpen(false);
    if (!palette.open) palette.showModal();
    syncBodyScrollLock();
    query.setAttribute('aria-expanded', 'true');
    query.value = '';
    activeIndex = 0;
    status.textContent = 'Type to filter portals · ↑ ↓ navigate · Enter open';
    renderResults();
    query.focus();
    void loadNoteCommands().then(renderResults);
  };

  openButton.addEventListener('click', openPalette);
  closeButton.addEventListener('click', () => palette.close());
  palette.addEventListener('close', () => {
    query.setAttribute('aria-expanded', 'false');
    syncBodyScrollLock();
  });
  toggle.addEventListener('click', () => setMenuOpen(island.dataset.open !== 'true'));
  menuClose.addEventListener('click', () => {
    setMenuOpen(false);
    toggle.focus();
  });
  overlayBackdrop.addEventListener('click', () => setMenuOpen(false));
  sheetNavigation.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) setMenuOpen(false);
  });
  navigation.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) setMenuOpen(false);
  });
  palette.addEventListener('click', (event) => {
    if (event.target === palette) palette.close();
  });
  results.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) palette.close();
  });
  query.addEventListener('input', () => {
    activeIndex = 0;
    renderResults();
  });
  query.addEventListener('keydown', (event) => {
    const items = [...results.querySelectorAll('a[role="option"]')];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!items.length) return;
      activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      renderResults();
    } else if (event.key === 'Enter' && items[activeIndex]) {
      event.preventDefault();
      items[activeIndex].click();
    }
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (palette.open) palette.close();
      else openPalette();
    }
    if (event.key === 'Escape' && island.dataset.open === 'true') {
      setMenuOpen(false);
      toggle.focus();
    }
    if (event.key === 'Tab' && island.dataset.open === 'true') {
      const focusable = [menuClose, ...sheetLinks];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  document.addEventListener('astro:before-swap', () => {
    if (palette.open) palette.close();
    setMenuOpen(false);
  });
  window.addEventListener('scroll', () => {
    island.dataset.scrolled = String(window.scrollY > 24);
  }, { passive: true });
  const refreshNavigation = () => {
    if (!overlayRoot.isConnected) document.body.append(overlayRoot);
    updateActiveRoute();
  };
  document.addEventListener('astro:page-load', refreshNavigation);
  document.addEventListener('astro:after-swap', refreshNavigation);
  document.addEventListener('DOMContentLoaded', refreshNavigation);
  const secureExternalLinks = (node) => {
    const anchors = node instanceof HTMLAnchorElement
      ? [node]
      : [...(node.querySelectorAll?.('a[href]') ?? [])];
    anchors.forEach((anchor) => {
      const url = new URL(anchor.href, window.location.href);
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === window.location.origin) return;
      anchor.target = '_blank';
      const relTokens = new Set(anchor.rel.split(/\s+/).filter(Boolean));
      relTokens.add('noopener');
      relTokens.add('noreferrer');
      anchor.rel = [...relTokens].join(' ');
    });
  };
  secureExternalLinks(document);
  new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach(secureExternalLinks));
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('astro:page-load', () => secureExternalLinks(document));
  window.addEventListener('resize', updateActivePill, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(updateActivePill).observe(navigation);
  if (document.fonts?.ready) void document.fonts.ready.then(updateActivePill);
  island.dataset.scrolled = String(window.scrollY > 24);
  updateActiveRoute();
})();
