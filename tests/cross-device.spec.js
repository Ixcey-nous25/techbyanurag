import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'mobile-360', width: 360, height: 800, touch: true },
  { name: 'mobile-390', width: 390, height: 844, touch: true },
  { name: 'tablet-portrait', width: 768, height: 1024, touch: true },
  { name: 'tablet-landscape', width: 1024, height: 768, touch: true },
  { name: 'laptop', width: 1280, height: 800, touch: false },
  { name: 'desktop', width: 1440, height: 900, touch: false },
];

for (const viewport of viewports) {
  test(`${viewport.name}: navigation across all repos`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: viewport.touch,
      isMobile: viewport.touch,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    for (const url of ['http://127.0.0.1:4321/', 'http://127.0.0.1:4322/', 'http://127.0.0.1:4323/']) {
      await page.goto(url, { waitUntil: 'networkidle' });
      await expect(page.locator('[data-dynamic-island]')).toBeVisible();
      const unsafeExternalLinks = await page.locator('a[href]').evaluateAll((anchors) => anchors.filter((anchor) => {
        const destination = new URL(anchor.href, window.location.href);
        return ['http:', 'https:'].includes(destination.protocol) && destination.origin !== window.location.origin &&
          (anchor.target !== '_blank' || !anchor.rel.split(/\s+/).includes('noopener') || !anchor.rel.split(/\s+/).includes('noreferrer'));
      }).map((anchor) => anchor.href));
      expect(unsafeExternalLinks).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      if (viewport.width > 1100) {
        await page.evaluate(() => document.fonts.ready);
        const pillGeometry = await page.evaluate(() => {
          const track = document.querySelector('[data-island-links]');
          const active = track?.querySelector('[aria-current="page"]');
          if (!track || !active) return null;
          const trackRect = track.getBoundingClientRect();
          const activeRect = active.getBoundingClientRect();
          const pill = getComputedStyle(track, '::before');
          const actualLeft = trackRect.left + track.clientLeft + Number.parseFloat(pill.left);
          return {
            leftError: Math.abs(actualLeft - activeRect.left),
            widthError: Math.abs(Number.parseFloat(pill.width) - activeRect.width),
          };
        });
        expect(pillGeometry).not.toBeNull();
        expect(pillGeometry.leftError).toBeLessThanOrEqual(2);
        expect(pillGeometry.widthError).toBeLessThanOrEqual(2);
      }
      if (viewport.width <= 1100) {
        const toggle = page.locator('[data-island-toggle]');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('[data-overlay-root]')).toBeVisible();
        await expect(page.locator('.nav-sheet-link').first()).toBeVisible();
        expect(await page.locator('.nav-sheet-link').first().evaluate((link) => link.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
        await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
        await expect(page.locator('[data-island-links]')).toBeHidden();
        await page.locator('.nav-sheet-close').click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await page.locator('.nav-overlay-backdrop').click({ position: { x: 4, y: 4 } });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      }

      await page.locator('[data-palette-open]').click();
      await expect(page.locator('[data-command-palette]')).toBeVisible();
      const unsafeSearchLinks = await page.locator('[data-command-results] a[href]').evaluateAll((anchors) => anchors.filter((anchor) => {
        const destination = new URL(anchor.href, window.location.href);
        return destination.origin !== window.location.origin &&
          (anchor.target !== '_blank' || !anchor.rel.split(/\s+/).includes('noopener') || !anchor.rel.split(/\s+/).includes('noreferrer'));
      }).map((anchor) => anchor.href));
      expect(unsafeSearchLinks).toEqual([]);
      expect(await page.locator('[data-command-palette]').evaluate((dialog) => getComputedStyle(dialog, '::backdrop').backdropFilter)).toContain('blur(18px)');
      await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
      if (viewport.width <= 1100) {
        await page.locator('[data-command-palette]').locator('[data-palette-close]').click();
        await page.locator('[data-island-toggle]').click();
        await page.keyboard.press('Control+k');
        await expect(page.locator('[data-overlay-root]')).toBeHidden();
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-command-palette]')).toBeHidden();
      await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
    }
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('notes search and PDF dual active state', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'networkidle' });
  await page.locator('[data-note-search]').fill('xss');
  await page.waitForTimeout(250);
  await expect(page).toHaveURL(/q=xss/);
  await page.locator('[data-note-console] [data-note-difficulty="beginner"]').click();
  await expect(page).toHaveURL(/difficulty=beginner/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-note-search]')).toHaveValue('xss');
  await expect(page.locator('[data-note-console] [data-note-difficulty="beginner"]')).toHaveAttribute('aria-pressed', 'true');

  await page.goto('http://127.0.0.1:4322/pdfs/', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-island-links] [data-nav-key="pdfs"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-island-links] [data-nav-key="notes"]')).toHaveAttribute('data-parent-active', 'true');
  await page.locator('[data-island-toggle]').click();
  await expect(page.locator('.nav-sheet-link[data-nav-key="pdfs"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.nav-sheet-link[data-nav-key="notes"]')).toHaveAttribute('data-parent-active', 'true');
  await context.close();
});
