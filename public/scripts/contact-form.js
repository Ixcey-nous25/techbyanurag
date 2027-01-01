(() => {
  const root = document.documentElement;
  if (root.dataset.contactFormScriptReady === 'true') return;
  root.dataset.contactFormScriptReady = 'true';

  let activeWidget;

  const removeActiveWidget = () => {
    if (activeWidget && window.turnstile) {
      window.turnstile.remove(activeWidget.id);
    }
    activeWidget = undefined;
  };

  const initializeContactForm = () => {
    const form = document.querySelector('#contact-form');
    if (!(form instanceof HTMLFormElement)) return;
    if (form.dataset.contactFormReady === 'true') return;
    const status = document.querySelector('#contact-form-status');
    const submitButton = form.querySelector('button[type="submit"]');
    const widget = document.querySelector('#contact-turnstile');
    if (!(status instanceof HTMLElement) || !(submitButton instanceof HTMLButtonElement)) return;
    form.dataset.contactFormReady = 'true';

    let turnstileToken = '';
    let widgetId;
    const mountWidget = () => {
      if (!(widget instanceof HTMLElement) || !widget.isConnected || !window.turnstile) return;
      if (activeWidget?.element === widget) return;
      removeActiveWidget();
      widgetId = window.turnstile.render(widget, {
        sitekey: widget.dataset.sitekey,
        action: widget.dataset.action,
        callback: (token) => {
          if (widget.isConnected) turnstileToken = token;
        },
        'expired-callback': () => {
          turnstileToken = '';
        },
        'error-callback': () => {
          turnstileToken = '';
        },
      });
      activeWidget = { element: widget, id: widgetId };
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      document
        .querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]')
        ?.addEventListener('load', mountWidget, { once: true });
    }

    const endpoint = form.dataset.endpoint ?? '';
    const errors = [...form.querySelectorAll('[data-field-error]')];
    const endpointIsAllowed = () => {
      try {
        const url = new URL(endpoint);
        if (url.username || url.password) return false;
        if (url.protocol === 'https:') return true;
        return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
      } catch {
        return false;
      }
    };
    if (!endpointIsAllowed()) {
      status.textContent = 'Contact intake is not configured for this deployment.';
      submitButton.disabled = true;
      return;
    }

    const clearErrors = () => {
      for (const error of errors) {
        error.textContent = '';
        error.hidden = true;
        const field = error.dataset.fieldError === 'turnstileToken'
          ? widget
          : form.elements.namedItem(error.dataset.fieldError ?? '');
        field?.removeAttribute('aria-invalid');
      }
    };

    const showErrors = (fieldErrors) => {
      if (!fieldErrors || typeof fieldErrors !== 'object') return false;
      let firstInvalid;
      for (const error of errors) {
        const fieldName = error.dataset.fieldError;
        const message = fieldName ? fieldErrors[fieldName] : '';
        if (typeof message !== 'string') continue;
        error.textContent = message.slice(0, 240);
        error.hidden = false;
        const field = fieldName === 'turnstileToken'
          ? widget
          : form.elements.namedItem(fieldName ?? '');
        field?.setAttribute('aria-invalid', 'true');
        firstInvalid ??= field;
      }
      firstInvalid?.focus?.();
      return Boolean(firstInvalid);
    };

    const value = (name) => String(new FormData(form).get(name) ?? '').trim();
    const validate = () => {
      const fieldErrors = {};
      const name = value('name');
      const email = value('email');
      const subject = value('subject');
      const message = value('message');
      if ([...name].length < 2 || [...name].length > 80) fieldErrors.name = 'Name must be 2–80 characters.';
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Enter a valid email address.';
      if ([...subject].length < 3 || [...subject].length > 120) fieldErrors.subject = 'Subject must be 3–120 characters.';
      if ([...message].length < 20 || [...message].length > 4000) fieldErrors.message = 'Message must be 20–4,000 characters.';
      if (!turnstileToken || turnstileToken.length > 2048) {
        fieldErrors.turnstileToken = 'Complete the verification challenge.';
      }
      return fieldErrors;
    };

    form.addEventListener('input', (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      const fieldName = event.target.getAttribute('name');
      const error = errors.find((item) => item.dataset.fieldError === fieldName);
      if (!error) return;
      error.hidden = true;
      error.textContent = '';
      event.target.removeAttribute('aria-invalid');
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors();
      status.textContent = '';
      const fieldErrors = validate();
      if (Object.keys(fieldErrors).length) {
        showErrors(fieldErrors);
        status.textContent = 'Check the highlighted fields.';
        return;
      }

      submitButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      status.textContent = 'Sending securely…';
      const payload = {
        name: value('name'),
        email: value('email'),
        subject: value('subject'),
        message: value('message'),
        company: value('company'),
        turnstileToken,
      };
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok || result.ok !== true) {
          showErrors(result.fieldErrors);
          status.textContent = typeof result.error === 'string'
            ? result.error.slice(0, 240)
            : 'Your message could not be sent. Please try again.';
          return;
        }
        form.reset();
        status.textContent = typeof result.message === 'string'
          ? result.message.slice(0, 240)
          : 'Your message has been received.';
      } catch {
        status.textContent = 'Could not reach the contact service. Please try again.';
      } finally {
        try {
          turnstileToken = '';
          if (widgetId !== undefined) window.turnstile?.reset(widgetId);
        } catch {
          status.textContent = 'Verification could not be refreshed. Reload the page and try again.';
        } finally {
          submitButton.disabled = false;
          form.removeAttribute('aria-busy');
        }
      }
    });
  };

  document.addEventListener('astro:before-swap', removeActiveWidget);
  document.addEventListener('astro:page-load', initializeContactForm);
  initializeContactForm();
})();
