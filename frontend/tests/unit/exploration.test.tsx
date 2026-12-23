import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

import { ExplorationScene } from '@/components/game/ExplorationScene';
import { MOVE_HOTSPOTS } from '@/components/game/explorationHotspots';
import { GameApiError } from '@/services/api/game';
import type { GameState, ActionResponse } from '@/types/game';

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
  GameLayout: ({ children, locationName }: { children: ReactNode; locationName: string }) => (
    <main>
      <h1>{locationName}</h1>
      {children}
    </main>
  ),
}));

const SESSION_ID = 'test-session';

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
        type: 'move',
        target_id: 'L02',
        label: '204호 현관',
      },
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
  } as GameState;
}

function makeResponse(state: GameState): ActionResponse {
  return {
    state,
    events: [],
  } as ActionResponse;
}

function renderScene(state = makeState()) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const key = ['game', 'session', SESSION_ID];

  client.setQueryData(key, state);

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ExplorationScene state={state} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { client, key };
}

function clickMove() {
  fireEvent.click(
    screen.getByRole('button', {
      name: '204호 현관',
      exact: true,
    }),
  );
}

beforeEach(() => {
  performAction.mockReset();
});

describe('Exploration Scene', () => {
  it('renders only available movement actions', () => {
    renderScene();

    expect(
      screen.getByRole('button', {
        name: '204호 현관',
      }),
    ).toBeVisible();

    expect(
      screen.queryByRole('button', {
        name: '임대차계약서',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: '2층 복도·게시판',
      }),
    ).not.toBeInTheDocument();
  });

  it('sends the current revision and updates cached state', async () => {
    const state = makeState({ revision: 3 });

    const next = makeState({
      revision: 4,
      location: {
        id: 'L02',
        name: '204호 현관',
        background_asset_id: 'bg/l02_normal',
      },
    });

    performAction.mockResolvedValue(makeResponse(next));

    const { client, key } = renderScene(state);

    clickMove();

    await waitFor(() => {
      expect(performAction).toHaveBeenCalledWith(
        SESSION_ID,
        expect.objectContaining({
          request_id: expect.any(String),
          expected_revision: 3,
          action: {
            type: 'move',
            target_id: 'L02',
          },
        }),
      );

      expect(client.getQueryData(key)).toEqual(next);
    });
  });

  it('prevents duplicate movement requests', async () => {
    let resolve!: (value: ActionResponse) => void;

    performAction.mockImplementation(
      () =>
        new Promise<ActionResponse>((done) => {
          resolve = done;
        }),
    );

    renderScene();

    clickMove();
    clickMove();
    clickMove();

    await waitFor(() => {
      expect(performAction).toHaveBeenCalledTimes(1);
    });

    resolve(makeResponse(makeState({ revision: 1 })));

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('does not overwrite a newer cached revision', async () => {
    const newer = makeState({ revision: 10 });

    const { client, key } = renderScene();

    client.setQueryData(key, newer);

    performAction.mockResolvedValue(makeResponse(makeState({ revision: 1 })));

    clickMove();

    await waitFor(() => {
      expect(performAction).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    expect(client.getQueryData(key)).toEqual(newer);
  });

  it('displays API errors and allows another attempt', async () => {
    performAction.mockRejectedValueOnce(
      new GameApiError('LOCATION_LOCKED', '현재 이동할 수 없는 공간입니다.', 409),
    );

    renderScene();

    clickMove();

    expect(await screen.findByRole('alert')).toHaveTextContent('현재 이동할 수 없는 공간입니다.');

    performAction.mockResolvedValue(makeResponse(makeState({ revision: 1 })));

    clickMove();

    await waitFor(() => {
      expect(performAction).toHaveBeenCalledTimes(2);
    });
  });

  it('displays a fallback message for unexpected errors', async () => {
    performAction.mockRejectedValue(new Error('Unexpected failure'));

    renderScene();
    clickMove();

    expect(await screen.findByRole('alert')).toHaveTextContent('이동에 실패했습니다.');
  });

  it('does not render actions without hotspot coordinates', () => {
    renderScene(
      makeState({
        available_actions: [
          {
            type: 'move',
            target_id: 'L12',
            label: '아파트 외부',
          },
        ],
      }),
    );

    expect(
      screen.queryByRole('button', {
        name: '아파트 외부',
      }),
    ).not.toBeInTheDocument();
  });

  it('keeps hotspot coordinates inside the scene', () => {
    for (const destinations of Object.values(MOVE_HOTSPOTS)) {
      for (const bounds of Object.values(destinations ?? {})) {
        if (!bounds) continue;

        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(100);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(100);
      }
    }
  });
});
