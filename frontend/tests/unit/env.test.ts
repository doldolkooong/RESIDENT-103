import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();

  vi.stubEnv('VITE_APP_NAME', undefined);
  vi.stubEnv('VITE_API_MODE', undefined);
  vi.stubEnv('VITE_API_BASE_URL', undefined);
  vi.stubEnv('VITE_API_TIMEOUT', undefined);
});

describe('Environment Configuration', () => {
  it('loads default configuration', async () => {
    const { env } = await import('@/constants/env');

    expect(env).toEqual({
      VITE_APP_NAME: 'RESIDENT-103',
      VITE_API_MODE: 'mock',
      VITE_API_BASE_URL: '/api',
      VITE_API_TIMEOUT: 10000,
    });
  });

  it('accepts real API configuration', async () => {
    vi.stubEnv('VITE_API_MODE', 'real');
    vi.stubEnv('VITE_API_TIMEOUT', '5000');

    const { env } = await import('@/constants/env');

    expect(env.VITE_API_MODE).toBe('real');
    expect(env.VITE_API_TIMEOUT).toBe(5000);
  });

  it('rejects an invalid API mode', async () => {
    vi.stubEnv('VITE_API_MODE', 'invalid');

    await expect(import('@/constants/env')).rejects.toThrow();
  });

  it.each(['0', '-1', 'invalid', '1.5'])('rejects invalid timeout: %s', async (timeout) => {
    vi.stubEnv('VITE_API_TIMEOUT', timeout);

    await expect(import('@/constants/env')).rejects.toThrow();
  });
});
