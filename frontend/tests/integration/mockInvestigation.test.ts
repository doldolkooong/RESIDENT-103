import { beforeEach, describe, expect, it } from 'vitest';

import { MockGameApi } from '@/mocks/game/mockGameApi';

import type { InvestigationRequest } from '@/types/gameSave';

let api: MockGameApi;

beforeEach(() => {
  localStorage.clear();
  api = new MockGameApi(localStorage);
});

function request(revision = 0): InvestigationRequest {
  return {
    request_id: crypto.randomUUID(),
    expected_revision: revision,
    nodes: [
      {
        id: 'note-1',
        type: 'note',
        reference_id: null,
        label: '플레이어 추론',
        position: { x: 100, y: 200 },
      },
    ],
    edges: [],
    notes: [
      {
        id: 'memo-1',
        content: '205호를 추가 조사해야 한다.',
      },
    ],
  };
}

describe('Investigation Board', () => {
  it('initializes an empty investigation', async () => {
    const state = await api.createSession({});

    const board = await api.getInvestigation(state.session_id);

    expect(board).toEqual({
      revision: 0,
      nodes: [],
      edges: [],
      notes: [],
    });
  });

  it('saves player hypotheses independently', async () => {
    const state = await api.createSession({});

    const board = await api.saveInvestigation(state.session_id, request());

    expect(board.nodes).toHaveLength(1);
    expect(board.revision).toBe(1);

    expect(await api.getSession(state.session_id)).toEqual(state);
  });

  it('rejects stale investigation revisions', async () => {
    const state = await api.createSession({});

    await api.saveInvestigation(state.session_id, request());

    await expect(api.saveInvestigation(state.session_id, request())).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
    });
  });

  it('rejects undiscovered evidence references', async () => {
    const state = await api.createSession({});
    const input = request();

    input.nodes[0].type = 'evidence';
    input.nodes[0].reference_id = 'E28';

    await expect(api.saveInvestigation(state.session_id, input)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('accepts acquired evidence references', async () => {
    const state = await api.createSession({});

    await api.performAction(state.session_id, {
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,
      action: {
        type: 'inspect',
        target_id: 'E01',
      },
    });

    const input = request();

    input.nodes[0].type = 'evidence';
    input.nodes[0].reference_id = 'E01';

    const saved = await api.saveInvestigation(state.session_id, input);

    expect(saved.nodes[0].reference_id).toBe('E01');
  });

  it('rejects edges with missing endpoints', async () => {
    const state = await api.createSession({});
    const input = request();

    input.edges.push({
      id: 'edge-1',
      source: 'note-1',
      target: 'unknown-node',
      label: '의심',
      evidence_ids: [],
      memo: '',
    });

    await expect(api.saveInvestigation(state.session_id, input)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('rejects duplicate node IDs', async () => {
    const state = await api.createSession({});
    const input = request();

    input.nodes.push(structuredClone(input.nodes[0]));

    await expect(api.saveInvestigation(state.session_id, input)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('persists investigation records', async () => {
    const state = await api.createSession({});

    const saved = await api.saveInvestigation(state.session_id, request());

    const reopened = new MockGameApi(localStorage);

    expect(await reopened.getInvestigation(state.session_id)).toEqual(saved);
  });

  it('deduplicates investigation requests', async () => {
    const state = await api.createSession({});
    const input = request();

    const first = await api.saveInvestigation(state.session_id, input);

    const second = await api.saveInvestigation(state.session_id, input);

    expect(first).toEqual(second);
  });

  it('restores investigation snapshots', async () => {
    const state = await api.createSession({});

    const first = await api.saveInvestigation(state.session_id, request());

    const checkpoint = await api.createCheckpoint(state.session_id, {
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,
    });

    const changed = request(first.revision);
    changed.notes[0].content = '새로운 추론';

    await api.saveInvestigation(state.session_id, changed);

    await api.restoreCheckpoint(state.session_id, checkpoint.checkpoint_id, {
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,
    });

    const restored = await api.getInvestigation(state.session_id);

    expect(restored.notes).toEqual(first.notes);
    expect(restored.revision).toBe(3);
  });
});
