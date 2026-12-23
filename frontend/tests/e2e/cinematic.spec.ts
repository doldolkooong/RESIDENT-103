import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({
    reducedMotion: 'reduce',
  });
});

test('displays opening narration', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await expect(page.getByText('안내 방송', { exact: true })).toBeVisible();
});

test('reveals phone messages sequentially', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await page
    .getByRole('button', {
      name: '다음 장면',
      exact: true,
    })
    .click();

  const bubbles = page.locator('.r103-phone-bubble');

  await expect(bubbles).toHaveCount(1);
  await expect(bubbles.nth(0)).toContainText('전 세입자는 언제 나갔나요?');

  await page.keyboard.press('Space');

  await expect(bubbles).toHaveCount(2);
  await expect(bubbles.nth(1)).toContainText('원래 비어 있던 집입니다.');

  await page.keyboard.press('Space');

  await expect(bubbles).toHaveCount(3);
  await expect(bubbles.nth(2)).toContainText('입주 축하드립니다.');
});

test('completes the cinematic normally', async ({ page }) => {
  await page.goto('/dev/cinematic');

  for (let index = 0; index < 3; index++) {
    await page
      .getByRole('button', {
        name: '다음 장면',
        exact: true,
      })
      .click();
  }

  await page
    .getByRole('button', {
      name: '게임 시작',
      exact: true,
    })
    .click();

  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();
});

test('skips the cinematic', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await page
    .getByRole('button', {
      name: '건너뛰기',
      exact: true,
    })
    .click();

  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();
});

test('remembers completion after a page reload', async ({ page }) => {
  await page.goto('/');

  await page
    .getByRole('button', {
      name: '새 게임',
      exact: true,
    })
    .click();

  await page
    .getByLabel('입주민 이름', {
      exact: true,
    })
    .fill('시네마틱 테스트');

  await page
    .getByRole('button', {
      name: '입주 시작',
      exact: true,
    })
    .click();

  await expect(page.getByRole('main', { name: '시네마틱' })).toBeVisible();

  await page
    .getByRole('button', {
      name: '건너뛰기',
      exact: true,
    })
    .click();

  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();

  await page.reload();

  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();

  await expect(page.getByRole('main', { name: '시네마틱' })).toHaveCount(0);
});
