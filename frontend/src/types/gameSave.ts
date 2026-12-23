import { z } from 'zod';
import {
  chapterIdSchema,
  locationIdSchema,
  gameTimeSchema,
  gameStateSchema,
  dialogueMessageSchema,
  evidenceIdSchema,
} from './game';

export const revisionRequestSchema = z
  .object({
    request_id: z.string().uuid(),
    expected_revision: z.number().int().nonnegative(),
  })
  .strict();

const graphIdSchema = z.string().min(1).max(100);

export const investigationNodeSchema = z.object({
  id: graphIdSchema,
  type: z.enum(['npc', 'evidence', 'note']),
  reference_id: z.string().max(100).nullable(),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  label: z.string().max(200),
});

export const investigationEdgeSchema = z.object({
  id: graphIdSchema,
  source: graphIdSchema,
  target: graphIdSchema,
  label: z.string().max(200),
  evidence_ids: z.array(evidenceIdSchema).max(30),
  memo: z.string().max(2000),
});

export const investigationNoteSchema = z.object({
  id: graphIdSchema,
  content: z.string().max(2000),
});

export const investigationDataSchema = z.object({
  nodes: z.array(investigationNodeSchema).max(100),
  edges: z.array(investigationEdgeSchema).max(200),
  notes: z.array(investigationNoteSchema).max(100),
});

export const investigationStateSchema = investigationDataSchema.extend({
  revision: z.number().int().nonnegative(),
});

export const investigationRequestSchema = investigationDataSchema
  .extend({
    ...revisionRequestSchema.shape,
  })
  .strict();

export const checkpointSchema = z.object({
  checkpoint_id: z.string().uuid(),
  session_id: z.string().uuid(),
  schema_version: z.literal(1),
  scenario_version: z.string(),
  revision: z.number().int().nonnegative(),
  created_at: z.iso.datetime(),
  chapter_id: chapterIdSchema,
  location_id: locationIdSchema,
  game_time: gameTimeSchema,
});

export const checkpointRecordSchema = z.object({
  metadata: checkpointSchema,
  snapshot: z.object({
    state: gameStateSchema,
    completed_events: z.array(z.string()),
    dialogue_history: z.array(dialogueMessageSchema),
    investigation: investigationStateSchema,
  }),
});

export type RevisionRequest = z.infer<typeof revisionRequestSchema>;

export type InvestigationState = z.infer<typeof investigationStateSchema>;

export type InvestigationRequest = z.infer<typeof investigationRequestSchema>;

export type Checkpoint = z.infer<typeof checkpointSchema>;

export type CheckpointRecord = z.infer<typeof checkpointRecordSchema>;

export function createEmptyInvestigation(): InvestigationState {
  return {
    revision: 0,
    nodes: [],
    edges: [],
    notes: [],
  };
}
