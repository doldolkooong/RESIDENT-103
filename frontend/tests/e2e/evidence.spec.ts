import { test, expect, type Page } from '@playwright/test';

const PLAYER_ALIAS = '증거 테스트 입주민';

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
    .fill(PLAYER_ALIAS);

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

async function inspect(page: Page, title: string) {
  await page
    .getByRole('button', {
      name: title,
      exact: true,
    })
    .click();

  const dialog = page.getByRole('dialog', {
    name: title,
    exact: true,
  });

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByRole('img', {
      name: title,
      exact: true,
    }),
  ).toBeVisible();

  return dialog;
}

async function closeEvidence(page: Page) {
  await page.keyboard.press('Escape');

  await expect(page.locator('.r103-evidence-dialog')).toHaveCount(0);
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

test('collects evidence and preserves the acquired alias', async ({ page }) => {
  await startGame(page);

  const dialog = await inspect(page, '임대차계약서');

  await expect(dialog.locator('.r103-evidence-overlay text')).toHaveText(PLAYER_ALIAS);

  await expect(dialog.locator('.r103-evidence-sr-only')).toHaveText(
    '새로운 증거가 조사 기록에 등록되었습니다.',
  );

  await closeEvidence(page);

  const reopened = await inspect(page, '임대차계약서');

  await expect(reopened.locator('.r103-evidence-sr-only')).toHaveCount(0);

  await expect(reopened.locator('.r103-evidence-overlay text')).toHaveText(PLAYER_ALIAS);
});

test('enforces evidence requirements and collects CH00 evidence', async ({ page }) => {
  await startGame(page);

  await moveTo(page, '204호 현관');

  await expect(
    page.getByRole('button', {
      name: '최초 생활 수칙',
      exact: true,
    }),
  ).toHaveCount(0);

  await moveTo(page, '204호 거실');

  await inspect(page, '임대차계약서');
  await closeEvidence(page);

  await moveTo(page, '204호 현관');

  await inspect(page, '최초 생활 수칙');
  await closeEvidence(page);

  await inspect(page, '205호 우편물');
  await closeEvidence(page);

  await moveTo(page, '2층 복도·게시판');

  const roster = await inspect(page, '최초 입주민 명단');

  await expect(roster.locator('.r103-evidence-overlay text')).toHaveText(PLAYER_ALIAS);

  await closeEvidence(page);

  await inspect(page, '205호 표찰 기록');
  await closeEvidence(page);
});

test('zooms the evidence image and closes by clicking outside', async ({ page }) => {
  await startGame(page);

  const dialog = await inspect(page, '임대차계약서');
  const image = dialog.locator('.r103-evidence-image');

  await expect(image).toBeVisible();

  await image.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
  });
  const initial = await image.boundingBox();

  expect(initial).not.toBeNull();

  await image.hover();
  await page.mouse.wheel(0, -120);

  await expect
    .poll(async () => {
      return (await image.boundingBox())?.width ?? 0;
    })
    .toBeGreaterThan(initial!.width);

  await page.keyboard.press('0');

  await expect
    .poll(async () => {
      const width = (await image.boundingBox())?.width ?? 0;
      return Math.abs(width - initial!.width);
    })
    .toBeLessThan(2);

  await dialog.locator('.r103-evidence-viewport').click({
    position: { x: 5, y: 5 },
  });

  await expect(dialog).toHaveCount(0);
});

test('preserves collected evidence after reloading the session', async ({ page }) => {
  await startGame(page);

  await inspect(page, '임대차계약서');
  await closeEvidence(page);

  await page.reload();

  const dialog = await inspect(page, '임대차계약서');

  await expect(dialog.locator('.r103-evidence-overlay text')).toHaveText(PLAYER_ALIAS);

  await expect(dialog.locator('.r103-evidence-sr-only')).toHaveCount(0);
});
