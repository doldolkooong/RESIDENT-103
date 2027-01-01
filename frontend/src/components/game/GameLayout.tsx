import type { ReactNode } from 'react';

import { GameModal } from '@/components/ui';
import { useGameShortcuts } from '@/hooks/useGameShortcuts';
import { useGameStore } from '@/stores/gameStore';

import { GameHud } from './GameHud';
import { SceneBackground } from './SceneBackground';
import { GameSettings } from './GameSettings';

type Overlay = Exclude<ReturnType<typeof useGameStore.getState>['overlay'], 'none'>;

interface GameLayoutProps {
  objective?: string;
  chapterId: string;
  chapterTitle: string;
  gameTime: string;
  locationName: string;
  backgroundAssetId: string;
  children?: ReactNode;
  overlayContent?: Partial<Record<Overlay, ReactNode>>;
}

const overlayTitles: Record<Overlay, string> = {
  notebook: '조사 노트',
  map: '아파트 지도',
  relationship: '인물 관계도',
  settings: '게임 설정',
  pause: '일시정지',
};

export function GameLayout({
  objective,
  chapterId,
  chapterTitle,
  gameTime,
  locationName,
  backgroundAssetId,
  children,
  overlayContent,
}: GameLayoutProps) {
  const overlay = useGameStore((state) => state.overlay);

  const setOverlay = useGameStore((state) => state.setOverlay);

  useGameShortcuts();

  return (
    <main className="r103-game-viewport" aria-label="게임 화면">
      <div className="r103-game-stage r103-explore-stage">
        <SceneBackground assetId={backgroundAssetId} />

        <div className="r103-stage-content">{children}</div>

        <GameHud
          objective={objective}
          chapterId={chapterId}
          chapterTitle={chapterTitle}
          gameTime={gameTime}
          locationName={locationName}
        />

        {overlay !== 'none' && (
          <GameModal open title={overlayTitles[overlay]} onClose={() => setOverlay('none')}>
            {overlay === 'settings' ? (
              <GameSettings />
            ) : (
              (overlayContent?.[overlay] ?? <p>표시할 기록이 없습니다.</p>)
            )}
          </GameModal>
        )}
      </div>
    </main>
  );
}
