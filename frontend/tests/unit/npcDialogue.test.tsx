import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';

import { NpcDialogueScene } from '@/components/game/NpcDialogueScene';
import { MockGameApi } from '@/mocks/game/mockGameApi';

import type { GameAction, GameState } from '@/types/game';

const { getGameApi, getAssetUrl } = vi.hoisted(() => ({
  getGameApi: vi.fn(),
  getAssetUrl: vi.fn(),
}));

vi.mock('@/services/api/game', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/game')>();

  return {
    ...actual,
    getGameApi,
  };
});

vi.mock('@/services/assets/assetService', () => ({
  getAssetUrl,
}));

vi.mock('@/components/game/SceneBackground', () => ({
  SceneBackground: () => <div />,
}));

let api: MockGameApi;

beforeEach(() => {
  api = new MockGameApi();

  getGameApi.mockReset();
  getGameApi.mockResolvedValue(api);

  getAssetUrl.mockReset();
  getAssetUrl.mockImplementation(async (id: string) => `/assets/${id}.webp`);

  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true })),
  );
});

async function perform(state: GameState, type: GameAction['type'], targetId: string) {
  const response = await api.performAction(state.session_id, {
    request_id: crypto.randomUUID(),
    expected_revision: state.revision,
    action: {
      type,
      target_id: targetId,
    },
  });

  return response.state;
}

async function contact(method = 'first_contact_intercom') {
  let state = await api.createSession({});

  state = await perform(state, 'inspect', 'E01');
  state = await perform(state, 'move', 'L02');
  state = await perform(state, 'inspect', 'E02');

  return perform(state, 'interact', method);
}

function renderDialogue(initial: GameState) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const key = ['game', 'session', initial.session_id];

  function Scene() {
    const { data } = useQuery({
      queryKey: key,
      queryFn: () => api.getSession(initial.session_id),
      initialData: initial,
      enabled: false,
    });

    const event = data.pending_events[0];

    if (!event) {
      return <p>공간 탐색 화면</p>;
    }

    return <NpcDialogueScene key={event.event_id} state={data} event={event} />;
  }

  const view = render(
    <QueryClientProvider client={client}>
      <Scene />
    </QueryClientProvider>,
  );

  return { ...view, client, key };
}

async function ready() {
  const input = await screen.findByRole('textbox', {
    name: '대화 입력',
  });

  await waitFor(() => {
    expect(input).toBeEnabled();
  });

  return input;
}

describe('NPC Dialogue', () => {
  it('displays the initial NPC and conversation', async () => {
    const state = await contact();

    renderDialogue(state);

    expect(screen.getByRole('heading', { name: '한유진' })).toBeVisible();

    expect(await screen.findByRole('img', { name: '한유진' })).toHaveAttribute(
      'data-portrait-asset',
      'npc/npc04/npc04_neutral',
    );

    await ready();

    expect(screen.getByText('인터폰 연결')).toBeVisible();
  });

  it('sends dialogue and updates the NPC expression', async () => {
    const state = await contact();

    const { client, key } = renderDialogue(state);

    const input = await ready();

    fireEvent.change(input, {
      target: { value: '누구세요?' },
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: '메시지 전송',
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole('img', { name: '한유진' })).toHaveAttribute(
        'data-portrait-asset',
        'npc/npc04/npc04_worry',
      );
    });

    expect(client.getQueryData<GameState>(key)?.revision).toBe(state.revision + 1);

    expect(await api.listDialogues(state.session_id)).toHaveLength(3);

    expect(input).toHaveValue('');
  });

  it('supports Enter and rejects empty input', async () => {
    const state = await contact();
    const send = vi.spyOn(api, 'sendDialogue');

    renderDialogue(state);

    const input = await ready();

    fireEvent.change(input, {
      target: { value: '   ' },
    });

    expect(
      screen.getByRole('button', {
        name: '메시지 전송',
      }),
    ).toBeDisabled();

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(send).not.toHaveBeenCalled();

    fireEvent.change(input, {
      target: { value: '게시판에 대해 알려주세요.' },
    });

    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(send).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(input).toHaveValue('');
    });
  });

  it('does not submit during Korean IME composition', async () => {
    const state = await contact();
    const send = vi.spyOn(api, 'sendDialogue');

    renderDialogue(state);

    const input = await ready();

    fireEvent.change(input, {
      target: { value: '안녕하세요' },
    });

    fireEvent.keyDown(input, {
      key: 'Enter',
      isComposing: true,
    });

    fireEvent.keyDown(input, {
      key: 'Enter',
      shiftKey: true,
    });

    expect(send).not.toHaveBeenCalled();
  });

  it('prevents duplicate dialogue submissions', async () => {
    const state = await contact();
    const send = vi.spyOn(api, 'sendDialogue');

    renderDialogue(state);

    const input = await ready();

    fireEvent.change(input, {
      target: { value: '우편물을 찾으세요?' },
    });

    const button = screen.getByRole('button', {
      name: '메시지 전송',
    });

    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => {
      expect(input).toHaveValue('');
    });

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('finishes the dialogue and returns to exploration', async () => {
    const state = await contact();

    renderDialogue(state);
    await ready();

    fireEvent.click(
      screen.getByRole('button', {
        name: '대화 종료',
      }),
    );

    expect(await screen.findByText('공간 탐색 화면')).toBeVisible();

    const stored = await api.getSession(state.session_id);

    expect(stored.pending_events).toHaveLength(0);
    expect(stored.game_time).toBe('20:15');
  });

  it('supports direct contact at the front door', async () => {
    renderDialogue(await contact('first_contact_door'));

    await ready();

    expect(screen.getByText('205호 입주민')).toBeVisible();
  });

  it('supports a read-only recording', async () => {
    const state = await contact('first_contact_recording');

    renderDialogue(state);

    expect(screen.getByText('인터폰 녹음 기록')).toBeVisible();

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    const finish = screen.getByRole('button', {
      name: '확인 완료',
    });

    await waitFor(() => {
      expect(finish).toBeEnabled();
    });

    fireEvent.click(finish);

    expect(await screen.findByText('공간 탐색 화면')).toBeVisible();
  });

  it('reveals the complete NPC line on demand', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );

    renderDialogue(await contact());

    fireEvent.click(
      await screen.findByRole('button', {
        name: '전체 표시',
      }),
    );

    expect(
      screen.queryByRole('button', {
        name: '전체 표시',
      }),
    ).not.toBeInTheDocument();
  });

  it('handles dialogue submission errors', async () => {
    const state = await contact();

    vi.spyOn(api, 'sendDialogue').mockRejectedValueOnce(new Error('Network unavailable'));

    renderDialogue(state);

    const input = await ready();

    fireEvent.change(input, {
      target: { value: '누구세요?' },
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: '메시지 전송',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('처리에 실패했습니다.');

    expect(input).toHaveValue('누구세요?');
  });

  it('retries failed conversation history requests', async () => {
    const state = await contact();

    vi.spyOn(api, 'listDialogues').mockRejectedValueOnce(new Error('History unavailable'));

    renderDialogue(state);

    expect(await screen.findByRole('alert')).toHaveTextContent('대화 기록을 불러올 수 없습니다.');

    fireEvent.click(
      screen.getByRole('button', {
        name: '다시 시도',
      }),
    );

    await ready();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('handles portrait loading errors', async () => {
    renderDialogue(await contact());

    const image = await screen.findByRole('img', {
      name: '한유진',
    });

    fireEvent.error(image);

    expect(screen.getByText('인물 이미지를 불러올 수 없습니다.')).toBeVisible();
  });
});
