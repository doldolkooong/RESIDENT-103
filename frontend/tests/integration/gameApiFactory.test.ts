import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  vi.stubEnv('VITE_API_MODE', 'mock');
});

describe('Game API Factory', () => {
  it('creates a persistent mock adapter', async () => {
    const { createGameApi } = await import('@/services/api/game');

    const first = await createGameApi('mock');
    const state = await first.createSession({});

    const second = await createGameApi('mock');

    expect(await second.getSession(state.session_id)).toEqual(state);
  });

  it('creates a real adapter without accessing storage', async () => {
    const { createGameApi } = await import('@/services/api/game');

    const { RealGameApi } = await import('@/services/api/game/realGameApi');

    const storage = {
      getItem: vi.fn(() => {
        throw new Error('Storage access denied');
      }),
      setItem: vi.fn(),
    };

    const api = await createGameApi('real', storage);

    expect(api).toBeInstanceOf(RealGameApi);
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  it('uses the environment configuration', async () => {
    vi.stubEnv('VITE_API_MODE', 'real');

    const { getGameApi } = await import('@/services/api/game');

    const { RealGameApi } = await import('@/services/api/game/realGameApi');

    expect(await getGameApi()).toBeInstanceOf(RealGameApi);
  });

  it('reuses a single adapter instance', async () => {
    const { getGameApi } = await import('@/services/api/game');

    const [first, second] = await Promise.all([getGameApi(), getGameApi()]);

    expect(first).toBe(second);
  });

  it('allows retry after an initialization failure', async () => {
    const { MOCK_STORAGE_KEY } = await import('@/mocks/game/sessionRepository');

    const { getGameApi } = await import('@/services/api/game');

    localStorage.setItem(MOCK_STORAGE_KEY, 'invalid-json');

    await expect(getGameApi()).rejects.toMatchObject({
      code: 'STORAGE_ERROR',
    });

    localStorage.removeItem(MOCK_STORAGE_KEY);

    const api = await getGameApi();

    expect(await api.listSessions()).toEqual([]);
  });

  it('handles unavailable browser storage', async () => {
    const { createGameApi } = await import('@/services/api/game');

    vi.stubGlobal('localStorage', undefined);

    await expect(createGameApi('mock')).rejects.toMatchObject({
      code: 'STORAGE_ERROR',
    });
  });
});
