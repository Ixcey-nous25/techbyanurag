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
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      if (viewport.width < 768) {
        const toggle = page.locator('[data-island-toggle]');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('[data-island-links]')).toBeVisible();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      }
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
  await expect(page.locator('[data-nav-key="pdfs"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-nav-key="notes"]')).toHaveAttribute('data-parent-active', 'true');
  await context.close();
});
