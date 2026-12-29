import { useEffect } from 'react';
import { useGameStore } from '@/stores/gameStore';

type Overlay = ReturnType<typeof useGameStore.getState>['overlay'];

const shortcuts: Record<string, Overlay> = {
  n: 'notebook',
  m: 'map',
  r: 'relationship',
  escape: 'pause',
};

export function useGameShortcuts() {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
      ) {
        return;
      }

      const { overlay, setOverlay } = useGameStore.getState();

      // 열린 모달의 ESC 처리는 네이티브 dialog에 위임한다.
      if (overlay !== 'none' || document.querySelector('dialog[open]')) return;

      const action = shortcuts[event.key.toLowerCase()];

      if (!action) return;

      event.preventDefault();
      setOverlay(action);
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
