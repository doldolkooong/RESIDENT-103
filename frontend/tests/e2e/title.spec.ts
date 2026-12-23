import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/title');
});

test('renders the title and main menu', async ({ page }) => {
  await expect(
    page.getByRole('heading', {
      name: /입주민 여러분께 안내드립니다/,
    }),
  ).toBeVisible();

  for (const name of ['새 게임', '이어하기', '설정']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
});

test('creates a new game session', async ({ page }) => {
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
    .fill('테스트 입주민');

  await page
    .getByRole('button', {
      name: '입주 시작',
    })
    .click();

  await expect(page).toHaveURL(/\/game\/[a-f0-9-]+$/);

  // Complete opening cinematic
  await page
    .getByRole('button', {
      name: '건너뛰기',
      exact: true,
    })
    .click();

  await expect(page.getByRole('heading', { name: '프롤로그' })).toBeVisible();

  await expect(page.getByText('20:00', { exact: true })).toBeVisible();
});

test('shows an empty save list', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '이어하기',
      exact: true,
    })
    .click();

  await expect(page.getByText('저장된 입주 기록이 없습니다.')).toBeVisible();
});

test('resumes a previously created session', async ({ page }) => {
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
    .fill('저장 테스트');

  await page
    .getByRole('button', {
      name: '입주 시작',
    })
    .click();

  await expect(page).toHaveURL(/\/game\/[a-f0-9-]+$/);

  // Complete opening cinematic
  await page
    .getByRole('button', {
      name: '건너뛰기',
      exact: true,
    })
    .click();

  const sessionUrl = page.url();

  await page.goto('/title');

  await page
    .getByRole('button', {
      name: '이어하기',
      exact: true,
    })
    .click();

  await page
    .getByRole('button', {
      name: /저장 테스트/,
    })
    .click();

  await expect(page).toHaveURL(sessionUrl);
});

test('opens the settings menu', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '설정',
      exact: true,
    })
    .click();

  await expect(page.getByRole('dialog', { name: '게임 설정' })).toBeVisible();
});

test('opens title from root route', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', {
      name: /입주민 여러분께 안내드립니다/,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('button', {
      name: '새 게임',
      exact: true,
    }),
  ).toBeVisible();
});
