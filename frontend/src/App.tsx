import { CinematicPreview } from '@/pages/dev/CinematicPreview';
import { TitlePage } from '@/pages/game/TitlePage';
import { GameEntryPage } from '@/pages/game/GameEntryPage';
import { GameLayoutPreview } from '@/pages/dev/GameLayoutPreview';
import { DesignSystemPage } from '@/pages/dev/DesignSystemPage';
import { useQuery } from '@tanstack/react-query';
import { Link, Route, Routes } from 'react-router-dom';
import { getHealth } from '@/services/api/health';
import { getApiErrorMessage } from '@/services/api/error';
import { useGameStore } from '@/stores/gameStore';
import { env } from '@/constants/env';
import { useSettingsStore } from '@/stores/settingsStore';
import '@/styles/investigation.css';

function Home() {
  const { data, isPending, error } = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
  });

  const overlay = useGameStore((state) => state.overlay);
  const setOverlay = useGameStore((state) => state.setOverlay);

  return (
    <main>
      <h1>RESIDENT-103</h1>
      <p>프론트엔드 공통 모듈 검증</p>
      <p>API Mode: {env.VITE_API_MODE}</p>

      <p>API Status: {isPending ? 'Loading' : error ? getApiErrorMessage(error) : data?.status}</p>

      <p>Overlay: {overlay}</p>

      <button onClick={() => setOverlay('relationship')}>관계도 열기 테스트</button>

      <button onClick={() => setOverlay('none')}>닫기 테스트</button>

      <p>
        <Link to="/dev/health/game">게임 화면 이동 테스트</Link>
      </p>
    </main>
  );
}

export default function App() {
  const largeText = useSettingsStore((state) => state.largeText);
  const reduceEffects = useSettingsStore((state) => state.reduceEffects);

  return (
    <div data-large-text={largeText} data-reduce-effects={reduceEffects}>
      <Routes>
        {import.meta.env.DEV && <Route path="/dev/cinematic" element={<CinematicPreview />} />}
        <Route path="/title" element={<TitlePage />} />
        <Route path="/game/:sessionId" element={<GameEntryPage />} />
        {import.meta.env.DEV && <Route path="/dev/game-layout" element={<GameLayoutPreview />} />}
        {import.meta.env.DEV && <Route path="/dev/ui" element={<DesignSystemPage />} />}
        <Route path="/" element={<TitlePage />} />
        {import.meta.env.DEV && <Route path="/dev/health" element={<Home />} />}
        {import.meta.env.DEV && (
          <Route
            path="/dev/health/game"
            element={<Link to="/dev/health">타이틀로 돌아가기</Link>}
          />
        )}
        <Route path="*" element={<Link to="/">잘못된 경로입니다. 돌아가기</Link>} />
      </Routes>
    </div>
  );
}
