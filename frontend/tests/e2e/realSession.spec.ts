import { expect, test } from '@playwright/test';

test('streams a reply and restores a save after the first contact', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const inspect = async (name: string) => {
    await button(name).click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await page.keyboard.press('Escape');
  };

  const sessions = page.waitForResponse((response) => response.url().endsWith('/v1/sessions'));
  await page.goto('/');
  await sessions;
  await button('새 게임').click();
  await button('입주 시작').click();
  await button('건너뛰기').click();
  await inspect('임대차계약서');
  await button('204호 현관').click();
  await inspect('205호 우편물');
  await inspect('최초 생활 수칙');
  await button('인터폰 확인').click();
  await page.getByLabel('증거 제시').selectOption('E03');
  const stream = page.waitForResponse((response) => response.url().endsWith('/dialogues/stream'));
  await page.getByLabel('대화 입력').fill('이 우편물 맞아요?');
  await button('메시지 전송').click();
  expect((await stream).status()).toBe(200);
  await expect(page.locator('.r103-npc-line--npc')).toHaveCount(2);
  await page.reload();
  await expect(page.getByText('이 우편물 맞아요?')).toBeVisible();
  await button('대화 종료').click();
  await button('공동 복도·게시판').click();
  await inspect('최초 입주민 명단');
  await button('204호 현관').click();
  await button('계속').click();
  await button('일시정지').click();
  await button('현재 진행 저장').click();
  await expect(page.getByRole('button', { name: /불러오기/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await button('인터폰에 남은 부탁 듣기').click();
  await expect(page.getByRole('dialog', { name: '한유진의 최초 증언' })).toBeVisible();
  await page.keyboard.press('Escape');
  await button('일시정지').click();
  await page.getByRole('button', { name: /불러오기/ }).click();
  await expect(button('인터폰에 남은 부탁 듣기')).toBeVisible();
});
