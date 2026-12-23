import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/game-layout');
});

test('renders chapter, time and location HUD', async ({ page }) => {
  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();

  await expect(page.getByText('20:00', { exact: true })).toBeVisible();

  await expect(page.getByText('103동 · 204호 거실')).toBeVisible();
});

test('loads the actual background asset', async ({ page }) => {
  const image = page.locator('[data-scene-asset="bg/l01_normal"]');

  await expect(image).toBeVisible();

  expect(
    await image.evaluate(
      (element: HTMLImageElement) => element.complete && element.naturalWidth > 0,
    ),
  ).toBe(true);
});

test('changes scene and location', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '204호 현관',
      exact: true,
    })
    .click();

  await expect(page.locator('[data-scene-asset="bg/l02_normal"]')).toBeVisible();

  await expect(page.getByText('103동 · 204호 현관')).toBeVisible();
});

test('opens the investigation board with R', async ({ page }) => {
  await page.keyboard.press('r');

  await expect(page.getByRole('dialog', { name: '인물 관계도' })).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('opens the notebook from the HUD', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '조사 노트',
      exact: true,
    })
    .click();

  await expect(page.getByRole('dialog', { name: '조사 노트' })).toBeVisible();
});

test('opens the apartment map with M', async ({ page }) => {
  await page.keyboard.press('m');

  await expect(page.getByRole('dialog', { name: '아파트 지도' })).toBeVisible();
});

test('opens the pause menu with Escape', async ({ page }) => {
  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog', { name: '일시정지' })).toBeVisible();
});

test('keeps a 16:9 stage on different resolutions', async ({ page }) => {
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);

    const stage = await page.locator('.r103-game-stage').boundingBox();

    expect(stage).not.toBeNull();

    if (!stage) throw new Error('Stage not found');

    expect(stage.width / stage.height).toBeCloseTo(16 / 9, 2);

    expect(stage.width).toBeLessThanOrEqual(viewport.width + 1);

    expect(stage.height).toBeLessThanOrEqual(viewport.height + 1);
  }
});

test('displays movement labels without hovering', async ({ page }) => {
  await page.mouse.move(0, 0);

  const hotspot = page.getByRole('button', {
    name: '204호 현관',
    exact: true,
  });

  const label = hotspot.locator('.r103-hotspot-label');

  await expect(label).toBeVisible();
  await expect(label).toHaveCSS('opacity', '1');
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.6)');
});
