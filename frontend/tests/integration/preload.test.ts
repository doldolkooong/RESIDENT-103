import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAssetUrl, FALLBACK_IMAGE } from '@/services/assets/assetService';
import { loadAssetImage, preloadAssets } from '@/services/assets/preload';

vi.mock('@/services/assets/assetService', () => ({
  getAssetUrl: vi.fn(),
  FALLBACK_IMAGE: '/assets/ui/fallback.svg',
}));

const decodeMock = vi.fn<(url: string) => Promise<void>>();

class MockImage {
  src = '';

  decode() {
    return decodeMock(this.src);
  }
}

beforeEach(() => {
  vi.stubGlobal('Image', MockImage);

  vi.mocked(getAssetUrl).mockReset();
  vi.mocked(getAssetUrl).mockImplementation(async (id) => `/assets/${id}.webp`);

  decodeMock.mockReset();
  decodeMock.mockResolvedValue(undefined);
});

describe('Image Preload', () => {
  it('loads an image successfully', async () => {
    const image = await loadAssetImage('bg/l01_normal');

    expect(image.src).toBe('/assets/bg/l01_normal.webp');
  });

  it('loads fallback when the original image fails', async () => {
    decodeMock.mockRejectedValueOnce(new Error('Image decode failed'));

    const image = await loadAssetImage('bg/l01_normal');

    expect(image.src).toBe(FALLBACK_IMAGE);
    expect(decodeMock).toHaveBeenCalledTimes(2);
  });

  it('rejects when fallback also fails', async () => {
    vi.mocked(getAssetUrl).mockResolvedValue(FALLBACK_IMAGE);

    decodeMock.mockRejectedValue(new Error('Fallback failed'));

    await expect(loadAssetImage('unknown')).rejects.toThrow('Fallback failed');
  });

  it('removes duplicate preload requests', async () => {
    await preloadAssets(['bg/l01_normal', 'bg/l01_normal', 'bg/l02_normal']);

    expect(getAssetUrl).toHaveBeenCalledTimes(2);
  });

  it('limits concurrent decoding to three images', async () => {
    let active = 0;
    let peak = 0;

    decodeMock.mockImplementation(async () => {
      active += 1;
      peak = Math.max(peak, active);

      await Promise.resolve();

      active -= 1;
    });

    await preloadAssets(['a', 'b', 'c', 'd', 'e', 'f']);

    expect(peak).toBe(3);
    expect(decodeMock).toHaveBeenCalledTimes(6);
  });

  it('continues preloading despite image failures', async () => {
    decodeMock.mockRejectedValue(new Error('Decode failed'));

    await expect(preloadAssets(['a', 'b', 'c', 'd'])).resolves.toBeUndefined();

    expect(getAssetUrl).toHaveBeenCalledTimes(4);
  });

  it('handles an empty preload list', async () => {
    await preloadAssets([]);

    expect(getAssetUrl).not.toHaveBeenCalled();
  });
});
