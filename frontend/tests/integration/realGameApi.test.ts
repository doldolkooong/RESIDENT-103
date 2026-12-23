import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AxiosError } from 'axios';
import { apiClient } from '@/services/api/client';
import { RealGameApi } from '@/services/api/game/realGameApi';
import { MockGameApi } from '@/mocks/game/mockGameApi';

import type { GameState } from '@/types/game';
import type { GameApi } from '@/services/api/game/contract';

const requestId = crypto.randomUUID();
const checkpointId = crypto.randomUUID();

let api: RealGameApi;
let state: GameState;

beforeEach(async () => {
  api = new RealGameApi();
  state = await new MockGameApi().createSession({});
});

function envelope(data: unknown) {
  return {
    success: true,
    data,
    meta: {
      request_id: requestId,
    },
  };
}

function revision() {
  return {
    request_id: requestId,
    expected_revision: 0,
  };
}

function checkpoint() {
  return {
    checkpoint_id: checkpointId,
    session_id: state.session_id,
    schema_version: 1,
    scenario_version: '1.1.0',
    revision: 0,
    created_at: '2026-12-23T00:00:00.000Z',
    chapter_id: 'CH00',
    location_id: 'L01',
    game_time: '20:00',
  };
}

function investigation() {
  return {
    revision: 0,
    nodes: [],
    edges: [],
    notes: [],
  };
}

function dialogue() {
  return {
    message_id: requestId,
    npc_id: 'NPC04',
    role: 'npc',
    content: '안녕하세요.',
    emotion: 'neutral',
    portrait_asset_id: null,
  };
}

interface EndpointCase {
  name: string;
  method: string;
  path: () => string;
  body?: () => unknown;
  response: () => unknown;
  execute: (api: GameApi) => Promise<unknown>;
}

const endpoints: EndpointCase[] = [
  {
    name: 'createSession',
    method: 'POST',
    path: () => '/v1/sessions',
    body: () => ({
      player_alias: '204호 입주민',
    }),
    response: () => state,
    execute: (api) => api.createSession({}),
  },
  {
    name: 'listSessions',
    method: 'GET',
    path: () => '/v1/sessions',
    response: () => [state],
    execute: (api) => api.listSessions(),
  },
  {
    name: 'getSession',
    method: 'GET',
    path: () => `/v1/sessions/${state.session_id}`,
    response: () => state,
    execute: (api) => api.getSession(state.session_id),
  },
  {
    name: 'performAction',
    method: 'POST',
    path: () => `/v1/sessions/${state.session_id}/actions`,
    body: () => ({
      ...revision(),
      action: {
        type: 'inspect',
        target_id: 'E01',
      },
    }),
    response: () => ({
      state,
      events: [],
    }),
    execute: (api) =>
      api.performAction(state.session_id, {
        ...revision(),
        action: {
          type: 'inspect',
          target_id: 'E01',
        },
      }),
  },
  {
    name: 'sendDialogue',
    method: 'POST',
    path: () => `/v1/sessions/${state.session_id}/dialogues`,
    body: () => ({
      ...revision(),
      npc_id: 'NPC04',
      message: '안녕하세요.',
    }),
    response: () => ({
      state,
      message: dialogue(),
      suggested_actions: [],
      events: [],
    }),
    execute: (api) =>
      api.sendDialogue(state.session_id, {
        ...revision(),
        npc_id: 'NPC04',
        message: '안녕하세요.',
      }),
  },
  {
    name: 'listDialogues',
    method: 'GET',
    path: () => `/v1/sessions/${state.session_id}/dialogues`,
    response: () => [dialogue()],
    execute: (api) => api.listDialogues(state.session_id),
  },
  {
    name: 'createCheckpoint',
    method: 'POST',
    path: () => `/v1/sessions/${state.session_id}/checkpoints`,
    body: revision,
    response: checkpoint,
    execute: (api) => api.createCheckpoint(state.session_id, revision()),
  },
  {
    name: 'listCheckpoints',
    method: 'GET',
    path: () => `/v1/sessions/${state.session_id}/checkpoints`,
    response: () => [checkpoint()],
    execute: (api) => api.listCheckpoints(state.session_id),
  },
  {
    name: 'restoreCheckpoint',
    method: 'POST',
    path: () => `/v1/sessions/${state.session_id}/checkpoints/${checkpointId}/restore`,
    body: revision,
    response: () => state,
    execute: (api) => api.restoreCheckpoint(state.session_id, checkpointId, revision()),
  },
  {
    name: 'getInvestigation',
    method: 'GET',
    path: () => `/v1/sessions/${state.session_id}/investigation`,
    response: investigation,
    execute: (api) => api.getInvestigation(state.session_id),
  },
  {
    name: 'saveInvestigation',
    method: 'PUT',
    path: () => `/v1/sessions/${state.session_id}/investigation`,
    body: () => ({
      ...revision(),
      nodes: [],
      edges: [],
      notes: [],
    }),
    response: investigation,
    execute: (api) =>
      api.saveInvestigation(state.session_id, {
        ...revision(),
        nodes: [],
        edges: [],
        notes: [],
      }),
  },
];

describe('Real Game API', () => {
  it.each(endpoints)('maps $name to its endpoint', async (endpoint) => {
    const response = endpoint.response();

    const request = vi.spyOn(apiClient, 'request').mockResolvedValue({
      data: envelope(response),
    });

    expect(await endpoint.execute(api)).toEqual(response);

    expect(request).toHaveBeenCalledWith({
      method: endpoint.method,
      url: endpoint.path(),
      data: endpoint.body?.(),
    });
  });

  it('rejects invalid requests before sending', async () => {
    const request = vi.spyOn(apiClient, 'request');

    await expect(
      api.createSession({
        player_alias: 'a'.repeat(21),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects invalid session IDs', async () => {
    const request = vi.spyOn(apiClient, 'request');

    await expect(api.getSession('../invalid')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects malformed server responses', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValue({
      data: envelope({
        revision: 'invalid',
      }),
    });

    await expect(api.getSession(state.session_id)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('maps structured server errors', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          success: false,
          error: {
            code: 'REVISION_CONFLICT',
            message: '게임 상태가 변경되었습니다.',
          },
          meta: {
            request_id: requestId,
          },
        },
      },
    });

    await expect(api.getSession(state.session_id)).rejects.toMatchObject({
      code: 'REVISION_CONFLICT',
      status: 409,
    });
  });

  it('handles unstructured HTTP errors', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 502,
        data: 'Bad Gateway',
      },
    });

    await expect(api.getSession(state.session_id)).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      status: 502,
    });
  });

  it('handles connection failures', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValue(new AxiosError('Network error'));

    await expect(api.getSession(state.session_id)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('handles unexpected internal errors', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValue(new Error('Unexpected'));

    await expect(api.getSession(state.session_id)).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
  });
});
