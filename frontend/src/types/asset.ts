import { z } from 'zod';

export const assetCategorySchema = z.enum([
  'bg',
  'npc',
  'evidence',
  'ending',
  'horror',
  'prologue',
  'title',
]);

export const assetSchema = z.object({
  id: z.string().min(1),
  category: assetCategorySchema,
  path: z.string().startsWith('assets/'),
  sourcePath: z.string().endsWith('.png'),
  type: z.literal('image'),
  size: z.number().int().positive(),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
});

export const assetManifestSchema = z.object({
  version: z.literal(1),
  project: z.literal('RESIDENT-103'),
  scenarioVersion: z.string(),
  assets: z.array(assetSchema),
});

export type Asset = z.infer<typeof assetSchema>;
export type AssetManifest = z.infer<typeof assetManifestSchema>;
export type AssetCategory = z.infer<typeof assetCategorySchema>;
