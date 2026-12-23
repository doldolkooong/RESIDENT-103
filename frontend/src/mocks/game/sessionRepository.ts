import { z } from 'zod';

import {
  gameStateSchema,
  actionResponseSchema,
  dialogueResponseSchema,
  dialogueMessageSchema,
} from '@/types/game';

import {
  checkpointSchema,
  checkpointRecordSchema,
  investigationStateSchema,
} from '@/types/gameSave';

import { GameApiError } from '@/services/api/game/contract';

export const MOCK_STORAGE_KEY = 'resident-103:mock-sessions:v1';

export type MockStorage = Pick<Storage, 'getItem' | 'setItem'>;

const actionReceiptSchema = z.object({
  fingerprint: z.string(),
  response: actionResponseSchema,
});

const dialogueReceiptSchema = z.object({
  fingerprint: z.string(),
  response: dialogueResponseSchema,
});

const operationReceiptSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('save'),
    fingerprint: z.string(),
    response: checkpointSchema,
  }),
  z.object({
    kind: z.literal('restore'),
    fingerprint: z.string(),
    response: gameStateSchema,
  }),
  z.object({
    kind: z.literal('investigation'),
    fingerprint: z.string(),
    response: investigationStateSchema,
  }),
]);

const storedSessionSchema = z.object({
  state: gameStateSchema,
  completedEvents: z.array(z.string()),

  dialogueHistory: z.array(dialogueMessageSchema),

  requests: z.array(z.tuple([z.string().uuid(), actionReceiptSchema])),

  dialogueRequests: z.array(z.tuple([z.string().uuid(), dialogueReceiptSchema])),

  checkpoints: z.array(z.tuple([z.string().uuid(), checkpointRecordSchema])),

  operations: z.array(z.tuple([z.string().uuid(), operationReceiptSchema])),

  investigation: investigationStateSchema,
});

const storageSchema = z.object({
  version: z.literal(1),
  sessions: z.array(storedSessionSchema),
});

type StoredSession = z.infer<typeof storedSessionSchema>;

export type OperationReceipt = z.infer<typeof operationReceiptSchema>;

export type MockSession = Omit<
  StoredSession,
  'completedEvents' | 'requests' | 'dialogueRequests' | 'checkpoints' | 'operations'
> & {
  completedEvents: Set<string>;

  requests: Map<string, z.infer<typeof actionReceiptSchema>>;

  dialogueRequests: Map<string, z.infer<typeof dialogueReceiptSchema>>;

  checkpoints: Map<string, z.infer<typeof checkpointRecordSchema>>;

  operations: Map<string, OperationReceipt>;
};

export function loadSessions(storage?: MockStorage): Map<string, MockSession> {
  if (!storage) return new Map();

  try {
    const raw = storage.getItem(MOCK_STORAGE_KEY);

    if (raw === null) return new Map();

    const data = storageSchema.parse(JSON.parse(raw));

    return new Map(
      data.sessions.map((session) => [
        session.state.session_id,
        {
          ...session,
          completedEvents: new Set(session.completedEvents),
          requests: new Map(session.requests),
          dialogueRequests: new Map(session.dialogueRequests),
          checkpoints: new Map(session.checkpoints),
          operations: new Map(session.operations),
        },
      ]),
    );
  } catch {
    throw new GameApiError('STORAGE_ERROR', '저장 데이터를 읽을 수 없습니다.', 503);
  }
}

export function persistSessions(sessions: Map<string, MockSession>, storage?: MockStorage): void {
  if (!storage) return;

  try {
    const data = {
      version: 1,
      sessions: Array.from(sessions.values(), (session) => ({
        ...session,
        completedEvents: [...session.completedEvents],
        requests: [...session.requests],
        dialogueRequests: [...session.dialogueRequests],
        checkpoints: [...session.checkpoints],
        operations: [...session.operations],
      })),
    };

    storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    throw new GameApiError('STORAGE_ERROR', '저장 공간에 데이터를 기록할 수 없습니다.', 503);
  }
}

export function findOperation(
  session: MockSession,
  requestId: string,
  fingerprint: string,
  kind: OperationReceipt['kind'],
): OperationReceipt | undefined {
  const previous = session.operations.get(requestId);

  if (
    session.requests.has(requestId) ||
    session.dialogueRequests.has(requestId) ||
    (previous && (previous.kind !== kind || previous.fingerprint !== fingerprint))
  ) {
    throw new GameApiError('IDEMPOTENCY_CONFLICT', '이미 사용된 요청 ID입니다.', 409);
  }

  return previous;
}
