import {
  createSessionSchema,
  dialogueRequestSchema,
  dialogueResponseSchema,
  type DialogueRequest,
  type DialogueMessage,
  type DialogueResponse,
  gameActionRequestSchema,
  gameStateSchema,
  type ActionResponse,
  type AvailableAction,
  type CreateSessionRequest,
  type GameActionRequest,
  type GameEvent,
  type GameState,
  type LocationId,
} from '@/types/game';

import { type GameApi, GameApiError } from '@/services/api/game/contract';

import {
  CH00_LOCATIONS,
  CH00_CONNECTIONS,
  CH00_EVIDENCE,
  CH00_REQUIRED_EVIDENCE,
  CH00_REQUIRED_EVENTS,
} from './ch00';

import { createDialogueMessage, createFirstContact, generateYujinReply } from './dialogue';

import {
  loadSessions,
  persistSessions,
  findOperation,
  type MockSession,
  type MockStorage,
} from './sessionRepository';

import {
  createEmptyInvestigation,
  revisionRequestSchema,
  investigationRequestSchema,
  investigationStateSchema,
  checkpointSchema,
  type RevisionRequest,
  type InvestigationRequest,
  type InvestigationState,
  type Checkpoint,
  type CheckpointRecord,
} from '@/types/gameSave';
function createEvent(type: GameEvent['type'], payload: GameEvent['payload'] = {}): GameEvent {
  return {
    event_id: crypto.randomUUID(),
    type,
    payload,
  };
}

function hasEvidence(state: GameState, id: string): boolean {
  return state.evidence.some((item) => item.evidence_id === id);
}

function canFinishPrologue(session: MockSession): boolean {
  return (
    CH00_REQUIRED_EVIDENCE.every((id) => hasEvidence(session.state, id)) &&
    CH00_REQUIRED_EVENTS.every((id) => session.completedEvents.has(id))
  );
}

function updateTime(state: GameState, time: string): void {
  if (time > state.game_time) {
    state.game_time = time;
  }
}

function availableActions(session: MockSession): AvailableAction[] {
  const { state, completedEvents } = session;

  if (state.chapter.id !== 'CH00') return [];

  if (state.pending_events.length > 0) {
    return [
      {
        type: 'acknowledge_event',
        target_id: state.pending_events[0].event_id,
        label: '계속',
      },
    ];
  }

  const actions: AvailableAction[] = [];

  for (const locationId of CH00_CONNECTIONS[state.location.id] ?? []) {
    const location = CH00_LOCATIONS[locationId];

    if (!location) continue;

    actions.push({
      type: 'move',
      target_id: locationId,
      label: location.name,
    });
  }

  for (const definition of Object.values(CH00_EVIDENCE)) {
    const id = definition.evidence_id;

    if (definition.location_id !== state.location.id) continue;
    if (hasEvidence(state, id)) continue;

    if (id === 'E02' && !hasEvidence(state, 'E01')) continue;
    if (id === 'E04' && !hasEvidence(state, 'E02')) continue;

    actions.push({
      type: 'inspect',
      target_id: id,
      label: definition.title,
    });
    if (definition.kind === 'required') {
      actions.push({
        type: 'request_assistance',
        target_id: `assist_${id}`,
        label: `${definition.title} 확인 도움`,
      });
    }
  }

  if (state.location.id === 'L02' && hasEvidence(state, 'E02') && !completedEvents.has('P03')) {
    actions.push(
      {
        type: 'interact',
        target_id: 'first_contact_intercom',
        label: '인터폰 확인',
      },
      {
        type: 'interact',
        target_id: 'first_contact_door',
        label: '현관문 열기',
      },
      {
        type: 'interact',
        target_id: 'first_contact_recording',
        label: '연락 종료 후 녹음 확인',
      },
    );
  }

  return actions;
}

