import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { GameButton, GameInput, GameLoader, GameModal } from '@/components/ui';

import { SceneBackground } from '@/components/game';
import { GameSettings } from '@/components/game/GameSettings';
import { getGameApi, GameApiError } from '@/services/api/game';
import { useGameStore } from '@/stores/gameStore';
import { TITLE_ASSET_ID } from './titleAsset';

import '@/styles/title.css';

type TitleModal = 'new' | 'continue' | 'settings' | null;

export function TitlePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<TitleModal>(null);
  const [alias, setAlias] = useState('');

  const sessions = useQuery({
    queryKey: ['game', 'sessions'],
    queryFn: async () => {
      const api = await getGameApi();
      return api.listSessions();
    },
  });

  function enterGame(sessionId: string) {
    useGameStore.getState().reset();
    navigate(`/game/${sessionId}`);
  }

  const createGame = useMutation({
    mutationFn: async () => {
      // 첫 방문의 세션 목록 응답에서 게스트 쿠키를 발급한다.
      if (sessions.isPending) await sessions.refetch({ cancelRefetch: false });
      const api = await getGameApi();

      return api.createSession({
        player_alias: alias.trim(),
      });
    },

    onSuccess: (session) => {
      void queryClient.invalidateQueries({
        queryKey: ['game', 'sessions'],
      });

      enterGame(session.session_id);
    },
  });

  function closeModal() {
    if (!createGame.isPending) {
      setModal(null);
    }
  }

  const savedSessions = sessions.data ?? [];

  return (
    <main className="r103-game-viewport">
      <div className="r103-game-stage r103-title-stage">
        <SceneBackground assetId={TITLE_ASSET_ID} />

        <div className="r103-title-gradient" />

        <div className="r103-title-content">
          <p className="r103-title-caption">RESIDENT-103</p>

          <h1 className="r103-title-heading">
            입주민 여러분께
            <br />
            안내드립니다
          </h1>

          <p className="r103-title-subtitle">
            입주민 명단에 없는 사람은
            <br />
            이곳에 거주한 적이 없습니다.
          </p>

          <nav className="r103-title-menu" aria-label="시작 메뉴">
            <GameButton
              variant="primary"
              block
              onClick={() => {
                createGame.reset();
                setAlias('');
                setModal('new');
              }}
            >
              새 게임
            </GameButton>

            <GameButton
              block
              onClick={() => {
                void sessions.refetch();
                setModal('continue');
              }}
            >
              이어하기
            </GameButton>

            <GameButton block onClick={() => setModal('settings')}>
              설정
            </GameButton>
          </nav>
        </div>

        <footer className="r103-title-footer">
          <p>BUILD 0.2 / RESIDENT RECORD SYSTEM</p>

          <span>서림아파트 103동</span>
        </footer>
      </div>

      <GameModal open={modal === 'new'} title="입주민 등록" onClose={closeModal}>
        <form
          className="r103-title-form"
          onSubmit={(event) => {
            event.preventDefault();

            if (!createGame.isPending) {
              createGame.mutate();
            }
          }}
        >
          <p>서림아파트 103동 · 204호</p>

          <GameInput
            label="입주민 이름"
            placeholder="204호 입주민"
            value={alias}
            maxLength={20}
            autoComplete="off"
            disabled={createGame.isPending}
            onChange={(event) => setAlias(event.target.value)}
            hint="가상의 이름을 입력해 주세요."
          />

          <p className="r103-title-hint">비워 두면 ‘204호 입주민’으로 기록됩니다.</p>

          {createGame.isError && (
            <p role="alert" className="r103-field-error">
              {createGame.error instanceof GameApiError
                ? createGame.error.message
                : '입주민 등록에 실패했습니다.'}
            </p>
          )}

          <GameButton type="submit" variant="primary" loading={createGame.isPending} block>
            입주 시작
          </GameButton>
        </form>
      </GameModal>

      <GameModal open={modal === 'continue'} title="이어하기" onClose={closeModal}>
        <div className="r103-title-form">
          {sessions.isPending ? (
            <GameLoader message="입주 기록을 확인하는 중..." />
          ) : sessions.isError ? (
            <>
              <p role="alert">저장 기록을 불러오지 못했습니다.</p>

              <GameButton onClick={() => void sessions.refetch()}>다시 시도</GameButton>
            </>
          ) : savedSessions.length === 0 ? (
            <p>저장된 입주 기록이 없습니다.</p>
          ) : (
            [...savedSessions].reverse().map((session) => (
              <GameButton
                key={session.session_id}
                block
                className="r103-save-card"
                onClick={() => enterGame(session.session_id)}
              >
                <strong>{session.player.alias}</strong>

                <span>
                  {session.chapter.title} · {session.game_time}
                </span>

                <span>
                  {session.ending ? '엔딩 · ' + session.ending.title : session.location.name}
                </span>
              </GameButton>
            ))
          )}
        </div>
      </GameModal>

      <GameModal open={modal === 'settings'} title="게임 설정" onClose={closeModal}>
        <GameSettings />
      </GameModal>
    </main>
  );
}
