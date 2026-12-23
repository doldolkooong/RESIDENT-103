import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';

import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

import { ExplorationScene } from '@/components/game/ExplorationScene';
import { GameApiError } from '@/services/api/game';

import type { Evidence, GameState } from '@/types/game';

const { performAction } = vi.hoisted(() => ({
  performAction: vi.fn(),
}));

vi.mock('@/services/api/game', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/game')>();

  return {
    ...actual,
    getGameApi: vi.fn(async () => ({
      performAction,
    })),
  };
});

vi.mock('@/components/game/GameLayout', () => ({
  GameLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock('@/components/game/EvidenceViewer', () => ({
  EvidenceViewer: ({
    evidence,
    newlyAcquired,
    onClose,
  }: {
    evidence: Evidence;
    newlyAcquired: boolean;
    onClose: () => void;
  }) => (
    <section role="dialog" aria-label={evidence.title}>
      <p>{newlyAcquired ? '신규 증거' : '기존 증거'}</p>
      <button type="button" onClick={onClose}>
        증거 닫기
      </button>
    </section>
  ),
}));

const SESSION_ID = '00000000-0000-4000-8000-000000000001';

const KEY = ['game', 'session', SESSION_ID];

const EVIDENCE: Evidence = {
  evidence_id: 'E01',
  title: '임대차계약서',
  kind: 'required',
  image_asset_id: 'evidence/e01',
  acquired_chapter_id: 'CH00',
  acquired_game_time: '20:00',
  snapshot: {
    player_alias: '테스트 입주민',
  },
  overlay_values: {
    player_alias: '테스트 입주민',
  },
};

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    session_id: SESSION_ID,
    scenario_version: '1.1',
    revision: 0,
    status: 'active',
    player: {
      alias: '테스트 입주민',
    },
    chapter: {
      id: 'CH00',
      title: '프롤로그',
    },
    game_time: '20:00',
    location: {
      id: 'L01',
      name: '204호 거실',
      background_asset_id: 'bg/l01_normal',
    },
    available_actions: [
      {
        type: 'inspect',
        target_id: 'E01',
        label: '임대차계약서',
      },
    ],
    evidence: [],
    discovered_npcs: [],
    discovered_locations: ['L01'],
    pending_events: [],
    ...overrides,
  };
}

function renderScene(initial = makeState()) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Scene() {
    const { data } = useQuery({
      queryKey: KEY,
      queryFn: async () => initial,
      initialData: initial,
      enabled: false,
    });

    return <ExplorationScene state={data} />;
  }

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Scene />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return client;
}

function inspect() {
  fireEvent.click(
    screen.getByRole('button', {
      name: '임대차계약서',
      exact: true,
    }),
  );
}

beforeEach(() => {
  performAction.mockReset();
});

describe('Evidence Investigation', () => {
  it('collects evidence through the API', async () => {
    const next = makeState({
      revision: 1,
      evidence: [EVIDENCE],
      available_actions: [],
    });

    performAction.mockResolvedValue({
      state: next,
      events: [],
    });

    const client = renderScene();

    inspect();

    expect(await screen.findByRole('dialog')).toBeVisible();

    expect(screen.getByText('신규 증거')).toBeVisible();

    expect(performAction).toHaveBeenCalledWith(
      SESSION_ID,
      expect.objectContaining({
        request_id: expect.any(String),
        expected_revision: 0,
        action: {
          type: 'inspect',
          target_id: 'E01',
        },
      }),
    );

    expect(client.getQueryData(KEY)).toEqual(next);

    fireEvent.click(
      screen.getByRole('button', {
        name: '증거 닫기',
      }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reopens collected evidence without another API request', () => {
    renderScene(
      makeState({
        evidence: [EVIDENCE],
        available_actions: [],
      }),
    );

    inspect();

    expect(screen.getByText('기존 증거')).toBeVisible();

    expect(performAction).not.toHaveBeenCalled();
  });

  it('does not display locked evidence hotspots', () => {
    renderScene(
      makeState({
        available_actions: [],
      }),
    );

    expect(
      screen.queryByRole('button', {
        name: '임대차계약서',
      }),
    ).not.toBeInTheDocument();
  });

  it('handles an inspection API error', async () => {
    performAction.mockRejectedValue(
      new GameApiError('ACTION_NOT_AVAILABLE', '현재 조사할 수 없는 증거입니다.', 409),
    );

    renderScene();
    inspect();

    expect(await screen.findByRole('alert')).toHaveTextContent('현재 조사할 수 없는 증거입니다.');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('handles an unexpected inspection failure', async () => {
    performAction.mockRejectedValue(new Error('Unexpected failure'));

    renderScene();
    inspect();

    expect(await screen.findByRole('alert')).toHaveTextContent('증거 조사에 실패했습니다.');
  });

  it('prevents duplicate inspection requests', async () => {
    performAction.mockResolvedValue({
      state: makeState({
        revision: 1,
        evidence: [EVIDENCE],
        available_actions: [],
      }),
      events: [],
    });

    renderScene();

    inspect();
    inspect();
    inspect();

    await waitFor(() => {
      expect(performAction).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('dialog')).toBeVisible();
    });
  });
});