function startPrologueTransition(session: MockSession, events: GameEvent[]): void {
  const { state, completedEvents } = session;

  if (
    state.chapter.id !== 'CH00' ||
    state.location.id !== 'L02' ||
    state.pending_events.length > 0 ||
    completedEvents.has('P05') ||
    !canFinishPrologue(session)
  ) {
    return;
  }

  const event = createEvent('cinematic_started', {
    scene_id: 'P05',
  });

  updateTime(state, '20:30');
  state.pending_events.push(event);
  events.push(event);
}

export class MockGameApi implements GameApi {
  private sessions: Map<string, MockSession>;
  private readonly storage?: MockStorage;

  constructor(storage?: MockStorage) {
    this.storage = storage;
    this.sessions = loadSessions(storage);
  }

  private commitSession(session: MockSession): void {
    const next = new Map(this.sessions);

    next.set(session.state.session_id, session);

    // 영속화 성공 이후 메모리 상태를 반영한다.
    persistSessions(next, this.storage);

    this.sessions = next;
  }

  private findSession(sessionId: string): MockSession {
    const session = this.sessions.get(sessionId);

    if (!session) {
      throw new GameApiError('SESSION_NOT_FOUND', '게임 세션을 찾을 수 없습니다.', 404);
    }

    return session;
  }

