import { RotateCcw } from 'lucide-react';

import { GameButton } from '@/components/ui';
import { useSettingsStore } from '@/stores/settingsStore';

const speeds = [
  { id: 'normal', label: '보통' },
  { id: 'fast', label: '빠르게' },
  { id: 'instant', label: '즉시 표시' },
] as const;

export function GameSettings() {
  const { speed, largeText, reduceEffects, update, reset } = useSettingsStore();

  return (
    <section className="r103-settings">
      <fieldset>
        <legend>대화 및 자막 속도</legend>
        <div className="r103-switches">
          {speeds.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={speed === id}
              onClick={() => update({ speed: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label>
        <span>대화 및 자막 크게 보기</span>
        <input
          type="checkbox"
          role="switch"
          checked={largeText}
          onChange={(event) => update({ largeText: event.target.checked })}
        />
      </label>
      <label>
        <span>화면 효과 줄이기</span>
        <input
          type="checkbox"
          role="switch"
          checked={reduceEffects}
          onChange={(event) => update({ reduceEffects: event.target.checked })}
        />
      </label>
      <p className="r103-muted">
        설정은 이 기기에 저장됩니다. 화면 효과를 줄이면 돌발 장면은 문구로만 표시됩니다.
      </p>
      <GameButton variant="ghost" onClick={reset}>
        <RotateCcw size={15} /> 기본값으로
      </GameButton>
    </section>
  );
}
