import { env } from '@/constants/env';

import { GameApiError, type GameApi } from './contract';

import type { MockStorage } from '@/mocks/game/sessionRepository';

type ApiMode = typeof env.VITE_API_MODE;

let instancePromise: Promise<GameApi> | undefined;

export async function createGameApi(
  mode: ApiMode = env.VITE_API_MODE,
  storage?: MockStorage,
): Promise<GameApi> {
  if (mode === 'real') {
    const { RealGameApi } = await import('./realGameApi');

    return new RealGameApi();
  }

  let targetStorage: MockStorage;

  try {
    targetStorage = storage ?? globalThis.localStorage;

    if (!targetStorage) {
      throw new Error('Storage unavailable');
    }
  } catch {
    throw new GameApiError('STORAGE_ERROR', '게임 저장소에 접근할 수 없습니다.', 503);
  }

  const { MockGameApi } = await import('@/mocks/game/mockGameApi');

  return new MockGameApi(targetStorage);
}

export function getGameApi(): Promise<GameApi> {
  instancePromise ??= createGameApi().catch((error: unknown) => {
    instancePromise = undefined;
    throw error;
  });

  return instancePromise;
}

export type { GameApi } from './contract';
export { GameApiError } from './contract';
