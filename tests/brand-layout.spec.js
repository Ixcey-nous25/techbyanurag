import { expect, test } from '@playwright/test';

const baseUrl = process.env.BRAND_BASE_URL ?? 'http://127.0.0.1:4324';
const viewports = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
const routes = ['/', '/architecture'];

async function getRect(page, selector) {
  return page.locator(selector).evaluate((element) => {
    const { x, y, width, height, top, right, bottom, left } = element.getBoundingClientRect();
    return { x, y, width, height, top, right, bottom, left };
  });
}

function overlaps(left, right) {
  return left.left < right.right && left.right > right.left &&
    left.top < right.bottom && left.bottom > right.top;
}

async function expectActivePillAligned(page) {
  await expect.poll(async () => {
    const geometry = await page.locator('[data-island-links]').evaluate((track) => {
      const active = track.querySelector('a[aria-current="page"]');
      if (!active) return null;
      const trackRect = track.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const pill = getComputedStyle(track, '::before');
      return {
        leftError: Math.abs(
          trackRect.left + track.clientLeft + Number.parseFloat(pill.left) - activeRect.left,
        ),
        widthError: Math.abs(Number.parseFloat(pill.width) - activeRect.width),
      };
    });
    return geometry && geometry.leftError <= 2 && geometry.widthError <= 2;
  }).toBe(true);
  const geometry = await page.locator('[data-island-links]').evaluate((track) => {
    const active = track.querySelector('a[aria-current="page"]');
    if (!active) return null;
    const trackRect = track.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const pill = getComputedStyle(track, '::before');
    return {
      leftError: Math.abs(
        trackRect.left + track.clientLeft + Number.parseFloat(pill.left) - activeRect.left,
      ),
      widthError: Math.abs(Number.parseFloat(pill.width) - activeRect.width),
    };
  });
  expect(geometry).not.toBeNull();
  expect(geometry.leftError).toBeLessThanOrEqual(2);
  expect(geometry.widthError).toBeLessThanOrEqual(2);
}

for (const viewport of viewports) {
  for (const route of routes) {
    test(`${viewport.width}x${viewport.height} ${route} brand and layout`, async ({ browser }) => {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));

      await page.goto(new URL(route, baseUrl).href, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700);

      const brand = page.locator('[data-brand-signature]');
      const island = page.locator('[data-dynamic-island]');
      const visitor = page.locator('[data-visitor-counter]');
      await expect(island).toHaveAttribute('data-portal-navigation-ready', 'true');
      await page.evaluate(() => document.fonts.ready);
      await expect(brand).toHaveAttribute('aria-label', 'Anurag.Network — Home');
      await expect(island.locator('.brand-signature')).toHaveCount(0);
      await expect(visitor.locator('.visitor-counter-total-label')).toBeVisible();
      await expect(visitor.locator('.visitor-counter-total-label')).toHaveText('visitors');

      const overflow = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      const brandRect = await getRect(page, '[data-brand-signature]');
      const visitorRect = await getRect(page, '[data-visitor-counter]');
      const heroRect = await getRect(page, 'main h1');
      expect(overlaps(visitorRect, heroRect)).toBe(false);
      expect(overlaps(brandRect, heroRect)).toBe(false);
      const actions = await Promise.all([
        getRect(page, '[data-palette-open]'),
        getRect(page, '[data-island-toggle]'),
      ]);
      for (const action of actions) {
        if (action.width && action.height) expect(overlaps(brandRect, action)).toBe(false);
      }

      if (viewport.width >= 1280) {
        const islandRect = await getRect(page, '[data-dynamic-island]');
        expect(brandRect.left).toBeLessThan(islandRect.left);
        expect(brandRect.right).toBeLessThan(islandRect.left);
        expect(Math.abs((islandRect.left + islandRect.right) / 2 - viewport.width / 2)).toBeLessThanOrEqual(1);
        expect(visitorRect.left).toBeGreaterThan(islandRect.right);
        expect(overlaps(brandRect, islandRect)).toBe(false);
        expect(overlaps(islandRect, visitorRect)).toBe(false);
        expect(overlaps(brandRect, visitorRect)).toBe(false);
        for (const rect of [brandRect, islandRect, visitorRect]) {
          expect(overlaps(rect, heroRect)).toBe(false);
        }
        const centers = [
          brandRect.top + brandRect.height / 2,
          islandRect.top + islandRect.height / 2,
          visitorRect.top + visitorRect.height / 2,
        ];
        expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(3);
        await expectActivePillAligned(page);
      }

      if (route === '/architecture') {
        const mainHub = await getRect(page, '[data-portal-card="home"]');
        const visualizations = await getRect(page, '[data-portal-card="visualizations"]');
        const notes = await getRect(page, '[data-portal-card="notes"]');
        if (viewport.width >= 768) {
          expect(Math.abs(mainHub.top - visualizations.top)).toBeLessThanOrEqual(2);
          expect(Math.abs(notes.left - mainHub.left)).toBeLessThanOrEqual(2);
          expect(Math.abs(notes.right - visualizations.right)).toBeLessThanOrEqual(2);
          expect(notes.top).toBeGreaterThanOrEqual(Math.max(mainHub.bottom, visualizations.bottom));
        } else {
          expect(notes.top).toBeGreaterThan(mainHub.bottom);
          expect(notes.top).toBeGreaterThan(visualizations.bottom);
        }
      }

      expect(errors).toEqual([]);
      await context.close();
    });
  }
}

