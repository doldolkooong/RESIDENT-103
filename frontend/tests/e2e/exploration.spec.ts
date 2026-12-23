import { test, expect, type Page } from '@playwright/test';

async function startGame(page: Page) {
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
    .fill('공간 탐색 테스트');

  await page
    .getByRole('button', {
      name: '입주 시작',
      exact: true,
    })
    .click();

  await page
    .getByRole('button', {
      name: '건너뛰기',
      exact: true,
    })
    .click();

  await expect(
    page.getByText('103동 · 204호 거실', {
      exact: true,
    }),
  ).toBeVisible();
}

async function moveTo(page: Page, name: string) {
  await page
    .getByRole('button', {
      name,
      exact: true,
    })
    .click();

  await expect(
    page.getByText(`103동 · ${name}`, {
      exact: true,
    }),
  ).toBeVisible();
}

test('moves between actual game locations', async ({ page }) => {
  await startGame(page);

  await expect(
    page.getByRole('button', {
      name: '2층 복도·게시판',
      exact: true,
    }),
  ).toHaveCount(0);

  await moveTo(page, '204호 현관');
  await moveTo(page, '2층 복도·게시판');
  await moveTo(page, '204호 현관');
  await moveTo(page, '204호 거실');
});

test('preserves the current location after reload', async ({ page }) => {
  await startGame(page);

  await moveTo(page, '204호 현관');
  await moveTo(page, '2층 복도·게시판');

  await page.reload();

  await expect(
    page.getByText('103동 · 2층 복도·게시판', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page.locator('[data-scene-asset="bg/l03_normal"]')).toBeVisible();

  await moveTo(page, '204호 현관');
});
