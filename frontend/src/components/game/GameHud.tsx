import { BookOpen, Map, Network, Settings, Pause } from 'lucide-react';

import { GameButton } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';

type Overlay = ReturnType<typeof useGameStore.getState>['overlay'];

interface GameHudProps {
  objective?: string;
  chapterId: string;
  chapterTitle: string;
  gameTime: string;
  locationName: string;
}

const menu = [
  {
    id: 'notebook',
    label: '조사 노트',
    shortcut: 'N',
    Icon: BookOpen,
  },
  {
    id: 'map',
    label: '지도',
    shortcut: 'M',
    Icon: Map,
  },
  {
    id: 'relationship',
    label: '관계도',
    shortcut: 'R',
    Icon: Network,
  },
  {
    id: 'settings',
    label: '설정',
    shortcut: '',
    Icon: Settings,
  },
  {
    id: 'pause',
    label: '일시정지',
    shortcut: 'ESC',
    Icon: Pause,
  },
] satisfies {
  id: Overlay;
  label: string;
  shortcut: string;
  Icon: typeof BookOpen;
}[];

export function GameHud({
  objective,
  chapterId,
  chapterTitle,
  gameTime,
  locationName,
}: GameHudProps) {
  const overlay = useGameStore((state) => state.overlay);

  const setOverlay = useGameStore((state) => state.setOverlay);

  return (
    <>
      <header className="r103-game-topbar">
        <div className="r103-hud-panel">
          <span className="r103-hud-label">CHAPTER {chapterId.replace('CH', '')}</span>

          <h1 className="r103-hud-chapter">{chapterTitle}</h1>
          <span className="r103-hud-place">103동 · {locationName}</span>
          {objective && (
            <div className="r103-objective">
              <small>목표</small>
              {objective}
            </div>
          )}
        </div>

        <div className="r103-hud-panel r103-hud-clock">
          <time className="r103-hud-time">{gameTime}</time>

          <span className="r103-hud-location">늦장마 / PM</span>
        </div>
      </header>

      <nav className="r103-game-bottom" aria-label="게임 메뉴">
        {menu.map(({ id, label, shortcut, Icon }) => (
          <GameButton
            key={id}
            variant="ghost"
            className="r103-hud-button"
            aria-label={label}
            aria-haspopup="dialog"
            onClick={() => {
              setOverlay(overlay === id ? 'none' : id);
            }}
          >
            <Icon size={20} aria-hidden="true" />

            <span>{label}</span>

            <kbd aria-hidden="true">{shortcut || '-'}</kbd>
          </GameButton>
        ))}
      </nav>
    </>
  );
}