test('active pill recalculates after fonts, resize, and Astro page-load', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(new URL('/', baseUrl).href, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-dynamic-island]')).toHaveAttribute('data-portal-navigation-ready', 'true');
  await page.evaluate(() => document.fonts.ready);
  await expectActivePillAligned(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expectActivePillAligned(page);
  await page.evaluate(() => {
    history.pushState({}, '', '/architecture');
    document.dispatchEvent(new Event('astro:page-load'));
  });
  await expect(page.locator('[data-island-links] [data-nav-key="architecture"]')).toHaveAttribute('aria-current', 'page');
  await expectActivePillAligned(page);

  await page.evaluate(() => {
    history.pushState({}, '', '/');
    document.dispatchEvent(new Event('astro:page-load'));
  });
  await expect(page.locator('[data-island-links] [data-nav-key="home"]')).toHaveAttribute('aria-current', 'page');
  await expectActivePillAligned(page);
  await page.close();
});

test('mobile menu backdrop covers the brand and visitor layer', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(new URL('/', baseUrl).href, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-island-toggle]').click();

  const layers = await page.evaluate(() => ({
    brand: Number.parseInt(getComputedStyle(document.querySelector('[data-brand-signature]')).zIndex, 10),
    island: Number.parseInt(getComputedStyle(document.querySelector('[data-dynamic-island]')).zIndex, 10),
    visitor: Number.parseInt(getComputedStyle(document.querySelector('[data-visitor-counter]')).zIndex, 10),
    overlay: Number.parseInt(getComputedStyle(document.querySelector('[data-overlay-root]')).zIndex, 10),
    blur: getComputedStyle(document.querySelector('.nav-overlay-backdrop')).backdropFilter,
  }));
  expect(layers.overlay).toBeGreaterThan(layers.brand);
  expect(layers.overlay).toBeGreaterThan(layers.island);
  expect(layers.overlay).toBeGreaterThan(layers.visitor);
  expect(layers.blur).toContain('blur(18px)');
  await page.close();
});

test('command palette and welcome modal open above the floating brand', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(new URL('/', baseUrl).href, { waitUntil: 'domcontentloaded' });

  const palette = page.locator('[data-command-palette]');
  await page.locator('[data-palette-open]').click();
  await expect(palette).toBeVisible();
  expect(await palette.evaluate((dialog) => dialog.matches(':modal'))).toBe(true);
  expect(await palette.evaluate((dialog) => getComputedStyle(dialog, '::backdrop').backdropFilter)).toContain('blur(18px)');
  await palette.locator('[data-palette-close]').click();

  const welcome = await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.className = 'floating-cta';
    dialog.setAttribute('aria-label', 'Welcome modal layering test');
    document.body.append(dialog);
    dialog.showModal();
    return dialog.className;
  });
  const welcomeModal = page.locator(`dialog.${welcome}`);
  expect(await welcomeModal.evaluate((dialog) => dialog.matches(':modal'))).toBe(true);
  expect(await welcomeModal.evaluate((dialog) => getComputedStyle(dialog).backdropFilter)).toContain('blur(22px)');
  await welcomeModal.evaluate((dialog) => {
    if (!(dialog instanceof HTMLDialogElement)) throw new Error('Welcome modal is missing.');
    dialog.close();
  });
  await page.close();
});
