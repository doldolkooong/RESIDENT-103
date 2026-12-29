import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

import { ApartmentMap } from '@/components/game/ApartmentMap';
import { GameSettings } from '@/components/game/GameSettings';
import { InvestigationNotebook } from '@/components/game/InvestigationNotebook';
import RelationshipBoard from '@/components/game/RelationshipBoard';
import { StoryScene } from '@/components/game/StoryScene';
import { MockGameApi } from '@/mocks/game/mockGameApi';
import { useSettingsStore } from '@/stores/settingsStore';
import type { GameState } from '@/types/game';

let api: MockGameApi;
let state: GameState;

vi.mock('@/services/api/game', async (original) => ({
  ...(await original<typeof import('@/services/api/game')>()),
  getGameApi: async () => api,
}));
vi.mock('@/components/game/SceneBackground', () => ({
  SceneBackground: ({ assetId }: { assetId: string }) => <span>{assetId}</span>,
}));

// jsdom에는 노드 크기와 좌표가 없어 연결망의 이벤트만 전달한다.
vi.mock('@xyflow/react', () => ({
  Position: { Right: 'right', Left: 'left' },
  Background: () => null,
  Controls: () => null,
  ReactFlow: ({
    defaultNodes,
    edges,
    onNodeDragStop,
    onEdgeClick,
  }: {
    defaultNodes: { id: string }[];
    edges: { id: string }[];
    onNodeDragStop: (event: null, node: object) => void;
    onEdgeClick: (event: null, edge: object) => void;
  }) => (
    <>
      <button
        onClick={() => onNodeDragStop(null, { ...defaultNodes[0], position: { x: 99, y: 115 } })}
      >
        노드 이동
      </button>
      {edges.map((edge) => (
        <button key={edge.id} onClick={() => onEdgeClick(null, edge)}>
          선 선택
        </button>
      ))}
    </>
  ),
}));

beforeEach(async () => {
  localStorage.clear();
  api = new MockGameApi(localStorage);
  state = await api.createSession({});
});

afterEach(() => {
  useSettingsStore.getState().reset();
});

async function meet() {
  for (const [type, target_id] of [
    ['inspect', 'E01'],
    ['move', 'L02'],
    ['inspect', 'E02'],
    ['interact', 'first_contact_intercom'],
  ] as const) {
    const result = await api.performAction(state.session_id, {
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,
      action: { type, target_id },
    });
    state = result.state;
  }
}