  async createSession(request: CreateSessionRequest): Promise<GameState> {
    const parsed = createSessionSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '플레이어 이름을 확인해 주세요.', 422);
    }

    const state = gameStateSchema.parse({
      session_id: crypto.randomUUID(),
      scenario_version: '1.1.0',
      revision: 0,
      status: 'active',
      player: {
        alias: parsed.data.player_alias,
      },
      chapter: {
        id: 'CH00',
        title: '프롤로그',
      },
      game_time: '20:00',
      location: CH00_LOCATIONS.L01,
      available_actions: [],
      evidence: [],
      discovered_npcs: [],
      discovered_locations: ['L01'],
      pending_events: [],
    });

    const session: MockSession = {
      state,
      completedEvents: new Set(),
      dialogueHistory: [],
      dialogueRequests: new Map(),
      checkpoints: new Map(),
      operations: new Map(),
      investigation: createEmptyInvestigation(),
      requests: new Map(),
    };

    state.available_actions = availableActions(session);

    this.commitSession(session);

    return structuredClone(state);
  }

  async listSessions(): Promise<GameState[]> {
    return Array.from(this.sessions.values(), (session) => structuredClone(session.state));
  }

  async getSession(sessionId: string): Promise<GameState> {
    return structuredClone(this.findSession(sessionId).state);
  }

  async listDialogues(sessionId: string): Promise<DialogueMessage[]> {
    return structuredClone(this.findSession(sessionId).dialogueHistory);
  }

  async sendDialogue(sessionId: string, request: DialogueRequest): Promise<DialogueResponse> {
    const session = this.findSession(sessionId);
    const parsed = dialogueRequestSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '잘못된 대화 요청입니다.', 422);
    }

    const input = parsed.data;
    const fingerprint = JSON.stringify(input);

    if (session.requests.has(input.request_id) || session.operations.has(input.request_id)) {
      throw new GameApiError('IDEMPOTENCY_CONFLICT', '이미 사용된 요청 ID입니다.', 409);
    }

    const previous = session.dialogueRequests.get(input.request_id);

    if (previous) {
      if (previous.fingerprint !== fingerprint) {
        throw new GameApiError(
          'IDEMPOTENCY_CONFLICT',
          '동일 요청 ID에 다른 대화를 사용할 수 없습니다.',
          409,
        );
      }

      return structuredClone(previous.response);
    }

    if (session.state.revision !== input.expected_revision) {
      throw new GameApiError('REVISION_CONFLICT', '게임 상태가 변경되었습니다.', 409);
    }

    const pendingEvent = session.state.pending_events[0];

    const canTalk =
      session.state.chapter.id === 'CH00' &&
      session.state.location.id === 'L02' &&
      input.npc_id === 'NPC04' &&
      pendingEvent?.payload.scene_id === 'P03' &&
      pendingEvent.payload.contact_method !== 'first_contact_recording';

    if (!canTalk) {
      throw new GameApiError('NPC_NOT_AVAILABLE', '현재 대화할 수 없는 인물입니다.', 409);
    }

    const playerMessage = createDialogueMessage(input.npc_id, 'player', input.message);

    const npcMessage = generateYujinReply(input.message);

    const nextSession = structuredClone(session);
    const nextState = nextSession.state;

    nextState.revision += 1;

    const response = dialogueResponseSchema.parse({
      state: nextState,
      message: npcMessage,
      suggested_actions: [],
      events: [],
    });

    nextSession.dialogueHistory.push(playerMessage, npcMessage);

    nextSession.dialogueRequests.set(input.request_id, {
      fingerprint,
      response: structuredClone(response),
    });

    this.commitSession(nextSession);

    return structuredClone(response);
  }

  async createCheckpoint(sessionId: string, request: RevisionRequest): Promise<Checkpoint> {
    const session = this.findSession(sessionId);
    const parsed = revisionRequestSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '잘못된 저장 요청입니다.', 422);
    }

    const input = parsed.data;
    const fingerprint = JSON.stringify(input);

    const previous = findOperation(session, input.request_id, fingerprint, 'save');

    if (previous?.kind === 'save') {
      return structuredClone(previous.response);
    }

    if (session.state.revision !== input.expected_revision) {
      throw new GameApiError('REVISION_CONFLICT', '게임 상태가 변경되었습니다.', 409);
    }

    const state = session.state;

    const metadata = checkpointSchema.parse({
      checkpoint_id: crypto.randomUUID(),
      session_id: sessionId,
      schema_version: 1,
      scenario_version: state.scenario_version,
      revision: state.revision,
      created_at: new Date().toISOString(),
      chapter_id: state.chapter.id,
      location_id: state.location.id,
      game_time: state.game_time,
    });

    const checkpoint: CheckpointRecord = {
      metadata,
      snapshot: {
        state: structuredClone(state),
        completed_events: [...session.completedEvents],
        dialogue_history: structuredClone(session.dialogueHistory),
        investigation: structuredClone(session.investigation),
      },
    };

    const next = structuredClone(session);

    next.checkpoints.set(metadata.checkpoint_id, checkpoint);

    next.operations.set(input.request_id, {
      kind: 'save',
      fingerprint,
      response: metadata,
    });

    this.commitSession(next);

    return structuredClone(metadata);
  }

  async listCheckpoints(sessionId: string): Promise<Checkpoint[]> {
    const session = this.findSession(sessionId);

    return Array.from(session.checkpoints.values(), (checkpoint) =>
      structuredClone(checkpoint.metadata),
    ).reverse();
  }

  async restoreCheckpoint(
    sessionId: string,
    checkpointId: string,
    request: RevisionRequest,
  ): Promise<GameState> {
    const session = this.findSession(sessionId);
    const parsed = revisionRequestSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '잘못된 복원 요청입니다.', 422);
    }

    const input = parsed.data;

    const fingerprint = JSON.stringify({
      ...input,
      checkpoint_id: checkpointId,
    });

    const previous = findOperation(session, input.request_id, fingerprint, 'restore');

    if (previous?.kind === 'restore') {
      return structuredClone(previous.response);
    }

    if (session.state.revision !== input.expected_revision) {
      throw new GameApiError('REVISION_CONFLICT', '게임 상태가 변경되었습니다.', 409);
    }

    const checkpoint = session.checkpoints.get(checkpointId);

    if (!checkpoint) {
      throw new GameApiError('CHECKPOINT_NOT_FOUND', '저장 기록을 찾을 수 없습니다.', 404);
    }

    if (checkpoint.metadata.scenario_version !== session.state.scenario_version) {
      throw new GameApiError('SAVE_VERSION_UNSUPPORTED', '지원하지 않는 시나리오 버전입니다.', 409);
    }

    const next = structuredClone(session);

    next.state = structuredClone(checkpoint.snapshot.state);

    // 복원 이후에도 revision은 항상 증가한다.
    next.state.revision = session.state.revision + 1;

    next.completedEvents = new Set(checkpoint.snapshot.completed_events);

    next.dialogueHistory = structuredClone(checkpoint.snapshot.dialogue_history);

    next.investigation = structuredClone(checkpoint.snapshot.investigation);

    next.investigation.revision = session.investigation.revision + 1;

    next.state.available_actions = availableActions(next);

    next.operations.set(input.request_id, {
      kind: 'restore',
      fingerprint,
      response: structuredClone(next.state),
    });

    this.commitSession(next);

    return structuredClone(next.state);
  }

  async getInvestigation(sessionId: string): Promise<InvestigationState> {
    return structuredClone(this.findSession(sessionId).investigation);
  }

  async saveInvestigation(
    sessionId: string,
    request: InvestigationRequest,
  ): Promise<InvestigationState> {
    const session = this.findSession(sessionId);

    const parsed = investigationRequestSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '잘못된 수사 기록입니다.', 422);
    }

    const input = parsed.data;
    const fingerprint = JSON.stringify(input);

    const previous = findOperation(session, input.request_id, fingerprint, 'investigation');

    if (previous?.kind === 'investigation') {
      return structuredClone(previous.response);
    }

    if (session.investigation.revision !== input.expected_revision) {
      throw new GameApiError('REVISION_CONFLICT', '수사 기록이 변경되었습니다.', 409);
    }

    const nodeIds = new Set(input.nodes.map((node) => node.id));

    const edgeIds = new Set(input.edges.map((edge) => edge.id));

    const noteIds = new Set(input.notes.map((note) => note.id));

    const acquiredEvidence = new Set(
      session.state.evidence.map((evidence) => evidence.evidence_id),
    );

    const discoveredNpcs = new Set<string>(session.state.discovered_npcs);

    const invalidNodes = input.nodes.some((node) => {
      if (node.type === 'npc') {
        return !node.reference_id || !discoveredNpcs.has(node.reference_id);
      }

      if (node.type === 'evidence') {
        return !node.reference_id || !acquiredEvidence.has(node.reference_id);
      }

      return node.reference_id !== null;
    });

    const invalidEdges = input.edges.some(
      (edge) =>
        !nodeIds.has(edge.source) ||
        !nodeIds.has(edge.target) ||
        edge.source === edge.target ||
        edge.evidence_ids.some((id) => !acquiredEvidence.has(id)),
    );

    if (
      invalidNodes ||
      invalidEdges ||
      nodeIds.size !== input.nodes.length ||
      edgeIds.size !== input.edges.length ||
      noteIds.size !== input.notes.length
    ) {
      throw new GameApiError('VALIDATION_ERROR', '유효하지 않은 관계 또는 증거입니다.', 422);
    }

    const next = structuredClone(session);

    next.investigation = investigationStateSchema.parse({
      revision: session.investigation.revision + 1,
      nodes: input.nodes,
      edges: input.edges,
      notes: input.notes,
    });

    next.operations.set(input.request_id, {
      kind: 'investigation',
      fingerprint,
      response: structuredClone(next.investigation),
    });

    this.commitSession(next);

    return structuredClone(next.investigation);
  }

  async performAction(sessionId: string, request: GameActionRequest): Promise<ActionResponse> {
    const original = this.findSession(sessionId);

    const parsed = gameActionRequestSchema.safeParse(request);

    if (!parsed.success) {
      throw new GameApiError('VALIDATION_ERROR', '잘못된 행동 요청입니다.', 422);
    }

    const input = parsed.data;
    const fingerprint = JSON.stringify(input);
    if (
      original.dialogueRequests.has(input.request_id) ||
      original.operations.has(input.request_id)
    ) {
      throw new GameApiError('IDEMPOTENCY_CONFLICT', '이미 사용된 요청 ID입니다.', 409);
    }

    const previous = original.requests.get(input.request_id);

    // 동일 요청의 재시도는 현재 revision 검증보다 먼저 처리한다.
    if (previous) {
      if (previous.fingerprint !== fingerprint) {
        throw new GameApiError(
          'IDEMPOTENCY_CONFLICT',
          '동일 요청 ID에 다른 행동을 사용할 수 없습니다.',
          409,
        );
      }

      return structuredClone(previous.response);
    }

    if (input.expected_revision !== original.state.revision) {
      throw new GameApiError('REVISION_CONFLICT', '게임 상태가 변경되었습니다.', 409);
    }

    const allowed = availableActions(original).some(
      (action) => action.type === input.action.type && action.target_id === input.action.target_id,
    );

    if (!allowed) {
      throw new GameApiError('ACTION_NOT_AVAILABLE', '현재 실행할 수 없는 행동입니다.', 409);
    }

    // 검증이 끝난 복제본만 변경하고 성공 시 원본에 반영한다.
    const session = structuredClone(original);

    const events: GameEvent[] = [];
    const { state, completedEvents } = session;
    const { type, target_id: targetId } = input.action;

    if (type === 'move') {
      const location = CH00_LOCATIONS[targetId as LocationId];

      if (!location) {
        throw new GameApiError('INVALID_ACTION', '존재하지 않는 장소입니다.', 422);
      }

      state.location = structuredClone(location);

      if (!state.discovered_locations.includes(location.id)) {
        state.discovered_locations.push(location.id);
      }

      events.push(
        createEvent('location_changed', {
          location_id: location.id,
        }),
      );
    }

    if (type === 'inspect' || type === 'request_assistance') {
      const evidenceId =
        type === 'request_assistance' ? targetId.replace(/^assist_/, '') : targetId;

      const definition = CH00_EVIDENCE[evidenceId];

      if (evidenceId === 'E01') completedEvents.add('P01');

      if (evidenceId === 'E02') {
        completedEvents.add('P02');
        updateTime(state, '20:10');
      }

      if (evidenceId === 'E04') {
        completedEvents.add('P04');
        updateTime(state, '20:25');
      }

      const snapshot =
        evidenceId === 'E01' || evidenceId === 'E04' ? { player_alias: state.player.alias } : {};

      state.evidence.push({
        evidence_id: definition.evidence_id,
        title: definition.title,
        kind: definition.kind,
        image_asset_id: definition.image_asset_id,
        acquired_chapter_id: state.chapter.id,
        acquired_game_time: state.game_time,
        snapshot: structuredClone(snapshot),
        overlay_values: structuredClone(snapshot),
      });

      events.push(
        createEvent('evidence_acquired', {
          evidence_id: evidenceId,
        }),
      );
    }

    if (type === 'interact') {
      updateTime(state, '20:15');

      session.dialogueHistory.push(createFirstContact(targetId === 'first_contact_recording'));

      if (!state.discovered_npcs.includes('NPC04')) {
        state.discovered_npcs.push('NPC04');
      }

      const event = createEvent('dialogue_started', {
        scene_id: 'P03',
        npc_id: 'NPC04',
        contact_method: targetId,
      });

      state.pending_events.push(event);
      events.push(event);
    }

    if (type === 'acknowledge_event') {
      const event = state.pending_events.shift();

      if (event?.payload.scene_id === 'P03') {
        completedEvents.add('P03');
      }

      if (event?.payload.scene_id === 'P05') {
        completedEvents.add('P05');

        state.chapter = {
          id: 'CH01',
          title: '옆집 사람',
        };

        events.push(
          createEvent('chapter_changed', {
            chapter_id: 'CH01',
          }),
        );
      }
    }

    startPrologueTransition(session, events);

    state.revision += 1;
    state.available_actions = availableActions(session);

    const response: ActionResponse = {
      state: gameStateSchema.parse(state),
      events,
    };

    session.requests.set(input.request_id, {
      fingerprint,
      response: structuredClone(response),
    });

    this.commitSession(session);

    return structuredClone(response);
  }
}
