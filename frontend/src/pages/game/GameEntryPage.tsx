import { OpeningCinematic } from '@/components/cinematic/OpeningCinematic';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';

import { GameLayout } from '@/components/game';
import { GameButton, GameLoader } from '@/components/ui';
import { getGameApi } from '@/services/api/game';

export function GameEntryPage() {
  const { sessionId } = useParams();

  const session = useQuery({
    queryKey: ['game', 'session', sessionId],

    enabled: Boolean(sessionId),

    queryFn: async () => {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }

      const api = await getGameApi();

      return api.getSession(sessionId);
    },
  });

  if (session.isPending) {
    return (
      <main className="r103-game-viewport">
        <GameLoader message="입주 기록을 확인하는 중..." />
      </main>
    );
  }

  if (session.isError || !session.data) {
    return (
      <main className="r103-game-viewport">
        <section className="r103-panel r103-title-form">
          <p role="alert">입주 기록을 불러올 수 없습니다.</p>

          <GameButton onClick={() => void session.refetch()}>다시 시도</GameButton>

          <Link to="/title">타이틀로 돌아가기</Link>
        </section>
      </main>
    );
  }

  const state = session.data;

  return (
    <OpeningCinematic
      key={`${state.session_id}:${state.scenario_version}`}
      sessionId={state.session_id}
      scenarioVersion={state.scenario_version}
      revision={state.revision}
    >
      <GameLayout
        chapterId={state.chapter.id}
        chapterTitle={state.chapter.title}
        gameTime={state.game_time}
        locationName={state.location.name}
        backgroundAssetId={state.location.background_asset_id}
        overlayContent={{
          pause: <Link to="/title">타이틀로 돌아가기</Link>,
        }}
      />
    </OpeningCinematic>
  );
}
