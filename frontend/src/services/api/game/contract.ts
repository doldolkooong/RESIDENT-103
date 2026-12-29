import type {
  ActionResponse,
  CreateSessionRequest,
  DialogueRequest,
  DialogueMessage,
  DialogueResponse,
  GameActionRequest,
  GameState,
} from '@/types/game';

import type {
  Checkpoint,
  RevisionRequest,
  InvestigationState,
  InvestigationRequest,
} from '@/types/gameSave';

export interface GameApi {
  createCheckpoint(sessionId: string, request: RevisionRequest): Promise<Checkpoint>;

  listCheckpoints(sessionId: string): Promise<Checkpoint[]>;

  restoreCheckpoint(
    sessionId: string,
    checkpointId: string,
    request: RevisionRequest,
  ): Promise<GameState>;

  getInvestigation(sessionId: string): Promise<InvestigationState>;

  saveInvestigation(sessionId: string, request: InvestigationRequest): Promise<InvestigationState>;

  sendDialogue(sessionId: string, request: DialogueRequest): Promise<DialogueResponse>;
  streamDialogue?(
    sessionId: string,
    request: DialogueRequest,
    onText: (text: string) => void,
  ): Promise<DialogueResponse>;

  listDialogues(sessionId: string): Promise<DialogueMessage[]>;
  createSession(request: CreateSessionRequest): Promise<GameState>;

  listSessions(): Promise<GameState[]>;

  getSession(sessionId: string): Promise<GameState>;

  performAction(sessionId: string, request: GameActionRequest): Promise<ActionResponse>;
}

export const gameErrorCodes = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'SESSION_NOT_FOUND',
  'SESSION_FORBIDDEN',
  'INVALID_ACTION',
  'LOCATION_LOCKED',
  'ACTION_NOT_AVAILABLE',
  'NPC_NOT_AVAILABLE',
  'REVISION_CONFLICT',
  'IDEMPOTENCY_CONFLICT',
  'CHECKPOINT_NOT_FOUND',
  'SAVE_VERSION_UNSUPPORTED',
  'RATE_LIMIT_EXCEEDED',
  'AI_SERVICE_UNAVAILABLE',
  'STORAGE_ERROR',
  'NETWORK_ERROR',
  'INVALID_RESPONSE',
  'HTTP_ERROR',
  'INTERNAL_ERROR',
] as const;

export type GameErrorCode = (typeof gameErrorCodes)[number];

export class GameApiError extends Error {
  public readonly code: GameErrorCode;
  public readonly status: number;

  constructor(code: GameErrorCode, message: string, status: number) {
    super(message);

    this.name = 'GameApiError';
    this.code = code;
    this.status = status;
  }
}
