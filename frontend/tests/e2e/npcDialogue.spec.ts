import { test, expect, type Page } from '@playwright/test';

async function startContact(page: Page, method = '인터폰 확인') {
  await page.emulateMedia({
    reducedMotion: 'reduce',
  });

  await page.goto('/');

  await page
    .getByRole('button', {
      name: '새 게임',
      exact: true,
    })
    .click();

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

  await page
    .getByRole('button', {
      name: '임대차계약서',
      exact: true,
    })
    .click();

  await expect(
    page.getByRole('dialog', {
      name: '임대차계약서',
    }),
  ).toBeVisible();

  await page.keyboard.press('Escape');

  await page
    .getByRole('button', {
      name: '204호 현관',
      exact: true,
    })
    .click();

  await expect(
    page.getByRole('button', {
      name: '인터폰 확인',
      exact: true,
    }),
  ).toHaveCount(0);

  await page
    .getByRole('button', {
      name: '최초 생활 수칙',
      exact: true,
    })
    .click();

  await expect(
    page.getByRole('dialog', {
      name: '최초 생활 수칙',
    }),
  ).toBeVisible();

  await page.keyboard.press('Escape');

  await page
    .getByRole('button', {
      name: method,
      exact: true,
    })
    .click();

  await expect(
    page.getByRole('main', {
      name: 'NPC 대화',
    }),
  ).toBeVisible();
}

async function send(page: Page, text: string) {
  const input = page.getByRole('textbox', {
    name: '대화 입력',
  });

  await input.fill(text);
  await input.press('Enter');

  await expect(input).toHaveValue('');
}

test('supports free NPC dialogue and changing expressions', async ({ page }) => {
  await startContact(page);

  const portrait = page.getByRole('img', {
    name: '한유진',
  });

  await expect(portrait).toHaveAttribute('data-portrait-asset', 'npc/npc04/npc04_neutral');

  await send(page, '누구세요?');

  await expect(portrait).toHaveAttribute('data-portrait-asset', 'npc/npc04/npc04_worry');

  await send(page, '우편물을 찾으세요?');

  await expect(portrait).toHaveAttribute('data-portrait-asset', 'npc/npc04/npc04_neutral');

  await expect(page.locator('.r103-npc-line--player')).toHaveCount(2);

  await expect(page.locator('.r103-npc-line--npc')).toHaveCount(3);
});

test('keeps portrait and dialogue panel aligned', async ({ page }) => {
  await startContact(page);

  const portrait = page.getByRole('img', {
    name: '한유진',
  });

  const panel = page.locator('.r103-npc-panel');

  await expect(portrait).toBeVisible();

  const before = await portrait.boundingBox();
  const panelBounds = await panel.boundingBox();

  expect(before).not.toBeNull();
  expect(panelBounds).not.toBeNull();

  expect(Math.abs(before!.height - panelBounds!.height)).toBeLessThan(2);

  expect(Math.abs(before!.y - panelBounds!.y)).toBeLessThan(2);

  await send(page, '누구세요?');

  await expect(portrait).toHaveAttribute('data-portrait-asset', 'npc/npc04/npc04_worry');

  const after = await portrait.boundingBox();

  expect(after).not.toBeNull();

  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(before![key] - after![key])).toBeLessThan(2);
  }
});

test('restores the dialogue after reloading and allows completion', async ({ page }) => {
  await startContact(page);

  await send(page, '게시판에 대해 알려주세요.');

  await page.reload();

  await expect(page.locator('.r103-npc-line--player')).toHaveCount(1);

  await expect(page.locator('.r103-npc-line--npc')).toHaveCount(2);

  await page
    .getByRole('button', {
      name: '대화 종료',
      exact: true,
    })
    .click();

  await expect(
    page.getByText('103동 · 204호 현관', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('button', {
      name: '인터폰 확인',
      exact: true,
    }),
  ).toHaveCount(0);
});

test('supports direct front-door contact', async ({ page }) => {
  await startContact(page, '현관문 열기');

  await expect(
    page.getByText('205호 입주민', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', {
      name: '대화 입력',
    }),
  ).toBeEnabled();
});

test('supports the read-only recording alternative', async ({ page }) => {
  await startContact(page, '연락 종료 후 녹음 확인');

  await expect(page.getByText('인터폰 녹음 기록')).toBeVisible();

  await expect(page.getByRole('textbox')).toHaveCount(0);

  await page
    .getByRole('button', {
      name: '확인 완료',
      exact: true,
    })
    .click();

  await expect(
    page.getByText('103동 · 204호 현관', {
      exact: true,
    }),
  ).toBeVisible();
});
