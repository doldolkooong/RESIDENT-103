import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Settings {
  speed: 'normal' | 'fast' | 'instant';
  largeText: boolean;
  reduceEffects: boolean;
}

const defaults: Settings = {
  speed: 'normal',
  largeText: false,
  reduceEffects: false,
};

interface SettingsStore extends Settings {
  update: (settings: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...defaults,
      update: (settings) => set(settings),
      reset: () => set(defaults),
    }),
    { name: 'r103-settings-v1' },
  ),
);

export function useTypingDelay(normal: number) {
  const speed = useSettingsStore((state) => state.speed);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (reduced || speed === 'instant') return 0;
  return speed === 'fast' ? 12 : normal;
}
