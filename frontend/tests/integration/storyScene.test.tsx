import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { MockGameApi } from '@/mocks/game/mockGameApi';
import { RealGameApi } from '@/services/api/game/realGameApi';
import { ApartmentMap } from '@/components/game/ApartmentMap';
import { ExplorationScene } from '@/components/game/ExplorationScene';
import { HorrorEvent, StoryScene } from '@/components/game/StoryScene';
import { useGameStore } from '@/stores/gameStore';

const api = new MockGameApi();
vi.mock('@/services/api/game', async (original) => ({
  ...(await original<typeof import('@/services/api/game')>()),
  getGameApi: async () => api,
}));
vi.mock('@/services/assets/assetService', () => ({ getAssetUrl: async () => '/scene.webp' }));
vi.mock('@/components/game/SceneBackground', () => ({ SceneBackground: () => null }));

describe('Story scenes', () => {
  it('shows only known floors and lets the player move back from another floor plan', async () => {
    const state = await api.createSession({});
    state.discovered_locations.push('L10');
    const move = state.available_actions.find((action) => action.type === 'move')!;
    const onAction = vi.fn();
    render(<ApartmentMap state={state} onAction={onAction} />);
    expect(screen.getByRole('button', { name: 'B1' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '1F' }));
    expect(screen.getByRole('button', { name: '1F' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: move.label }));
    expect(onAction).toHaveBeenCalledWith(move);
  });

  it('acknowledges scenes and presents the ending', async () => {
    const state = await api.createSession({});
    const onContinue = vi.fn();
    const event = {
      event_id: crypto.randomUUID(),
      type: 'cinematic_started' as const,
      payload: { text: '다음 장', asset_id: 'test' },
    };
    state.pending_events = [event];
    const { rerender } = render(<StoryScene state={state} onContinue={onContinue} busy={false} />);
    fireEvent.click(screen.getByText('계속'));
    expect(onContinue).toHaveBeenCalledOnce();
    state.ending = { id: 'END', title: '마지막 장', scenes: ['자정'] };
    rerender(
      <MemoryRouter>
        <StoryScene state={state} onContinue={onContinue} busy={false} />
      </MemoryRouter>,
    );
    expect(screen.getByText('자정')).toBeVisible();
    rerender(<HorrorEvent event={event} />);
    expect(await screen.findByRole('presentation')).toHaveAttribute('src', '/scene.webp');
  });

  it('saves, restores, reads notes and moves through the map', async () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    const initial = await api.createSession({});
    const { state } = await api.performAction(initial.session_id, {
      request_id: crypto.randomUUID(),
      expected_revision: 0,
      action: { type: 'inspect', target_id: 'E01' },
    });
    state.evidence[0].snapshot.story = {
      title: '계약서의 흔적',
      paragraphs: ['종이를 기울이자 눌린 글씨가 보였다.', '볼펜 자국이 두 줄이었다.'],
      links: [],
    };
    state.chapter.id = 'CH01';
    state.available_actions.push({ type: 'confirm', target_id: 'advance', label: '다음 장으로' });
    const client = new QueryClient();
    const key = ['game', 'session', state.session_id];
    client.setQueryData(key, state);
    useGameStore.getState().reset();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ExplorationScene state={state} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name, exact: true }));
    click('조사 노트');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '볼펜' } });
    fireEvent.click(screen.getByRole('button', { name: /임대차계약서/, pressed: true }));
    expect(screen.getByText(/103동 \/ 20:00/)).toBeVisible();
    expect(screen.getByText('계약서의 흔적')).toBeVisible();
    click('자세히 보기');
    expect(screen.getByText('볼펜 자국이 두 줄이었다.')).toBeVisible();
    click('증거 닫기');
    click('일시정지');
    click('현재 진행 저장');
    const restore = await screen.findByRole('button', { name: /불러오기/ });
    fireEvent.click(restore);
    await waitFor(() => expect(client.getQueryData(key)).toMatchObject({ revision: 2 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('지도');
    fireEvent.click(screen.getByRole('dialog').querySelector('.r103-npc-contact-button')!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('decodes Korean stream chunks and reuses the request after an interruption', async () => {
    const real = new RealGameApi();
    const state = await api.createSession({});
    const input = {
      request_id: crypto.randomUUID(),
      expected_revision: 0,
      npc_id: 'NPC04' as const,
      message: '여보세요?',
    };
    const result = {
      state,
      events: [],
      suggested_actions: [],
      message: {
        message_id: crypto.randomUUID(),
        npc_id: input.npc_id,
        role: 'npc' as const,
        content: '네',
        emotion: null,
        portrait_asset_id: null,
      },
    };
    const body = JSON.stringify({
      success: true,
      data: result,
      meta: { request_id: input.request_id },
    });
    const onText = vi.fn();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('{"delta":"네"}\n' + body + '\n'))
      .mockResolvedValueOnce(new Response(''));
    vi.stubGlobal('fetch', fetch);
    const send = vi.spyOn(real, 'sendDialogue').mockResolvedValue(result);
    expect(await real.streamDialogue(state.session_id, input, onText)).toEqual(result);
    expect(onText).toHaveBeenCalledWith('네');
    await real.streamDialogue(state.session_id, input, onText);
    expect(send).toHaveBeenCalledWith(state.session_id, input);
  });
});