function show(element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name, exact: true }));
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('Investigation UI', () => {
  it('filters evidence and loads the conversation with the discovered resident', async () => {
    await meet();
    const inspect = vi.fn();
    show(<InvestigationNotebook state={state} onInspect={inspect} />);
    fill('기록 검색', '없는 증거');
    expect(screen.getByText('일치하는 증거가 없습니다.')).toBeVisible();
    fill('기록 검색', '계약서');
    fireEvent.click(screen.getByText(/임대차계약서/));
    click('자세히 보기');
    expect(inspect).toHaveBeenCalledWith('E01');
    click('대화 기록');
    expect(await screen.findByText(/205호/)).toBeVisible();
    fill('대화 상대 선택', 'NPC04');
    fill('기록 검색', '없는 대화');
    expect(screen.getByText('일치하는 대화가 없습니다.')).toBeVisible();
  });

  it('keeps notes on revision errors, edits and deletes a saved note', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(api, 'saveInvestigation').mockRejectedValueOnce(new Error('conflict'));
    show(<InvestigationNotebook state={state} onInspect={vi.fn()} />);
    click('내 메모');
    await screen.findByLabelText('메모 내용');
    fill('메모 내용', '첫 기록');
    click('메모 저장');
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByLabelText('메모 내용')).toHaveValue('첫 기록');
    click('메모 저장');
    await screen.findByText('수정');
    click('수정');
    click('취소');
    click('수정');
    fill('메모 내용', '수정한 기록');
    click('수정 저장');
    await screen.findByText('수정한 기록', { selector: 'p' });
    click('삭제');
    await waitFor(() => expect(screen.queryByText('삭제')).not.toBeInTheDocument());
    expect(await api.getInvestigation(state.session_id)).toMatchObject({ revision: 3, notes: [] });
  });

  it('does not reveal undiscovered residents', async () => {
    show(<RelationshipBoard state={state} />);
    expect(await screen.findByText(/아직 연결할/)).toBeVisible();
    expect(screen.queryByText('한유진')).toBeNull();
  });

  it('persists links, evidence, notes and node positions', async () => {
    await meet();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    show(<RelationshipBoard state={state} />);
    await screen.findByText('새 연결', { selector: 'strong' });
    fill('시작', 'evidence-E01');
    fill('대상', 'npc-NPC04');
    fill('관계 이름', '우편물');
    fill('연결 메모', '수취인을 확인한다.');
    fireEvent.click(screen.getByText(/근거로 남길/));
    const proof = screen.getByRole('checkbox', { name: '임대차계약서' });
    fireEvent.click(proof);
    fireEvent.click(proof);
    fireEvent.click(proof);
    click('연결 저장');
    await screen.findByText('선 선택');
    const board = await api.getInvestigation(state.session_id);
    expect(board.edges[0]).toMatchObject({ memo: '수취인을 확인한다.', evidence_ids: ['E01'] });
    click('선 선택');
    click('취소');
    fill('저장한 연결', board.edges[0].id);
    fill('관계 이름', '확인 필요');
    click('수정 저장');
    await screen.findByText('확인 필요');
    click('노드 이동');
    await waitFor(async () =>
      expect((await api.getInvestigation(state.session_id)).nodes[0].position).toEqual({
        x: 99,
        y: 115,
      }),
    );
    await waitFor(() => expect(screen.queryByText('저장 중...')).toBeNull());
    click('선 선택');
    click('연결 삭제');
    await waitFor(() => expect(screen.queryByText('선 선택')).toBeNull());
    expect((await api.getInvestigation(state.session_id)).edges).toEqual([]);
  });

  it('limits the map to current, visited and available actions', () => {
    const onAction = vi.fn();
    state.discovered_locations.push('L03');
    state.available_actions.push({
      type: 'request_assistance',
      target_id: 'assist_E01',
      label: '확인 도움',
    });
    show(<ApartmentMap state={state} onAction={onAction} />);
    expect(screen.queryByText('201호')).toBeNull();
    expect(screen.getByText('공동 복도·게시판')).toBeVisible();
    click('204호 현관');
    click('확인 도움');
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it('shares reading preferences and resets them', () => {
    show(<GameSettings />);
    click('즉시 표시');
    fireEvent.click(screen.getByRole('switch', { name: '대화 및 자막 크게 보기' }));
    fireEvent.click(screen.getByRole('switch', { name: '화면 효과 줄이기' }));
    expect(useSettingsStore.getState()).toMatchObject({
      speed: 'instant',
      largeText: true,
      reduceEffects: true,
    });
    click('기본값으로');
    expect(useSettingsStore.getState()).toMatchObject({
      speed: 'normal',
      largeText: false,
      reduceEffects: false,
    });
  });

  it('presents only the reached ending one scene at a time and supports replay', () => {
    state.ending = { id: 'END-02', title: '결말', scenes: ['시작', '중간', '끝'] };
    show(<StoryScene state={state} onContinue={vi.fn()} busy={false} />);
    expect(screen.getByText('ending/end02_intro')).toBeVisible();
    click('다음 장면');
    expect(screen.getByText('중간')).toBeVisible();
    click('다음 장면');
    expect(screen.getByText('끝')).toBeVisible();
    click('다시 보기');
    expect(screen.getByText('시작')).toBeVisible();
  });
});
