import { beforeEach, describe, expect, it } from 'vitest';

import { MockGameApi } from '@/mocks/game/mockGameApi';
import { MOCK_STORAGE_KEY } from '@/mocks/game/sessionRepository';

import type { GameAction, GameState } from '@/types/game';

let api: MockGameApi;

beforeEach(() => {
  localStorage.clear();
  api = new MockGameApi(localStorage);
});

function revisionRequest(revision: number) {
  return {
    request_id: crypto.randomUUID(),
    expected_revision: revision,
  };
}

async function act(state: GameState, type: GameAction['type'], targetId: string) {
  const result = await api.performAction(state.session_id, {
    ...revisionRequest(state.revision),
    action: {
      type,
      target_id: targetId,
    },
  });

  return result.state;
}

describe('Mock Checkpoint and Persistence', () => {
  it('persists sessions across API instances', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');

    const reopened = new MockGameApi(localStorage);

    expect(await reopened.getSession(state.session_id)).toEqual(state);
  });

  it('creates and lists checkpoints', async () => {
    const state = await api.createSession({});

    const checkpoint = await api.createCheckpoint(
      state.session_id,
      revisionRequest(state.revision),
    );

    expect(checkpoint.chapter_id).toBe('CH00');

    expect(await api.listCheckpoints(state.session_id)).toEqual([checkpoint]);
  });

  it('restores an immutable checkpoint', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');

    const checkpoint = await api.createCheckpoint(
      state.session_id,
      revisionRequest(state.revision),
    );

    state = await act(state, 'move', 'L02');
    state = await act(state, 'inspect', 'E02');

    const restored = await api.restoreCheckpoint(
      state.session_id,
      checkpoint.checkpoint_id,
      revisionRequest(state.revision),
    );

    expect(restored.location.id).toBe('L01');
    expect(restored.evidence).toHaveLength(1);
    expect(restored.revision).toBe(state.revision + 1);
  });

  it('preserves checkpoints after reopening', async () => {
    const state = await api.createSession({});

    const checkpoint = await api.createCheckpoint(
      state.session_id,
      revisionRequest(state.revision),
    );

    const reopened = new MockGameApi(localStorage);

    expect(await reopened.listCheckpoints(state.session_id)).toEqual([checkpoint]);
  });

  it('rejects stale save revisions', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');

    await expect(api.createCheckpoint(state.session_id, revisionRequest(0))).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
    });
  });

  it('rejects unknown checkpoints', async () => {
    const state = await api.createSession({});

    await expect(
      api.restoreCheckpoint(state.session_id, crypto.randomUUID(), revisionRequest(state.revision)),
    ).rejects.toMatchObject({
      code: 'CHECKPOINT_NOT_FOUND',
    });
  });

  it('deduplicates checkpoint requests', async () => {
    const state = await api.createSession({});
    const request = revisionRequest(state.revision);

    const first = await api.createCheckpoint(state.session_id, request);

    const second = await api.createCheckpoint(state.session_id, request);

    expect(first).toEqual(second);

    expect(await api.listCheckpoints(state.session_id)).toHaveLength(1);
  });

  it('deduplicates restore requests', async () => {
    const state = await api.createSession({});

    const checkpoint = await api.createCheckpoint(
      state.session_id,
      revisionRequest(state.revision),
    );

    const request = revisionRequest(state.revision);

    const first = await api.restoreCheckpoint(state.session_id, checkpoint.checkpoint_id, request);

    const second = await api.restoreCheckpoint(state.session_id, checkpoint.checkpoint_id, request);

    expect(first).toEqual(second);
  });

  it('restores pending events and dialogue history', async () => {
    let state = await api.createSession({});

    state = await act(state, 'inspect', 'E01');
    state = await act(state, 'move', 'L02');
    state = await act(state, 'inspect', 'E02');

    state = await act(state, 'interact', 'first_contact_intercom');

    const checkpoint = await api.createCheckpoint(
      state.session_id,
      revisionRequest(state.revision),
    );

    state = await act(state, 'acknowledge_event', state.pending_events[0].event_id);

    const restored = await api.restoreCheckpoint(
      state.session_id,
      checkpoint.checkpoint_id,
      revisionRequest(state.revision),
    );

    expect(restored.pending_events[0].payload.scene_id).toBe('P03');

    expect(await api.listDialogues(state.session_id)).toHaveLength(1);
  });

  it('preserves request receipts after reopening', async () => {
    const state = await api.createSession({});

    const request = {
      ...revisionRequest(state.revision),
      action: {
        type: 'inspect' as const,
        target_id: 'E01',
      },
    };

    const first = await api.performAction(state.session_id, request);

    const reopened = new MockGameApi(localStorage);

    expect(await reopened.performAction(state.session_id, request)).toEqual(first);
  });

  it('does not erase corrupted saved data', () => {
    localStorage.setItem(MOCK_STORAGE_KEY, 'invalid-json');

    expect(() => new MockGameApi(localStorage)).toThrow('저장 데이터를 읽을 수 없습니다.');

    expect(localStorage.getItem(MOCK_STORAGE_KEY)).toBe('invalid-json');
  });

  it('does not commit a failed storage write', async () => {
    let fail = false;

    const storage = {
      getItem: (key: string) => localStorage.getItem(key),

      setItem: (key: string, value: string) => {
        if (fail) {
          throw new Error('Storage quota exceeded');
        }

        localStorage.setItem(key, value);
      },
    };

    api = new MockGameApi(storage);

    const state = await api.createSession({});

    fail = true;

    await expect(act(state, 'inspect', 'E01')).rejects.toMatchObject({
      code: 'STORAGE_ERROR',
    });

    expect(await api.getSession(state.session_id)).toEqual(state);
  });
});
