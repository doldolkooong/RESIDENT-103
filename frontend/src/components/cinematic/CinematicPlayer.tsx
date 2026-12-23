import { CinematicMessage, type CinematicMessageData } from './CinematicMessage';
import { useEffect, useRef, useState } from 'react';
import { SceneBackground } from '@/components/game';
import { GameButton } from '@/components/ui';

import '@/styles/cinematic.css';

export interface CinematicFrame {
  id: string;
  assetId: string;
  speaker?: string;
  text: string;
  caption?: string;
  effect?: 'window-out';
  message?: CinematicMessageData;
}

interface CinematicPlayerProps {
  frames: readonly [CinematicFrame, ...CinematicFrame[]];
  onComplete: () => void;
  skippable?: boolean;
}

interface CinematicCaptionProps {
  frame: CinematicFrame;
  onAdvance: () => void;
  isLast: boolean;
}

function CinematicCaption({ frame, onAdvance, isLast }: CinematicCaptionProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [reducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );

  const characters = Array.from(frame.text);

  const [visibleCount, setVisibleCount] = useState(reducedMotion ? characters.length : 0);

  const complete = visibleCount >= characters.length;

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (complete) return;

    const timer = window.setTimeout(() => {
      setVisibleCount((count) => count + 1);
    }, 35);

    return () => window.clearTimeout(timer);
  }, [visibleCount, complete]);

  function advance() {
    if (!complete) {
      setVisibleCount(characters.length);
      return;
    }

    onAdvance();
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="r103-cinematic-advance"
        aria-label={!complete ? '자막 전체 표시' : isLast ? '게임 시작' : '다음 장면'}
        onClick={advance}
      />

      {frame.message ? (
        <CinematicMessage
          message={frame.message}
          text={frame.text}
          visibleText={characters.slice(0, visibleCount).join('')}
          hint={
            !complete
              ? '클릭 또는 Space · 메시지 전체 표시'
              : isLast
                ? '클릭 또는 Space · 게임 시작'
                : '클릭 또는 Space · 계속'
          }
        />
      ) : (
        <div className="r103-cinematic-caption">
          {frame.caption && <p className="r103-cinematic-time">{frame.caption}</p>}

          {frame.speaker && <p className="r103-cinematic-speaker">{frame.speaker}</p>}

          <p className="r103-cinematic-text">
            <span className="r103-sr-only">{frame.text}</span>

            <span aria-hidden="true">{characters.slice(0, visibleCount).join('')}</span>
          </p>

          <p className="r103-cinematic-hint">
            {!complete
              ? '클릭 또는 Space · 자막 전체 표시'
              : isLast
                ? '클릭 또는 Space · 게임 시작'
                : '클릭 또는 Space · 계속'}
          </p>
        </div>
      )}
    </>
  );
}

export function CinematicPlayer({ frames, onComplete, skippable = true }: CinematicPlayerProps) {
  const [index, setIndex] = useState(0);
  const finished = useRef(false);

  const frame = frames[index] ?? frames[0];
  const isLast = index === frames.length - 1;

  function finish() {
    if (finished.current) return;

    finished.current = true;
    onComplete();
  }

  function advance() {
    if (isLast) {
      finish();
      return;
    }

    setIndex((value) => Math.min(value + 1, frames.length - 1));
  }

  return (
    <main className="r103-game-viewport" aria-label="시네마틱">
      <div className="r103-game-stage">
        <SceneBackground assetId={frame.assetId} />

        {frame.effect === 'window-out' && (
          <div className="r103-cinematic-window-out" aria-hidden="true" />
        )}

        <CinematicCaption key={frame.id} frame={frame} onAdvance={advance} isLast={isLast} />

        <div className="r103-cinematic-controls">
          <span className="r103-cinematic-progress">
            {index + 1} / {frames.length}
          </span>

          {skippable && (
            <GameButton variant="ghost" onClick={finish}>
              건너뛰기
            </GameButton>
          )}
        </div>
      </div>
    </main>
  );
}
