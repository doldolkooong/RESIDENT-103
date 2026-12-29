import { z } from 'zod';

export const chapterIdSchema = z.enum(['CH00', 'CH01', 'CH02', 'CH03', 'CH04', 'CH05']);

export const locationIdSchema = z.enum([
  'L01',
  'L02',
  'L03',
  'L04',
  'L05',
  'L06',
  'L07',
  'L08',
  'L09',
  'L10',
  'L11',
  'L12',
]);

export const evidenceIdSchema = z.string().regex(/^E(0[1-9]|[12][0-9]|30)$/);

export const npcIdSchema = z.enum(['NPC01', 'NPC02', 'NPC03', 'NPC04', 'NPC05']);

export const gameTimeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const createSessionSchema = z
  .object({
    player_alias: z.string().trim().max(20).default(''),
  })
  .strict()
  .transform((data) => ({
    player_alias: data.player_alias || '204호 입주민',
  }));

export const actionTypeSchema = z.enum([
  'move',
  'inspect',
  'interact',
  'confirm',
  'acknowledge_event',
  'request_assistance',
]);

export const gameActionSchema = z
  .object({
    type: actionTypeSchema,
    target_id: z.string().min(1).max(100),
  })
  .strict();

export const availableActionSchema = gameActionSchema.extend({
  label: z.string(),
});

export const gameActionRequestSchema = z
  .object({
    request_id: z.string().uuid(),
    expected_revision: z.number().int().nonnegative(),
    action: gameActionSchema,
  })
  .strict();

export const evidenceSchema = z.object({
  evidence_id: evidenceIdSchema,
  title: z.string(),
  kind: z.enum(['required', 'branch', 'hidden']),
  image_asset_id: z.string().nullable(),
  acquired_chapter_id: chapterIdSchema,
  acquired_game_time: gameTimeSchema,
  snapshot: z.record(z.string(), z.unknown()),
  overlay_values: z.record(z.string(), z.unknown()),
});

export const gameEventSchema = z.object({
  event_id: z.string().uuid(),
  type: z.enum([
    'location_changed',
    'evidence_acquired',
    'dialogue_started',
    'horror_triggered',
    'chapter_changed',
    'cinematic_started',
    'notification',
    'ending_reached',
  ]),
  payload: z.record(z.string(), z.unknown()),
});

export const gameStateSchema = z.object({
  session_id: z.string().uuid(),
  scenario_version: z.string(),
  revision: z.number().int().nonnegative(),
  status: z.enum(['active', 'completed']),

  player: z.object({
    alias: z.string(),
  }),

  chapter: z.object({
    id: chapterIdSchema,
    title: z.string(),
  }),

  game_time: gameTimeSchema,

  location: z.object({
    id: locationIdSchema,
    name: z.string(),
    background_asset_id: z.string(),
  }),

  available_actions: z.array(availableActionSchema),
  evidence: z.array(evidenceSchema),
  discovered_npcs: z.array(npcIdSchema),
  discovered_locations: z.array(locationIdSchema),
  pending_events: z.array(gameEventSchema),
  ending: z.object({ id: z.string(), title: z.string(), scenes: z.array(z.string()) }).nullish(),
});

export const actionResponseSchema = z.object({
  state: gameStateSchema,
  events: z.array(gameEventSchema),
});

export type LocationId = z.infer<typeof locationIdSchema>;
export type ChapterId = z.infer<typeof chapterIdSchema>;
export type NpcId = z.infer<typeof npcIdSchema>;
export type GameState = z.infer<typeof gameStateSchema>;
export type GameAction = z.infer<typeof gameActionSchema>;
export type AvailableAction = z.infer<typeof availableActionSchema>;
export type GameEvent = z.infer<typeof gameEventSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type CreateSessionRequest = z.input<typeof createSessionSchema>;
export type GameActionRequest = z.infer<typeof gameActionRequestSchema>;
export type ActionResponse = z.infer<typeof actionResponseSchema>;

export const dialogueRequestSchema = z
  .object({
    request_id: z.string().uuid(),
    expected_revision: z.number().int().nonnegative(),
    npc_id: npcIdSchema,
    message: z.string().trim().min(1).max(1000),
    evidence_id: evidenceIdSchema.optional(),
  })
  .strict();

export const dialogueMessageSchema = z.object({
  message_id: z.string().uuid(),
  npc_id: npcIdSchema,
  role: z.enum(['player', 'npc']),
  content: z.string().min(1),
  emotion: z
    .enum(['neutral', 'friendly', 'anxious', 'confused', 'afraid', 'sad', 'angry'])
    .nullable(),
  portrait_asset_id: z.string().nullable(),
});

export const dialogueResponseSchema = z.object({
  state: gameStateSchema,
  message: dialogueMessageSchema,
  suggested_actions: z.array(availableActionSchema),
  events: z.array(gameEventSchema),
});

export type DialogueRequest = z.infer<typeof dialogueRequestSchema>;
export type DialogueMessage = z.infer<typeof dialogueMessageSchema>;
export type DialogueResponse = z.infer<typeof dialogueResponseSchema>;
