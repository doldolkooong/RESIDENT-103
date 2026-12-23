import { create } from 'zustand';

type GameOverlay = 'none' | 'notebook' | 'map' | 'relationship' | 'settings' | 'pause';

interface GameStore {
  overlay: GameOverlay;
  setOverlay: (overlay: GameOverlay) => void;
  reset: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  overlay: 'none',

  setOverlay: (overlay) => set({ overlay }),

  reset: () => set({ overlay: 'none' }),
}));
