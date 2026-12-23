import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ComponentProps } from 'react';

import { TitlePage } from '@/pages/game/TitlePage';
import { GameEntryPage } from '@/pages/game/GameEntryPage';
import { createGameApi, getGameApi } from '@/services/api/game';
import { useGameStore } from '@/stores/gameStore';

vi.mock('@/services/api/game', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/game')>();

  return {
    ...actual,
    getGameApi: vi.fn(),
  };
});

vi.mock('@/services/assets/preload', () => ({
  loadAssetImage: vi.fn(async (assetId: string) => {
    const image = document.createElement('img');
    image.src = `/assets/${assetId}.webp`;
    return image;
  }),
}));

vi.mock('@/components/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui')>();

  return {
    ...actual,
    GameModal: ({ open, title, children, onClose }: ComponentProps<typeof actual.GameModal>) =>
      open ? (
        <section role="dialog" aria-label={title}>
          <button onClick={onClose}>닫기</button>
          {children}
        </section>
      ) : null,
  };
});

let api: Awaited<ReturnType<typeof createGameApi>>;

beforeEach(async () => {
  localStorage.clear();
  useGameStore.getState().reset();

  api = await createGameApi('mock');

  vi.mocked(getGameApi).mockReset();
  vi.mocked(getGameApi).mockResolvedValue(api);
});

function renderPage(path = '/title') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/title" element={<TitlePage />} />
          <Route path="/game/:sessionId" element={<GameEntryPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function clickButton(name: string) {
  fireEvent.click(screen.getByRole('button', { name, exact: true }));
}

describe('Title Page', () => {
  it('renders the main menu', () => {
    renderPage();

    for (const name of ['새 게임', '이어하기', '설정']) {
      expect(screen.getByRole('button', { name })).toBeVisible();
    }
  });

  it('opens and closes the new game modal', () => {
    renderPage();

    clickButton('새 게임');

    expect(screen.getByRole('dialog', { name: '입주민 등록' })).toBeVisible();

    clickButton('닫기');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('creates a session and enters the game', async () => {
    renderPage();

    clickButton('새 게임');

    fireEvent.change(screen.getByLabelText('입주민 이름'), { target: { value: '테스트 입주민' } });

    clickButton('입주 시작');

    // Complete opening cinematic
    fireEvent.click(
      await screen.findByRole('button', {
        name: '건너뛰기',
      }),
    );

    expect(await screen.findByRole('heading', { name: '프롤로그' })).toBeVisible();

    const sessions = await api.listSessions();

    expect(sessions).toHaveLength(1);
    expect(sessions[0].player.alias).toBe('테스트 입주민');
  });

  it('shows an empty save list', async () => {
    renderPage();

    clickButton('이어하기');

    expect(await screen.findByText('저장된 입주 기록이 없습니다.')).toBeVisible();
  });

  it('resumes an existing session', async () => {
    await api.createSession({
      player_alias: '저장 테스트',
    });

    renderPage();

    clickButton('이어하기');

    fireEvent.click(
      await screen.findByRole('button', {
        name: /저장 테스트/,
      }),
    );

    // Complete opening cinematic
    fireEvent.click(
      await screen.findByRole('button', {
        name: '건너뛰기',
      }),
    );

    expect(await screen.findByRole('heading', { name: '프롤로그' })).toBeVisible();

    expect(await api.listSessions()).toHaveLength(1);
  });

  it('opens the settings modal', () => {
    renderPage();

    clickButton('설정');

    expect(screen.getByRole('dialog', { name: '게임 설정' })).toBeVisible();
  });

  it('handles a session creation failure', async () => {
    vi.spyOn(api, 'createSession').mockRejectedValueOnce(new Error('Session creation failed'));

    renderPage();

    clickButton('새 게임');

    fireEvent.change(screen.getByLabelText('입주민 이름'), { target: { value: '테스트 입주민' } });

    clickButton('입주 시작');

    expect(await screen.findByRole('alert')).toHaveTextContent('입주민 등록에 실패했습니다.');
  });
});

describe('Game Entry Page', () => {
  it('loads a game directly by its session ID', async () => {
    const session = await api.createSession({
      player_alias: '직접 진입 테스트',
    });

    renderPage(`/game/${session.session_id}`);

    // Complete opening cinematic
    fireEvent.click(
      await screen.findByRole('button', {
        name: '건너뛰기',
      }),
    );

    expect(await screen.findByRole('heading', { name: '프롤로그' })).toBeVisible();

    expect(screen.getByText('20:00')).toBeVisible();
  });

  it('handles a missing session', async () => {
    renderPage('/game/00000000-0000-4000-8000-000000000000');

    expect(await screen.findByRole('alert')).toHaveTextContent('입주 기록을 불러올 수 없습니다.');

    expect(screen.getByRole('link', { name: '타이틀로 돌아가기' })).toBeVisible();
  });
});
