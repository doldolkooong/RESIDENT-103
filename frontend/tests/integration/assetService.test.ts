import { beforeEach, describe, expect, it, vi } from 'vitest';

const manifest = {
  version: 1,
  project: 'RESIDENT-103',
  scenarioVersion: '1.1',
  assets: [
    {
      id: 'bg/l01_normal',
      category: 'bg',
      path: 'assets/bg/l01_normal.webp',
      sourcePath: 'bg/l01_normal.png',
      type: 'image',
      size: 155006,
      hash: 'a'.repeat(64),
    },
  ],
};

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();

  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => manifest,
  });

  vi.stubGlobal('fetch', fetchMock);
});

describe('Asset Service', () => {
  it('resolves an asset ID', async () => {
    const { getAssetUrl } = await import('@/services/assets/assetService');

    expect(await getAssetUrl('bg/l01_normal')).toContain('assets/bg/l01_normal.webp?v=');
  });

  it('resolves legacy PNG paths', async () => {
    const { getAssetUrl } = await import('@/services/assets/assetService');

    expect(await getAssetUrl('bg/l01_normal.png')).toContain('bg/l01_normal.webp');
  });

  it('returns fallback for unknown assets', async () => {
    const { getAssetUrl, FALLBACK_IMAGE } = await import('@/services/assets/assetService');

    expect(await getAssetUrl('unknown')).toBe(FALLBACK_IMAGE);
  });

  it('caches the manifest request', async () => {
    const { loadManifest } = await import('@/services/assets/assetService');

    await Promise.all([loadManifest(), loadManifest()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles network failures and retries', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    const { getAssetUrl, FALLBACK_IMAGE } = await import('@/services/assets/assetService');

    expect(await getAssetUrl('bg/l01_normal')).toBe(FALLBACK_IMAGE);

    expect(await getAssetUrl('bg/l01_normal')).toContain('bg/l01_normal.webp');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

it('handles unsuccessful HTTP responses', async () => {
  fetchMock.mockResolvedValueOnce({
    ok: false,
    status: 503,
  });

  const { getAssetUrl, FALLBACK_IMAGE } = await import('@/services/assets/assetService');

  expect(await getAssetUrl('bg/l01_normal')).toBe(FALLBACK_IMAGE);
});
