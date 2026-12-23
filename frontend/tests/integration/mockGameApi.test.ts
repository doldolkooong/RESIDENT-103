import { beforeEach, describe, expect, it } from 'vitest';
import { MockGameApi } from '@/mocks/game/mockGameApi';
import type { GameAction, GameState } from '@/types/game';

let api: MockGameApi;

beforeEach(() => {
  api = new MockGameApi();
});

async function act(state: GameState, type: GameAction['type'], targetId: string) {
  const result = await api.performAction(state.session_id, {
    request_id: crypto.randomUUID(),
    expected_revision: state.revision,
    action: {
      type,
      target_id: targetId,
    },
  });

  return result.state;
}

describe('Mock Game API', () => {
  it('creates a valid initial session', async () => {
    const state = await api.createSession({
      player_alias: '테스트 입주민',
    });

    expect(state.player.alias).toBe('테스트 입주민');
    expect(state.chapter.id).toBe('CH00');
    expect(state.location.id).toBe('L01');
    expect(state.game_time).toBe('20:00');
    expect(state.revision).toBe(0);
  });

  it('uses a default player alias', async () => {
    const state = await api.createSession({
      player_alias: '   ',
    });

    expect(state.player.alias).toBe('204호 입주민');
  });

  it('rejects an invalid player alias', async () => {
    await expect(
      api.createSession({
        player_alias: 'a'.repeat(21),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('lists created sessions', async () => {
    await api.createSession({});
    await api.createSession({});

    expect(await api.listSessions()).toHaveLength(2);
  });

  it('rejects unknown sessions', async () => {
    await expect(api.getSession('unknown')).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
  });

  it('protects internal state from external mutation', async () => {
    const state = await api.createSession({});

    state.player.alias = 'modified';

    const stored = await api.getSession(state.session_id);

    expect(stored.player.alias).toBe('204호 입주민');
  });

  it('collects evidence automatically', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');

    expect(state.evidence).toHaveLength(1);
    expect(state.evidence[0].evidence_id).toBe('E01');
    expect(state.revision).toBe(1);
  });

  it('prevents duplicate evidence acquisition', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');

    await expect(act(state, 'inspect', 'E01')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });

  it('rejects movement to unavailable locations', async () => {
    const state = await api.createSession({});

    await expect(act(state, 'move', 'L11')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });

  it('rejects evidence outside the current location', async () => {
    const state = await api.createSession({});

    await expect(act(state, 'inspect', 'E04')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });

  it('rejects stale revisions', async () => {
    const state = await api.createSession({});

    await act(state, 'inspect', 'E01');

    await expect(act(state, 'move', 'L02')).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
    });
  });

  it('handles duplicate requests idempotently', async () => {
    const state = await api.createSession({});

    const request = {
      request_id: crypto.randomUUID(),
      expected_revision: 0,
      action: {
        type: 'inspect' as const,
        target_id: 'E01',
      },
    };

    const first = await api.performAction(state.session_id, request);

    const second = await api.performAction(state.session_id, request);

    expect(first).toEqual(second);
    expect(second.state.evidence).toHaveLength(1);
    expect(second.state.revision).toBe(1);
  });

  it('rejects reuse of a request ID with different data', async () => {
    const state = await api.createSession({});

    const request = {
      request_id: crypto.randomUUID(),
      expected_revision: 0,
      action: {
        type: 'inspect' as const,
        target_id: 'E01',
      },
    };

    await api.performAction(state.session_id, request);

    await expect(
      api.performAction(state.session_id, {
        ...request,
        action: {
          type: 'move',
          target_id: 'L02',
        },
      }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
    });
  });

  it('requires the first contact before completing CH00', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');
    state = await act(state, 'move', 'L02');
    state = await act(state, 'inspect', 'E02');
    state = await act(state, 'move', 'L03');
    state = await act(state, 'inspect', 'E04');
    state = await act(state, 'move', 'L02');

    expect(state.chapter.id).toBe('CH00');
    expect(state.pending_events).toHaveLength(0);
  });

  it('completes the full prologue without granting E05', async () => {
    let state = await api.createSession({
      player_alias: '테스트 입주민',
    });

    state = await act(state, 'inspect', 'E01');
    state = await act(state, 'move', 'L02');
    state = await act(state, 'inspect', 'E02');

    state = await act(state, 'interact', 'first_contact_intercom');

    expect(state.pending_events[0].payload.scene_id).toBe('P03');

    state = await act(state, 'acknowledge_event', state.pending_events[0].event_id);

    state = await act(state, 'move', 'L03');
    state = await act(state, 'inspect', 'E04');
    state = await act(state, 'move', 'L02');

    expect(state.chapter.id).toBe('CH00');
    expect(state.pending_events[0].payload.scene_id).toBe('P05');

    state = await act(state, 'acknowledge_event', state.pending_events[0].event_id);

    expect(state.chapter.id).toBe('CH01');
    expect(state.chapter.title).toBe('옆집 사람');
    expect(state.game_time).toBe('20:30');

    expect(state.evidence.map((item) => item.evidence_id)).toEqual(['E01', 'E02', 'E04']);

    expect(state.pending_events).toHaveLength(0);
  });
});
