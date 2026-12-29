import { expect, test } from '@playwright/test';
import type { GameState } from '../../src/types/game';

test('streams a reply and restores a save after the first contact', async ({ page }) => {
  test.setTimeout(90000);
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
  await button('조사 노트').click();
  await button('대화 기록').click();
  await expect(page.getByText('이 우편물 맞아요?')).toBeVisible();
  await button('내 메모').click();
  await page.getByLabel('메모 내용').fill('우편물의 수취인 확인');
  await button('메모 저장').click();
  await expect(page.getByRole('article').getByText('우편물의 수취인 확인')).toBeVisible();
  await page.keyboard.press('Escape');
  await button('관계도').click();
  await page.getByRole('combobox', { name: '대상' }).selectOption({ label: '205호 우편물' });
  await page.getByLabel('관계 이름').fill('수취인');
  await page.getByLabel('연결 메모').fill('직접 확인 필요');
  await button('연결 저장').click();
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.reload();
  await button('관계도').click();
  await page.getByRole('combobox', { name: '저장한 연결' }).selectOption({ label: '수취인' });
  await expect(page.getByLabel('연결 메모')).toHaveValue('직접 확인 필요');
  await page.keyboard.press('Escape');
  await button('조사 노트').click();
  await button('내 메모').click();
  await expect(page.getByRole('article').getByText('우편물의 수취인 확인')).toBeVisible();
  await page.keyboard.press('Escape');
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

test('plays a complete route using the available scene controls', async ({ page }) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const sessions = page.waitForResponse((response) => response.url().endsWith('/v1/sessions'));
  await page.goto('/');
  await sessions;
  await button('새 게임').click();
  const created = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith('/v1/sessions'),
  );
  await button('입주 시작').click();
  let state: GameState = (await (await created).json()).data;
  await button('건너뛰기').click();

  async function step(id: string) {
    const target = id === 'ok' ? state.pending_events[0]?.event_id : id;
    const action = state.available_actions.find((item) => item.target_id === target);
    if (!action) throw new Error('Unavailable action ' + id);
    const updated = page.waitForResponse((response) => response.url().endsWith('/actions'));
    const label =
      id === 'ok' && state.pending_events[0]?.type === 'dialogue_started'
        ? '대화 종료'
        : action.label;
    await button(label).click();
    if (id === 'S14C' || id === 'F04') await button('선택 확정').click();
    const result = await updated;
    expect(result.status()).toBe(200);
    const previous = state;
    state = (await result.json()).data.state;
    if (state.evidence.length > previous.evidence.length) {
      await button('증거 닫기').click();
    }
  }

  const route = [
    'E01 L02 E03 E02 first_contact_intercom ok L03 E04 E06 L02 ok S11 L03 E07',
    'S14C advance L07 C21 C22 C23 ok L03 L08 C24 L03 S29 advance',
    'L05 NPC02 ok C31 C32 L03 L08 C33 L11 C34 C35 C36 L08 L03 E20',
    'L09 L12 L10 S39 advance L12 L09 L03 S45 L02 S41 L03 L09 L12 L10 S42 recontact ok',
    'advance L12',
  ];
  for (const id of route.join(' ').split(' ')) {
    await test.step(id, () => step(id));
  }
  await button('일시정지').click();
  await button('현재 진행 저장').click();
  await expect(page.getByRole('button', { name: /불러오기/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await step('F04');
  await expect(page.getByRole('heading', { name: state.ending!.title })).toBeVisible();
  await button('다음 장면').click();
  await button('다음 장면').click();
  await expect(page.locator('[data-scene-asset="ending/end02_final"]')).toBeVisible();
  await button('이전 기록 불러오기').click();
  const restored = page.waitForResponse((response) => response.url().endsWith('/restore'));
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /불러오기/ })
    .click();
  state = (await (await restored).json()).data;
  expect(state.status).toBe('active');
  await step('F04');
  await button('다음 장면').click();
  await button('다음 장면').click();
  await page.getByRole('link', { name: '타이틀로 돌아가기' }).click();
  await expect(button('이어하기')).toBeVisible();
});
