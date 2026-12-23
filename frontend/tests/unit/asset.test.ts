import { describe, expect, it } from 'vitest';
import { assetManifestSchema } from '@/types/asset';

const validAsset = {
  id: 'bg/l01_normal',
  category: 'bg',
  path: 'assets/bg/l01_normal.webp',
  sourcePath: 'bg/l01_normal.png',
  type: 'image',
  size: 155006,
  hash: 'a'.repeat(64),
};

const manifest = {
  version: 1,
  project: 'RESIDENT-103',
  scenarioVersion: '1.1',
  assets: [validAsset],
};

describe('Asset Manifest Schema', () => {
  it('accepts a valid manifest', () => {
    expect(assetManifestSchema.safeParse(manifest).success).toBe(true);
  });

  it.each([
    { hash: 'invalid' },
    { size: 0 },
    { category: 'unknown' },
    { path: 'invalid/path.webp' },
    { type: 'unknown' },
  ])('rejects invalid asset: %j', (override) => {
    const invalidManifest = {
      ...manifest,
      assets: [{ ...validAsset, ...override }],
    };

    expect(assetManifestSchema.safeParse(invalidManifest).success).toBe(false);
  });

  it('rejects an unsupported manifest version', () => {
    expect(
      assetManifestSchema.safeParse({
        ...manifest,
        version: 999,
      }).success,
    ).toBe(false);
  });
});
