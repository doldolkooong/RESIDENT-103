import { expect, test } from '@playwright/test';

test('application starts successfully', async ({ page }) => {
  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  await expect(page.locator('#root')).not.toBeEmpty();
});

test('asset manifest contains 120 images', async ({ request }) => {
  const response = await request.get('/assets/manifest.json');

  expect(response.ok()).toBe(true);

  const manifest = await response.json();

  expect(manifest.project).toBe('RESIDENT-103');
  expect(manifest.assets).toHaveLength(120);
});

test('game background decodes successfully', async ({ page }) => {
  await page.goto('/');

  const loaded = await page.evaluate(async () => {
    const image = new Image();
    image.src = '/assets/bg/l01_normal.webp';

    await image.decode();

    return image.complete && image.naturalWidth > 0;
  });

  expect(loaded).toBe(true);
});

test('fallback image is available', async ({ request }) => {
  const response = await request.get('/assets/ui/fallback.svg');

  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
});
