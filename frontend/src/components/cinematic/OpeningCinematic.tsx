import { useState, type ReactNode } from 'react';

import { CinematicPlayer } from './CinematicPlayer';
import { PROLOGUE_FRAMES, PrologueContext } from '@/pages/game/prologueFrames';

interface OpeningCinematicProps {
  sessionId: string;
  scenarioVersion: string;
  revision: number;
  children: ReactNode;
}

function readProgress(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function OpeningCinematic({
  sessionId,
  scenarioVersion,
  revision,
  children,
}: OpeningCinematicProps) {
  const storageKey = `resident-103:opening:v1:${scenarioVersion}:${sessionId}`;
  const [progress, setProgress] = useState(() => readProgress(storageKey));

  function save(value: string) {
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // 저장소 접근이 제한되어도 게임은 진행할 수 있어야 한다.
    }
  }

  function finish(value: 'watched' | 'completed') {
    save(value);
    setProgress(value);
  }

  // 기존 완료 기록과 건너뛴 세션은 탐색 도중 추가 연출로 멈추지 않는다.
  if (revision > 0 || progress === 'completed' || progress === 'watched') {
    return (
      <PrologueContext.Provider value={progress === 'watched'}>{children}</PrologueContext.Provider>
    );
  }

  return (
    <CinematicPlayer
      frames={PROLOGUE_FRAMES}
      initialId={progress ?? undefined}
      onChange={save}
      onComplete={() => finish('watched')}
      onSkip={() => finish('completed')}
    />
  );
}
