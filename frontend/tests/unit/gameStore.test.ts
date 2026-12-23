import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '@/stores/gameStore';

describe('Game Store', () => {
  beforeEach(() => {
    useGameStore.getState().reset();
  });

  it('initializes without an overlay', () => {
    expect(useGameStore.getState().overlay).toBe('none');
  });

  it.each(['notebook', 'map', 'relationship', 'settings', 'pause', 'none'] as const)(
    'changes overlay to %s',
    (overlay) => {
      useGameStore.getState().setOverlay(overlay);
      expect(useGameStore.getState().overlay).toBe(overlay);
    },
  );

  it('resets the current overlay', () => {
    useGameStore.getState().setOverlay('relationship');
    useGameStore.getState().reset();

    expect(useGameStore.getState().overlay).toBe('none');
  });
});
