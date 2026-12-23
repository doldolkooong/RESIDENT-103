import { beforeEach, describe, expect, it } from 'vitest';
import { MockGameApi } from '@/mocks/game/mockGameApi';
import type { GameAction, GameState } from '@/types/game';

let api: MockGameApi;

beforeEach(() => {
  api = new MockGameApi();
});

async function act(
  state: GameState,
  type: GameAction['type'],
  targetId: string,
): Promise<GameState> {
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

async function contact(method = 'first_contact_intercom'): Promise<GameState> {
  let state = await api.createSession({});

  state = await act(state, 'inspect', 'E01');
  state = await act(state, 'move', 'L02');
  state = await act(state, 'inspect', 'E02');

  return act(state, 'interact', method);
}

function dialogueRequest(state: GameState, message = '게시판에 대해 알려주세요.') {
  return {
    request_id: crypto.randomUUID(),
    expected_revision: state.revision,
    npc_id: 'NPC04' as const,
    message,
  };
}

describe('Mock NPC Dialogue', () => {
  it('registers the initial NPC message', async () => {
    const state = await contact();
    const history = await api.listDialogues(state.session_id);

    expect(history).toHaveLength(1);
    expect(history[0].npc_id).toBe('NPC04');
    expect(history[0].role).toBe('npc');
    expect(history[0].content).toContain('205호');
  });

  it.each([
    ['누구세요?', 'anxious'],
    ['아파트 안내문을 봤어요.', 'neutral'],
    ['우편물을 찾으세요?', 'friendly'],
    ['안녕하세요.', 'neutral'],
  ])('responds to %s', async (message, emotion) => {
    const state = await contact();

    const result = await api.sendDialogue(state.session_id, dialogueRequest(state, message));

    expect(result.message.role).toBe('npc');
    expect(result.message.emotion).toBe(emotion);
    expect(result.state.revision).toBe(state.revision + 1);
  });

  it('stores both player and NPC messages', async () => {
    const state = await contact();

    await api.sendDialogue(state.session_id, dialogueRequest(state));

    const history = await api.listDialogues(state.session_id);

    expect(history.map((message) => message.role)).toEqual(['npc', 'player', 'npc']);
  });

  it('does not mutate evidence or game time', async () => {
    const state = await contact();

    const result = await api.sendDialogue(state.session_id, dialogueRequest(state));

    expect(result.state.game_time).toBe(state.game_time);
    expect(result.state.evidence).toEqual(state.evidence);
    expect(result.state.chapter.id).toBe('CH00');
    expect(result.events).toEqual([]);
  });

  it('does not allow dialogue before first contact', async () => {
    const state = await api.createSession({});

    await expect(api.sendDialogue(state.session_id, dialogueRequest(state))).rejects.toMatchObject({
      code: 'NPC_NOT_AVAILABLE',
    });
  });

  it('supports the recording alternative', async () => {
    const state = await contact('first_contact_recording');

    expect(await api.listDialogues(state.session_id)).toHaveLength(1);

    await expect(api.sendDialogue(state.session_id, dialogueRequest(state))).rejects.toMatchObject({
      code: 'NPC_NOT_AVAILABLE',
    });
  });

  it('rejects empty messages', async () => {
    const state = await contact();

    await expect(
      api.sendDialogue(state.session_id, dialogueRequest(state, '   ')),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('rejects stale dialogue revisions', async () => {
    const state = await contact();

    await api.sendDialogue(state.session_id, dialogueRequest(state));

    await expect(api.sendDialogue(state.session_id, dialogueRequest(state))).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
    });
  });

  it('handles dialogue retries idempotently', async () => {
    const state = await contact();
    const request = dialogueRequest(state);

    const first = await api.sendDialogue(state.session_id, request);

    const second = await api.sendDialogue(state.session_id, request);

    expect(first).toEqual(second);

    expect(await api.listDialogues(state.session_id)).toHaveLength(3);
  });

  it('rejects reuse of dialogue IDs with different messages', async () => {
    const state = await contact();
    const request = dialogueRequest(state);

    await api.sendDialogue(state.session_id, request);

    await expect(
      api.sendDialogue(state.session_id, {
        ...request,
        message: '다른 질문',
      }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
    });
  });

  it('prevents request ID reuse across actions and dialogue', async () => {
    const state = await contact();
    const request = dialogueRequest(state);

    const response = await api.sendDialogue(state.session_id, request);

    await expect(
      api.performAction(state.session_id, {
        request_id: request.request_id,
        expected_revision: response.state.revision,
        action: {
          type: 'acknowledge_event',
          target_id: state.pending_events[0].event_id,
        },
      }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
    });
  });

  it('protects dialogue history from external mutation', async () => {
    const state = await contact();
    const history = await api.listDialogues(state.session_id);

    history[0].content = 'modified';

    const stored = await api.listDialogues(state.session_id);

    expect(stored[0].content).not.toBe('modified');
  });
});

describe('Required Evidence Assistance', () => {
  it('collects required evidence through assistance', async () => {
    let state = await api.createSession({});

    state = await act(state, 'request_assistance', 'assist_E01');

    expect(state.evidence[0].evidence_id).toBe('E01');

    state = await act(state, 'move', 'L02');

    state = await act(state, 'request_assistance', 'assist_E02');

    expect(state.evidence[1].evidence_id).toBe('E02');
  });

  it('does not bypass evidence acquisition conditions', async () => {
    let state = await api.createSession({});

    state = await act(state, 'move', 'L02');

    await expect(act(state, 'request_assistance', 'assist_E02')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });

  it('does not provide assistance for optional evidence', async () => {
    let state = await api.createSession({});

    state = await act(state, 'move', 'L02');

    await expect(act(state, 'request_assistance', 'assist_E03')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });

  it('prevents repeated assistance for acquired evidence', async () => {
    let state = await api.createSession({});

    state = await act(state, 'request_assistance', 'assist_E01');

    await expect(act(state, 'request_assistance', 'assist_E01')).rejects.toMatchObject({
      code: 'ACTION_NOT_AVAILABLE',
    });
  });
});
