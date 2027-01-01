import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';

import { GameButton, GameModal } from '@/components/ui';
import { SessionControls } from './SessionControls';
import { useSettingsStore } from '@/stores/settingsStore';
import { SceneBackground } from './SceneBackground';
import { getAssetUrl } from '@/services/assets/assetService';
import type { GameEvent, GameState } from '@/types/game';

export function StoryScene({
  state,
  onContinue,
  busy,
}: {
  state: GameState;
  onContinue: () => void;
  busy: boolean;
}) {
  const scene = state.pending_events[0];
  const ending = state.ending;
  if (ending) return <EndingScene state={state} ending={ending} />;
  if (!scene) return null;

  return (
    <section className="r103-story-scene">
      <p>{typeof scene.payload.text === 'string' ? scene.payload.text : state.game_time}</p>
      <GameButton disabled={busy} onClick={onContinue}>
        계속
      </GameButton>
    </section>
  );
}

function EndingScene({
  state,
  ending,
}: {
  state: GameState;
  ending: NonNullable<GameState['ending']>;
}) {
  const [index, setIndex] = useState(0);
  const [showSaves, setShowSaves] = useState(false);
  const last = index >= ending.scenes.length - 1;
  const scene = last ? 'final' : index === 0 ? 'intro' : 'climax';
  const asset = ending.id.toLowerCase().replace('-', '');

  return (
    <main className="r103-game-viewport">
      <div className="r103-game-stage">
        <SceneBackground assetId={`ending/${asset}_${scene}`} />
        <section className="r103-ending" aria-label="엔딩">
          <div className="r103-ending-heading">
            <span>{ending.id}</span>
            <h2>{ending.title}</h2>
          </div>
          <div className="r103-ending-caption">
            <p key={index} aria-live="polite">
              {ending.scenes[index]}
            </p>
            <div className="r103-ending-controls">
              <span>
                {index + 1} / {ending.scenes.length}
              </span>
              {last ? (
                <>
                  <GameButton variant="ghost" onClick={() => setIndex(0)}>
                    <RotateCcw size={16} />
                    다시 보기
                  </GameButton>
                  <GameButton variant="ghost" onClick={() => setShowSaves(true)}>
                    이전 기록 불러오기
                  </GameButton>
                  <Link to="/title">타이틀로 돌아가기</Link>
                </>
              ) : (
                <GameButton onClick={() => setIndex(index + 1)}>
                  다음 장면
                  <ArrowRight size={16} />
                </GameButton>
              )}
            </div>
          </div>
        </section>
        {showSaves && (
          <GameModal title="이전 기록 불러오기" open onClose={() => setShowSaves(false)}>
            <SessionControls state={state} />
          </GameModal>
        )}
      </div>
    </main>
  );
}

export function HorrorEvent({ event }: { event: GameEvent }) {
  const reduceEffects = useSettingsStore((state) => state.reduceEffects);
  const [asset, setAsset] = useState('');
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const id = event.payload.asset_id;
    if (typeof id === 'string')
      void getAssetUrl(id)
        .then(setAsset)
        .catch(() => undefined);
    const timer = window.setTimeout(() => setVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [event]);

  if (!visible) return null;

  return (
    <aside
      className="r103-horror-event"
      data-disturbance={!reduceEffects && event.type === 'horror_triggered'}
      role="status"
    >
      {asset && !reduceEffects && <img src={asset} alt="" />}
      <p>{String(event.payload.text)}</p>
    </aside>
  );
}
