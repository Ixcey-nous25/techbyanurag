import {
  getBrowserStorage,
  markDismissed,
  shouldDisplay,
  validateDestination,
} from './floating-cta-utils.js';

const dialog = document.querySelector('[data-floating-cta]');
if (dialog instanceof HTMLDialogElement && dialog.dataset.ready !== 'true') {
  dialog.dataset.ready = 'true';
  const card = dialog.querySelector('.floating-cta-card');
  const join = dialog.querySelector('[data-floating-join]');
  const mode = dialog.dataset.displayMode;
  const delayMs = Number(dialog.dataset.delayMs);
  const sessionStore = getBrowserStorage('sessionStorage');
  const localStore = getBrowserStorage('localStorage');
  const listeners = new AbortController();
  const { signal } = listeners;
  let trigger = null;
  let dismissTimer = 0;
  let openTimer = 0;
  let dismissedThisVisit = false;
  let disposed = false;
  let previousBodyOverflow = '';

  if (join instanceof HTMLAnchorElement) {
    const safeDestination = validateDestination(join.getAttribute('href'));
    if (!safeDestination) {
      join.removeAttribute('href');
      join.removeAttribute('target');
      join.removeAttribute('rel');
      join.hidden = true;
    } else {
      join.href = safeDestination;
      join.target = '_blank';
      join.rel = 'noopener noreferrer';
    }
  }

  const restoreFocus = () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  };
  const finishClose = () => {
    window.clearTimeout(dismissTimer);
    if (dialog.open) {
      document.body.style.overflow = previousBodyOverflow;
      restoreFocus();
      dialog.close();
    }
  };
  const close = (animate = true, recordDismissal = true) => {
    if (!dialog.open || dialog.dataset.state === 'closing') return;
    dismissedThisVisit = true;
    if (recordDismissal) markDismissed(mode, sessionStore, localStore);
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishClose();
      return;
    }
    dialog.dataset.state = 'closing';
    dismissTimer = window.setTimeout(finishClose, 220);
  };
  const open = () => {
    if (
      disposed ||
      dismissedThisVisit ||
      dialog.open ||
      document.querySelector('[data-dynamic-island][data-open="true"]') ||
      document.querySelector('[data-command-palette]')?.open ||
      !shouldDisplay(mode, sessionStore, localStore)
    ) return;
    trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.dataset.state = 'opening';
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => {
      if (dialog.open) dialog.dataset.state = 'open';
    });
    dialog.focus({ preventScroll: true });
  };

  dialog.querySelectorAll('[data-floating-close]').forEach((button) => {
    button.addEventListener('click', () => close(), { signal });
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  }, { signal });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  }, { signal });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])')]
      .filter((element) => !element.hidden);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) {
      event.preventDefault();
    } else if (document.activeElement === dialog) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }, { signal });
  dialog.addEventListener('close', () => {
    dialog.dataset.state = 'closed';
    document.body.style.overflow = previousBodyOverflow;
    restoreFocus();
  }, { signal });
  join?.addEventListener('click', () => close(), { signal });
  document.addEventListener('site:overlay-open', () => close(false, false), { signal });

  const updateSheen = (event) => {
    if (!(card instanceof HTMLElement) || event.pointerType === 'touch') return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--sheen-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--sheen-y', `${event.clientY - bounds.top}px`);
  };
  if (card instanceof HTMLElement && window.matchMedia('(pointer: fine)').matches) {
    card.addEventListener('pointermove', updateSheen, { signal });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--sheen-x');
      card.style.removeProperty('--sheen-y');
    }, { signal });
  }

  const scheduleOpen = () => {
    if (disposed || !shouldDisplay(mode, sessionStore, localStore)) return;
    openTimer = window.setTimeout(open, Number.isFinite(delayMs) ? Math.max(0, delayMs) : 0);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleOpen, { once: true, signal });
  } else {
    scheduleOpen();
  }
  document.addEventListener('astro:before-swap', () => {
    disposed = true;
    window.clearTimeout(openTimer);
    close(false, false);
    listeners.abort();
  }, { once: true, signal });
}
