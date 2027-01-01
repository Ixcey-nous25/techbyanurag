import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

class Element {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.attributes = new Map();
    this.isConnected = true;
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  focus() {}
}

class Form extends Element {
  constructor(fields, errors, button) {
    super({ endpoint: 'https://contact.example.test/submit' });
    this.fields = fields;
    this.errors = errors;
    this.button = button;
    this.listeners = new Map();
    this.elements = { namedItem: (name) => fields[name] ?? null };
  }

  querySelector(selector) {
    return selector === 'button[type="submit"]' ? this.button : null;
  }

  querySelectorAll(selector) {
    return selector === '[data-field-error]' ? this.errors : [];
  }

  addEventListener(name, callback) {
    this.listeners.set(name, callback);
  }

  reset() {
    for (const field of Object.values(this.fields)) field.value = '';
  }
}

class FormDataStub {
  constructor(form) {
    this.form = form;
  }

  get(name) {
    return this.form.fields[name]?.value ?? '';
  }
}

test('resets consumed tokens after a failed submit and requires a fresh token for retry', async () => {
  const fields = Object.fromEntries(
    Object.entries({
      name: 'Test Sender',
      email: 'person@example.test',
      subject: 'A project question',
      message: 'I would like to discuss a security research collaboration.',
      company: '',
    }).map(([name, value]) => [name, Object.assign(new Element(), { value, getAttribute: () => name })]),
  );
  const errors = ['name', 'email', 'subject', 'message', 'turnstileToken'].map(
    (field) => new Element({ fieldError: field }),
  );
  const button = Object.assign(new Element(), { disabled: false });
  const form = new Form(fields, errors, button);
  const status = new Element();
  const widget = new Element({ sitekey: 'site-key', action: 'contact' });
  const elements = {
    '#contact-form': form,
    '#contact-form-status': status,
    '#contact-turnstile': widget,
  };
  const documentListeners = new Map();
  const document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      return elements[selector] ?? null;
    },
    addEventListener(name, callback) {
      documentListeners.set(name, callback);
    },
  };
  const rendered = [];
  const resets = [];
  const removed = [];
  const submissions = [];
  const responses = [
    { ok: false, json: async () => ({ error: 'Verification failed.', fieldErrors: { turnstileToken: 'Try again.' } }) },
    { ok: true, json: async () => ({ ok: true, message: 'Received.' }) },
  ];
  const window = {
    turnstile: {
      render(element, options) {
        rendered.push({ element, options });
        return 'widget-1';
      },
      reset(id) {
        resets.push(id);
      },
      remove(id) {
        removed.push(id);
      },
    },
  };
  const source = await readFile(new URL('./contact-form.js', import.meta.url), 'utf8');

  runInNewContext(source, {
    document,
    window,
    HTMLElement: Element,
    HTMLFormElement: Form,
    HTMLButtonElement: Element,
    FormData: FormDataStub,
    URL,
    fetch: async (_url, init) => {
      submissions.push(JSON.parse(init.body));
      return responses.shift();
    },
  });

  assert.equal(rendered.length, 1);
  rendered[0].options.callback('single-use-token');
  const submit = form.listeners.get('submit');
  const event = { preventDefault() {} };

  await submit(event);
  assert.equal(submissions[0].turnstileToken, 'single-use-token');
  assert.deepEqual(resets, ['widget-1']);

  await submit(event);
  assert.equal(submissions.length, 1);
  assert.equal(status.textContent, 'Check the highlighted fields.');

  rendered[0].options.callback('fresh-token');
  await submit(event);
  assert.equal(submissions[1].turnstileToken, 'fresh-token');
  assert.deepEqual(resets, ['widget-1', 'widget-1']);
  assert.equal(status.textContent, 'Received.');

  documentListeners.get('astro:before-swap')();
  assert.deepEqual(removed, ['widget-1']);

  const nextFields = Object.fromEntries(
    Object.entries({
      name: 'Another Sender',
      email: 'another@example.test',
      subject: 'Another question',
      message: 'I would like to ask another question about the site.',
      company: '',
    }).map(([name, value]) => [name, Object.assign(new Element(), { value, getAttribute: () => name })]),
  );
  const nextForm = new Form(
    nextFields,
    ['name', 'email', 'subject', 'message', 'turnstileToken'].map(
      (field) => new Element({ fieldError: field }),
    ),
    Object.assign(new Element(), { disabled: false }),
  );
  const nextWidget = new Element({ sitekey: 'site-key', action: 'contact' });
  elements['#contact-form'] = nextForm;
  elements['#contact-form-status'] = new Element();
  elements['#contact-turnstile'] = nextWidget;
  documentListeners.get('astro:page-load')();
  assert.equal(rendered.length, 2);
  assert.equal(rendered[1].element, nextWidget);
});
