import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({
    reducedMotion: 'reduce',
  });
});

test('displays opening narration', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await expect(page.getByText('안내 방송', { exact: true })).toBeVisible();
});

async function enterRoom(page: Page) {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('다음 장면');
  await click('다음 장면');
  await click('꺼진 창을 올려다본다');
  await click('공동현관으로 들어간다');
  await click('다음 장면');
  await click('잠시 귀를 기울인다');
  await click('204호 열쇠를 돌린다');
  await click('다음 장면');
  await click('창밖을 본다');
  await click('싱크대를 살핀다');
  await click('짐 상자를 뜯는다');
  await click('문자를 확인한다');
}

test('reveals phone messages sequentially', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await enterRoom(page);

  const bubbles = page.locator('.r103-phone-bubble');

  await expect(bubbles).toHaveCount(1);
  await expect(bubbles.nth(0)).toContainText('전 세입자는 언제 나갔나요?');

  await page.keyboard.press('Space');

  await expect(bubbles).toHaveCount(2);
  await expect(bubbles.nth(1)).toContainText('원래 비어 있던 집입니다.');

  await page.keyboard.press('Space');

  await expect(bubbles).toHaveCount(3);
  await expect(bubbles.nth(2)).toContainText('입주 축하드립니다.');
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [320, 568],
    [1024, 768],
    [1366, 768],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const messages = page.locator('.r103-phone-messages');
    expect(await messages.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  }
});

test('completes the cinematic normally', async ({ page }) => {
  await page.goto('/dev/cinematic');

  await page.setViewportSize({ width: 390, height: 844 });
  await enterRoom(page);
  for (let index = 0; index < 4; index++) {
    await page
      .getByRole('button', {
        name: '다음 장면',
        exact: true,
      })
      .click();
  }

  await page
    .getByRole('button', {
      name: '테이블을 살펴본다',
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
