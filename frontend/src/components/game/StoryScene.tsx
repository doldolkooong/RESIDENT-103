import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { GameButton } from '@/components/ui';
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
  if (!scene && !ending) return null;

  return (
    <section className="r103-story-scene">
      {ending ? (
        <>
          <h2>{ending.title}</h2>
          {ending.scenes.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <Link to="/title">타이틀로 돌아가기</Link>
        </>
      ) : (
        <>
          <p>{typeof scene.payload.text === 'string' ? scene.payload.text : state.game_time}</p>
          <GameButton disabled={busy} onClick={onContinue}>
            계속
          </GameButton>
        </>
      )}
    </section>
  );
}

export function HorrorEvent({ event }: { event: GameEvent }) {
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
    <aside className="r103-horror-event" role="status">
      {asset && <img src={asset} alt="" />}
      <p>{String(event.payload.text)}</p>
    </aside>
  );
}
