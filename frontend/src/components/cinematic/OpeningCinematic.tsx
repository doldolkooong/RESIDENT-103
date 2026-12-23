import { useState, type ReactNode } from 'react';

import { CinematicPlayer } from './CinematicPlayer';
import { PROLOGUE_FRAMES } from '@/pages/game/prologueFrames';

interface OpeningCinematicProps {
  sessionId: string;
  scenarioVersion: string;
  revision: number;
  children: ReactNode;
}

function readCompletion(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'completed';
  } catch {
    return false;
  }
}

export function OpeningCinematic({
  sessionId,
  scenarioVersion,
  revision,
  children,
}: OpeningCinematicProps) {
  const storageKey = `resident-103:opening:v1:${scenarioVersion}:${sessionId}`;

  const [completed, setCompleted] = useState(() => revision > 0 || readCompletion(storageKey));

  function completeOpening() {
    try {
      localStorage.setItem(storageKey, 'completed');
    } catch {
      // 저장소 접근이 제한되어도 게임은 진행할 수 있어야 한다.
    }

    setCompleted(true);
  }

  if (completed || revision > 0) {
    return <>{children}</>;
  }

  return <CinematicPlayer frames={PROLOGUE_FRAMES} onComplete={completeOpening} />;
}
