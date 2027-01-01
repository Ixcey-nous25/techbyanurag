(() => {
  const root = document.documentElement;
  if (root.dataset.contactStudioReady === 'true') return;
  root.dataset.contactStudioReady = 'true';

  let activeWidget;
  let token = '';
  let widgetId;

  function removeWidget() {
    if (activeWidget !== undefined && window.turnstile) window.turnstile.remove(activeWidget);
    activeWidget = undefined;
    widgetId = undefined;
    token = '';
  }

  function initialize() {
    const form = document.querySelector('#contact-form');
    if (!(form instanceof HTMLFormElement) || form.dataset.contactStudioReady === 'true') return;
    form.dataset.contactStudioReady = 'true';

    const status = document.querySelector('#contact-form-status');
    const submit = form.querySelector('button[type="submit"]');
    const submitLabel = form.querySelector('[data-submit-label]');
    const widget = document.querySelector('#contact-turnstile');
    const message = form.elements.namedItem('message');
    const counter = document.querySelector('#message-count');
    if (!(status instanceof HTMLElement) || !(submit instanceof HTMLButtonElement)) return;

    const mount = () => {
      if (!(widget instanceof HTMLElement) || activeWidget !== undefined || !window.turnstile) return;
      widgetId = window.turnstile.render(widget, {
        sitekey: widget.dataset.sitekey,
        action: widget.dataset.action,
        callback: (value) => { token = value; },
        'expired-callback': () => { token = ''; window.turnstile?.reset(widgetId); },
        'error-callback': () => { token = ''; window.turnstile?.reset(widgetId); },
      });
      activeWidget = widgetId;
    };
    if (window.turnstile) mount();
    else document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]')?.addEventListener('load', mount, { once: true });

    const errorElements = [...form.querySelectorAll('[data-field-error]')];
    const clearErrors = () => {
      for (const error of errorElements) {
        error.textContent = '';
        error.hidden = true;
        const name = error.dataset.fieldError;
        const field = name === 'turnstileToken' ? widget : form.elements.namedItem(name ?? '');
        field?.removeAttribute('aria-invalid');
      }
    };
    const showErrors = (fieldErrors) => {
      if (!fieldErrors || typeof fieldErrors !== 'object') return;
      for (const error of errorElements) {
        const name = error.dataset.fieldError;
        const text = name ? fieldErrors[name] : '';
        if (typeof text !== 'string') continue;
        error.textContent = text.slice(0, 240);
        error.hidden = false;
        const field = name === 'turnstileToken' ? widget : form.elements.namedItem(name ?? '');
        field?.setAttribute('aria-invalid', 'true');
      }
    };
    const formValue = (name) => String(new FormData(form).get(name) ?? '').trim();
    const validate = () => {
      const errors = {};
      const name = formValue('name');
      const email = formValue('email');
      const subject = formValue('subject');
      const body = formValue('message');
      if ([...name].length < 2 || [...name].length > 80) errors.name = 'Name must be 2–80 characters.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) errors.email = 'Enter a valid email address.';
      if ([...subject].length < 3 || [...subject].length > 120) errors.subject = 'Subject must be 3–120 characters.';
      if ([...body].length < 20 || [...body].length > 4000) errors.message = 'Message must be 20–4,000 characters.';
      if (!token) errors.turnstileToken = 'Complete the verification challenge.';
      return errors;
    };

    form.addEventListener('input', (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      const name = event.target.getAttribute('name');
      if (name === 'message' && counter instanceof HTMLElement) {
        counter.textContent = `${[...(event.target.value ?? '')].length} / 4000`;
      }
      if (!name) return;
      const error = errorElements.find((item) => item.dataset.fieldError === name);
      if (error) { error.hidden = true; error.textContent = ''; }
      event.target.removeAttribute('aria-invalid');
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearErrors();
      status.textContent = '';
      const errors = validate();
      if (Object.keys(errors).length) {
        showErrors(errors);
        status.textContent = 'Check the highlighted fields.';
        return;
      }
      submit.disabled = true;
      submit.setAttribute('data-submitting', 'true');
      form.setAttribute('aria-busy', 'true');
      if (submitLabel instanceof HTMLElement) submitLabel.textContent = 'Sending securely…';
      status.textContent = 'Verifying and transmitting…';
      const endpoint = form.dataset.endpoint ?? '';
      const payload = {
        name: formValue('name'),
        email: formValue('email'),
        subject: `${formValue('category') || 'General'} — ${formValue('subject')}`,
        message: formValue('message'),
        turnstileToken: token,
        company: formValue('company'),
      };
      try {
        const response = await fetch(endpoint, { method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const result = await response.json();
        if (!response.ok || result.ok !== true) {
          showErrors(result.fieldErrors);
          status.textContent = typeof result.error === 'string' ? result.error.slice(0, 240) : 'Your message could not be sent.';
        } else {
          form.reset();
          if (counter instanceof HTMLElement) counter.textContent = '0 / 4000';
          status.textContent = typeof result.message === 'string' ? result.message : 'Your message has been received.';
          form.setAttribute('data-delivered', 'true');
          if (submitLabel instanceof HTMLElement) submitLabel.textContent = 'Transmission received';
        }
      } catch {
        status.textContent = 'Could not reach the contact service. Please try again.';
      } finally {
        token = '';
        try { if (widgetId !== undefined) window.turnstile?.reset(widgetId); } catch {}
        submit.disabled = false;
        submit.removeAttribute('data-submitting');
        form.removeAttribute('aria-busy');
        if (!form.hasAttribute('data-delivered') && submitLabel instanceof HTMLElement) submitLabel.textContent = 'Send transmission';
      }
    });
  }

  document.addEventListener('astro:before-swap', removeWidget);
  document.addEventListener('astro:page-load', initialize);
  initialize();
})();
