import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

test('uses the map, settings and investigation records on a portrait screen', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });

  await page.goto('/');
  await button('설정').tap();
  await button('즉시 표시').tap();
  await page.getByRole('switch', { name: '대화 및 자막 크게 보기' }).tap();
  await page.reload();
  await button('설정').tap();
  await expect(button('즉시 표시')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('switch', { name: '대화 및 자막 크게 보기' })).toBeChecked();
  await button('닫기').tap();
  await button('새 게임').tap();
  await button('입주 시작').tap();
  await button('건너뛰기').tap();
  await button('임대차계약서').tap();
  await button('증거 닫기').tap();
  await button('지도').tap();
  await page.getByRole('dialog').getByRole('button', { name: '204호 현관' }).tap();
  await button('최초 생활 수칙').tap();
  await button('증거 닫기').tap();
  await button('인터폰 확인').tap();
  await page.getByLabel('대화 입력').fill('누구세요?');
  await button('메시지 전송').tap();
  await expect(page.locator('.r103-npc-line--npc')).toHaveCount(2);
  await button('대화 종료').tap();
  await button('조사 노트').tap();
  await button('대화 기록').tap();
  await expect(page.getByText('누구세요?')).toBeVisible();
  await button('닫기').tap();
  await button('관계도').tap();
  await expect(page.getByLabel('관계 이름')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveJSProperty('scrollLeft', 0);
});
