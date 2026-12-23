import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { GameLayout } from './GameLayout';
import { SceneHotspot } from './SceneHotspot';
import { MOVE_HOTSPOTS } from './explorationHotspots';

import { GameApiError, getGameApi } from '@/services/api/game';

import type { GameState, GameActionRequest } from '@/types/game';

import '@/styles/exploration.css';

interface ExplorationSceneProps {
  state: GameState;
}

export function ExplorationScene({ state }: ExplorationSceneProps) {
  const queryClient = useQueryClient();

  const requestLock = useRef(false);

  const sessionKey = ['game', 'session', state.session_id];

  const movement = useMutation({
    retry: false,

    mutationFn: async (request: GameActionRequest) => {
      await queryClient.cancelQueries({
        queryKey: sessionKey,
        exact: true,
      });

      const api = await getGameApi();

      return api.performAction(state.session_id, request);
    },

    onSuccess: ({ state: nextState }) => {
      // 이전 응답이 최신 게임 상태를 덮어쓰지 않도록 한다.
      queryClient.setQueryData<GameState>(sessionKey, (current) =>
        current && current.revision > nextState.revision ? current : nextState,
      );

      void queryClient.invalidateQueries({
        queryKey: ['game', 'sessions'],
      });
    },

    onError: async () => {
      // Revision 충돌 또는 응답 유실 시 서버 상태를 재조회한다.
      await queryClient.invalidateQueries({
        queryKey: sessionKey,
        exact: true,
      });
    },

    onSettled: () => {
      requestLock.current = false;
    },
  });

  function move(targetId: string) {
    if (requestLock.current || movement.isPending) {
      return;
    }

    const allowed = state.available_actions.some(
      (action) => action.type === 'move' && action.target_id === targetId,
    );

    if (!allowed) return;

    requestLock.current = true;

    movement.mutate({
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,

      action: {
        type: 'move',
        target_id: targetId,
      },
    });
  }

  const moveActions = state.available_actions.filter((action) => action.type === 'move');

  const hotspots = MOVE_HOTSPOTS[state.location.background_asset_id];

  return (
    <GameLayout
      chapterId={state.chapter.id}
      chapterTitle={state.chapter.title}
      gameTime={state.game_time}
      locationName={state.location.name}
      backgroundAssetId={state.location.background_asset_id}
      overlayContent={{
        pause: <Link to="/title">타이틀로 돌아가기</Link>,
      }}
    >
      {moveActions.map((action) => {
        const bounds = hotspots?.[action.target_id];

        if (!bounds) return null;

        return (
          <SceneHotspot
            key={action.target_id}
            label={action.label}
            {...bounds}
            disabled={movement.isPending}
            onClick={() => move(action.target_id)}
          />
        );
      })}

      {movement.isPending && (
        <p className="r103-exploration-feedback" role="status">
          이동 중...
        </p>
      )}

      {movement.isError && (
        <p className="r103-exploration-feedback r103-exploration-error" role="alert">
          {movement.error instanceof GameApiError
            ? movement.error.message
            : '이동에 실패했습니다. 다시 시도해 주세요.'}
        </p>
      )}
    </GameLayout>
  );
}
