import { CinematicMessage, type CinematicMessageData } from './CinematicMessage';
import { useEffect, useRef, useState } from 'react';
import { Search, ArrowRight, Check } from 'lucide-react';
import { SceneBackground } from '@/components/game';
import { GameButton } from '@/components/ui';
import { useTypingDelay } from '@/stores/settingsStore';

import { useKnock } from './useKnock';
import '@/styles/cinematic.css';

interface SceneAction {
  label: string;
  x: number;
  y: number;
  detail?: string;
}
export type CinematicFrames = readonly [CinematicFrame, ...CinematicFrame[]];

export interface CinematicFrame {
  id: string;
  assetId: string;
  speaker?: string;
  text: string;
  caption?: string;
  effect?: 'window-out';
  message?: CinematicMessageData;
  actions?: readonly SceneAction[];
  actionLabel?: string;
  sound?: 'double' | 'single';
}

interface CinematicPlayerProps {
  frames: CinematicFrames;
  initialId?: string;
  onChange?: (id: string) => void;
  onSkip?: () => void;
  onComplete: () => void;
  skippable?: boolean;
}

interface CinematicCaptionProps {
  frame: CinematicFrame;
  onAdvance: () => void;
  isLast: boolean;
}

function CinematicCaption({ frame, onAdvance, isLast }: CinematicCaptionProps) {
  const [detail, setDetail] = useState<SceneAction>();
  const [seen, setSeen] = useState<string[]>([]);
  const optionsRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const delay = useTypingDelay(35);

  const text = detail?.detail ?? frame.text;
  const characters = Array.from(text);
  const nextLabel = frame.actionLabel ?? (isLast ? '게임 시작' : '다음 장면');
  useKnock(frame.sound);

  const [visibleCount, setVisibleCount] = useState(delay ? 0 : characters.length);

  const complete = visibleCount >= characters.length;

  useEffect(() => {
    if (complete && frame.actions) {
      optionsRef.current
        ?.querySelector<HTMLButtonElement>('button:enabled')
        ?.focus({ preventScroll: true });
    } else {
      buttonRef.current?.focus({ preventScroll: true });
    }
  }, [complete, frame.actions, detail]);

  useEffect(() => {
    if (complete) return;

    const timer = window.setTimeout(() => {
      setVisibleCount((count) => count + 1);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [visibleCount, complete, delay]);

  function advance() {
    if (!complete) {
      setVisibleCount(characters.length);
      return;
    }

    if (!frame.actions) onAdvance();
  }

  function inspect(action: SceneAction) {
    if (!action.detail) {
      onAdvance();
      return;
    }
    setDetail(action);
    setSeen((previous) => [...previous, action.label]);
    setVisibleCount(delay ? 0 : Array.from(action.detail).length);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="r103-cinematic-advance"
        hidden={complete && !!frame.actions}
        aria-label={!complete ? '자막 전체 표시' : nextLabel}
        onClick={advance}
      />

      {frame.actions && complete && (
        <div
          ref={optionsRef}
          className="r103-cinematic-actions"
          role="group"
          aria-label="주변 살펴보기"
        >
          {frame.actions.map((action) => {
            const checked = seen.includes(action.label);
            const Icon = checked ? Check : action.detail ? Search : ArrowRight;
            return (
              <button
                key={action.label}
                type="button"
                disabled={checked}
                style={{ left: action.x + '%', top: action.y + '%' }}
                onClick={() => inspect(action)}
              >
                <Icon size={16} aria-hidden="true" />
                {action.label}
              </button>
            );
          })}
        </div>
      )}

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
          {frame.id === 'P00-01' && (
            <div className="r103-address">
              2026년 늦장마<strong>서림아파트 103동</strong>
            </div>
          )}
          {frame.caption && <p className="r103-cinematic-time">{frame.caption}</p>}

          {frame.speaker && <p className="r103-cinematic-speaker">{frame.speaker}</p>}

          <p className="r103-cinematic-text" aria-live="polite">
            <span className="r103-sr-only">{text}</span>

            <span aria-hidden="true">{characters.slice(0, visibleCount).join('')}</span>
          </p>

          <p className="r103-cinematic-hint">
            {!complete
              ? '클릭 또는 Space · 자막 전체 표시'
              : frame.actions
                ? '화면에서 행동을 선택하세요'
                : '클릭 또는 Space · ' + nextLabel}
          </p>
        </div>
      )}
    </>
  );
}

export function CinematicPlayer({
  frames,
  onComplete,
  onSkip,
  initialId,
  onChange,
  skippable = true,
}: CinematicPlayerProps) {
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      frames.findIndex((frame) => frame.id === initialId),
    ),
  );
  const finished = useRef(false);

  const frame = frames[index] ?? frames[0];
  const isLast = index === frames.length - 1;

  function finish(skip = false) {
    if (finished.current) return;

    finished.current = true;
    if (skip && onSkip) onSkip();
    else onComplete();
  }

  function advance() {
    if (isLast) {
      finish();
      return;
    }

    const next = frames[index + 1];
    if (next) onChange?.(next.id);
    setIndex(index + 1);
  }

  return (
    <main className="r103-game-viewport" aria-label="시네마틱">
      <div className="r103-game-stage r103-cinematic-stage" data-frame={frame.id}>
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
            <GameButton variant="ghost" onClick={() => finish(true)}>
              건너뛰기
            </GameButton>
          )}
        </div>
      </div>
    </main>
  );
}
