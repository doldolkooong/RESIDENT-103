import { useState } from 'react';
import { CinematicPlayer } from '@/components/cinematic/CinematicPlayer';
import { GameLayout } from '@/components/game';
import { GameButton } from '@/components/ui';
import { PROLOGUE_FRAMES } from '@/pages/game/prologueFrames';

export function CinematicPreview() {
  const [complete, setComplete] = useState(false);

  if (!complete) {
    return <CinematicPlayer frames={PROLOGUE_FRAMES} onComplete={() => setComplete(true)} />;
  }

  return (
    <GameLayout
      chapterId="CH00"
      chapterTitle="프롤로그"
      gameTime="20:00"
      locationName="204호 거실"
      backgroundAssetId="bg/l01_normal"
    >
      <div className="r103-layout-preview-controls">
        <GameButton onClick={() => setComplete(false)}>시네마틱 다시 보기</GameButton>
      </div>
    </GameLayout>
  );
}
