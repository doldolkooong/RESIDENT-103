import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/ui');
});

test('renders the design system page', async ({ page }) => {
  await expect(
    page.getByRole('heading', {
      name: '입주민 여러분께 안내드립니다',
    }),
  ).toBeVisible();
});

test('accepts player alias input', async ({ page }) => {
  const input = page.getByLabel('입주민 이름', {
    exact: true,
  });

  await input.fill('테스트 입주민');

  await expect(input).toHaveValue('테스트 입주민');
});

test('opens and closes a modal', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '모달 열기',
    })
    .click();

  const dialog = page.getByRole('dialog');

  await expect(dialog).toBeVisible();

  await dialog
    .getByRole('button', {
      name: '취소',
    })
    .click();

  await expect(dialog).not.toBeVisible();
});

test('closes the modal with Escape and restores focus', async ({ page }) => {
  const trigger = page.getByRole('button', {
    name: '모달 열기',
  });

  await trigger.click();

  await expect(page.getByRole('dialog')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).not.toBeVisible();

  await expect(trigger).toBeFocused();
});

test('shows the tooltip on hover', async ({ page }) => {
  await page
    .getByRole('button', {
      name: '관계도 [R]',
      exact: true,
    })
    .hover();

  await expect(page.getByRole('tooltip')).toBeVisible();
});

test('keeps disabled buttons inactive', async ({ page }) => {
  await expect(
    page.getByRole('button', {
      name: '접근 불가',
    }),
  ).toBeDisabled();

  await expect(
    page.getByRole('button', {
      name: '저장 중',
    }),
  ).toBeDisabled();
});
