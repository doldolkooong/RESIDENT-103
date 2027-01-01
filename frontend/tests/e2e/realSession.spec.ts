import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../../src/types/game';

async function reachFirstContact(page: Page) {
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
  for (const label of [
    '다음 장면',
    '다음 장면',
    '공동현관으로 들어간다',
    '다음 장면',
    '204호 열쇠를 돌린다',
    '다음 장면',
    '싱크대를 살핀다',
    '짐 상자를 뜯는다',
    '문자를 확인한다',
    '다음 장면',
    '다음 장면',
    '다음 장면',
    '다음 장면',
    '테이블을 살펴본다',
  ])
    await button(label).click();
  await inspect('임대차계약서');
  await button('다음 장면').click();
  await button('다음 장면').click();
  await expect(page.locator('[data-scene-asset="prologue/cg_p02"]')).toBeVisible();
  await button('현관 쪽을 살핀다').click();
  await inspect('임대차계약서');
  await button('204호 현관').click();
  await inspect('205호 우편물');
  await inspect('최초 생활 수칙');
  await button('다음 장면').click();
  await expect(page.locator('[data-frame="P02-knock"]')).toBeVisible();
  await button('다음 장면').click();
  await button('문구멍을 들여다본다').click();
  await button('조금 더 기다린다').click();
  await expect(page.locator('[data-frame="P02-last"]')).toBeVisible();
  await button('다음 장면').click();
  await button('연락 방법을 고른다').click();
  return { button, inspect };
}

test('shows the neighbour at the door only after choosing to open it', async ({ page }) => {
  const { button } = await reachFirstContact(page);
  await button('현관문 열기').click();
  await expect(page.locator('[data-scene-asset="prologue/cg_p03"]')).toBeVisible();
  await button('인사를 듣는다').click();
  await expect(page.getByLabel('대화 입력')).toBeVisible();
});

test('leaves a missed call as a read-only recording', async ({ page }) => {
  const { button } = await reachFirstContact(page);
  await button('연락 종료 후 녹음 확인').click();
  await expect(page.locator('[data-frame="P03-record"]')).toBeVisible();
  await expect(page.locator('[data-scene-asset="prologue/cg_p03"]')).toHaveCount(0);
  await button('녹음을 재생한다').click();
  await expect(button('확인 완료')).toBeVisible();
  await expect(page.getByLabel('대화 입력')).toHaveCount(0);
});

test('streams a reply and restores a save after the first contact', async ({ page }) => {
  const { button, inspect } = await reachFirstContact(page);
  await button('인터폰 확인').click();
  await button('수화기를 귀에 댄다').click();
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
  await button('다음 장면').click();
  await button('게시판에서 물러선다').click();
  await button('204호 현관').click();
  await button('다음 장면').click();
  await expect(page.locator('[data-scene-asset="prologue/cg_p05"]')).toBeVisible();
  await button('인터폰을 확인한다').click();
  await button('계속').click();
  await page.getByRole('button', { name: /CHAPTER 01/ }).click();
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
      await expect(page.locator('.r103-reading-body > p')).toHaveCount(4);
      if (state.evidence.length - previous.evidence.length > 1) {
        await page.getByRole('button', { name: /다음 단서/ }).click();
        await expect(page.locator('.r103-reading-body > p')).toHaveCount(4);
        await expect(page.getByRole('dialog')).toHaveAccessibleName(state.evidence.at(-1)!.title);
      }
      if (id === 'E06') {
        const earlier = previous.evidence.find((item) => item.evidence_id === 'E04')!;
        await button('기록 대조 · ' + earlier.title + ' ↗').click();
        await expect(page.getByRole('dialog')).toHaveAccessibleName(earlier.title);
        await expect(page.locator('.r103-reading-body > p')).toHaveCount(4);
        await expect(page.locator('.r103-evidence-sr-only')).toHaveCount(0);
      }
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
