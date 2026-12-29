import axios from 'axios';
import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { env } from '@/constants/env';

import {
  createSessionSchema,
  gameStateSchema,
  gameActionRequestSchema,
  actionResponseSchema,
  dialogueRequestSchema,
  dialogueMessageSchema,
  dialogueResponseSchema,
  type CreateSessionRequest,
  type GameActionRequest,
  type DialogueRequest,
} from '@/types/game';

import {
  revisionRequestSchema,
  checkpointSchema,
  investigationStateSchema,
  investigationRequestSchema,
  type RevisionRequest,
  type InvestigationRequest,
} from '@/types/gameSave';

import { type GameApi, GameApiError } from './contract';

import { successEnvelopeSchema, errorEnvelopeSchema } from './envelope';

function validateInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);

  if (!parsed.success) {
    throw new GameApiError('VALIDATION_ERROR', '요청 데이터가 올바르지 않습니다.', 422);
  }

  return parsed.data;
}

function sessionPath(sessionId: string): string {
  const id = validateInput(z.string().uuid(), sessionId);

  return `/v1/sessions/${id}`;
}

export class RealGameApi implements GameApi {
  private async request<T>(
    schema: z.ZodType<T>,
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    data?: unknown,
  ): Promise<T> {
    try {
      const response = await apiClient.request<unknown>({
        method,
        url,
        data,
      });

      const parsed = successEnvelopeSchema(schema).safeParse(response.data);

      if (!parsed.success) {
        throw new GameApiError('INVALID_RESPONSE', '서버 응답 형식이 올바르지 않습니다.', 502);
      }

      return parsed.data.data;
    } catch (error) {
      if (error instanceof GameApiError) {
        throw error;
      }

      if (axios.isAxiosError(error)) {
        if (!error.response) {
          throw new GameApiError('NETWORK_ERROR', '게임 서버에 연결할 수 없습니다.', 503);
        }

        const parsed = errorEnvelopeSchema.safeParse(error.response.data);

        if (parsed.success) {
          throw new GameApiError(
            parsed.data.error.code,
            parsed.data.error.message,
            error.response.status,
          );
        }

        throw new GameApiError(
          'HTTP_ERROR',
          `서버 요청에 실패했습니다. (${error.response.status})`,
          error.response.status,
        );
      }

      throw new GameApiError('INTERNAL_ERROR', '예기치 않은 오류가 발생했습니다.', 500);
    }
  }

  async createSession(request: CreateSessionRequest) {
    return this.request(
      gameStateSchema,
      'POST',
      '/v1/sessions',
      validateInput(createSessionSchema, request),
    );
  }

  async listSessions() {
    return this.request(z.array(gameStateSchema), 'GET', '/v1/sessions');
  }

  async getSession(sessionId: string) {
    return this.request(gameStateSchema, 'GET', sessionPath(sessionId));
  }

  async performAction(sessionId: string, request: GameActionRequest) {
    return this.request(
      actionResponseSchema,
      'POST',
      `${sessionPath(sessionId)}/actions`,
      validateInput(gameActionRequestSchema, request),
    );
  }

  async sendDialogue(sessionId: string, request: DialogueRequest) {
    return this.request(
      dialogueResponseSchema,
      'POST',
      `${sessionPath(sessionId)}/dialogues`,
      validateInput(dialogueRequestSchema, request),
    );
  }

  async streamDialogue(
    sessionId: string,
    request: DialogueRequest,
    onText: (text: string) => void,
  ) {
    const input = validateInput(dialogueRequestSchema, request);
    const url = env.VITE_API_BASE_URL + sessionPath(sessionId) + '/dialogues/stream';

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(env.VITE_API_TIMEOUT),
      });

      if (!response.ok) {
        const { error } = errorEnvelopeSchema.parse(await response.json());
        throw new GameApiError(error.code, error.message, response.status);
      }

      const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      let text = '';

      while (reader) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const row: unknown = JSON.parse(line);
          const chunk = z.object({ delta: z.string() }).safeParse(row);
          if (!chunk.success) return successEnvelopeSchema(dialogueResponseSchema).parse(row).data;
          text += chunk.data.delta;
          onText(text);
        }
      }
    } catch (error) {
      if (error instanceof GameApiError) throw error;
    }

    // 연결이 끊긴 경우 동일 요청 ID로 확정된 응답을 다시 조회한다.
    return this.sendDialogue(sessionId, input);
  }

  async listDialogues(sessionId: string) {
    return this.request(
      z.array(dialogueMessageSchema),
      'GET',
      `${sessionPath(sessionId)}/dialogues`,
    );
  }

  async createCheckpoint(sessionId: string, request: RevisionRequest) {
    return this.request(
      checkpointSchema,
      'POST',
      `${sessionPath(sessionId)}/checkpoints`,
      validateInput(revisionRequestSchema, request),
    );
  }

  async listCheckpoints(sessionId: string) {
    return this.request(z.array(checkpointSchema), 'GET', `${sessionPath(sessionId)}/checkpoints`);
  }

  async restoreCheckpoint(sessionId: string, checkpointId: string, request: RevisionRequest) {
    const id = validateInput(z.string().uuid(), checkpointId);

    return this.request(
      gameStateSchema,
      'POST',
      `${sessionPath(sessionId)}/checkpoints/${id}/restore`,
      validateInput(revisionRequestSchema, request),
    );
  }

  async getInvestigation(sessionId: string) {
    return this.request(investigationStateSchema, 'GET', `${sessionPath(sessionId)}/investigation`);
  }

  async saveInvestigation(sessionId: string, request: InvestigationRequest) {
    return this.request(
      investigationStateSchema,
      'PUT',
      `${sessionPath(sessionId)}/investigation`,
      validateInput(investigationRequestSchema, request),
    );
  }
}
