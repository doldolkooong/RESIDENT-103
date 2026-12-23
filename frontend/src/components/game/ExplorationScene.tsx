import { NpcDialogueScene } from './NpcDialogueScene';
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { GameLayout } from './GameLayout';
import { SceneHotspot } from './SceneHotspot';
import { EvidenceViewer } from './EvidenceViewer';

import { MOVE_HOTSPOTS } from './explorationHotspots';
import { EVIDENCE_HOTSPOTS } from './evidenceHotspots';

import { GameApiError, getGameApi } from '@/services/api/game';

import type { GameState, GameActionRequest, GameAction } from '@/types/game';

import '@/styles/exploration.css';

interface ExplorationSceneProps {
  state: GameState;
}

export function ExplorationScene({ state }: ExplorationSceneProps) {
  const queryClient = useQueryClient();
  const requestLock = useRef(false);

  const [selected, setSelected] = useState<{
    id: string;
    newlyAcquired: boolean;
  } | null>(null);

  const sessionKey = ['game', 'session', state.session_id];

  const actionMutation = useMutation({
    retry: false,

    mutationFn: async (request: GameActionRequest) => {
      await queryClient.cancelQueries({
        queryKey: sessionKey,
        exact: true,
      });

      const api = await getGameApi();

      return api.performAction(state.session_id, request);
    },

    onSuccess: ({ state: nextState }, request) => {
      const current = queryClient.setQueryData<GameState>(sessionKey, (previous) =>
        previous && previous.revision > nextState.revision ? previous : nextState,
      );

      if (
        request.action.type === 'inspect' &&
        current?.location.id === state.location.id &&
        current.evidence.some((item) => item.evidence_id === request.action.target_id)
      ) {
        setSelected({
          id: request.action.target_id,
          newlyAcquired: true,
        });
      }

      void queryClient.invalidateQueries({
        queryKey: ['game', 'sessions'],
      });
    },

    onError: async () => {
      await queryClient.invalidateQueries({
        queryKey: sessionKey,
        exact: true,
      });
    },

    onSettled: () => {
      requestLock.current = false;
    },
  });

  function perform(action: GameAction) {
    if (requestLock.current || actionMutation.isPending) {
      return;
    }

    const allowed = state.available_actions.some(
      (item) => item.type === action.type && item.target_id === action.target_id,
    );

    if (!allowed) return;

    requestLock.current = true;

    actionMutation.mutate({
      request_id: crypto.randomUUID(),
      expected_revision: state.revision,
      action,
    });
  }

  function inspect(evidenceId: string) {
    if (requestLock.current || actionMutation.isPending) {
      return;
    }

    const collected = state.evidence.find((item) => item.evidence_id === evidenceId);

    if (collected) {
      setSelected({
        id: evidenceId,
        newlyAcquired: false,
      });

      return;
    }

    perform({
      type: 'inspect',
      target_id: evidenceId,
    });
  }

  const moveActions = state.available_actions.filter((action) => action.type === 'move');

  const backgroundId = state.location.background_asset_id;

  const moveHotspots = MOVE_HOTSPOTS[backgroundId];

  const evidenceHotspots = EVIDENCE_HOTSPOTS[backgroundId] ?? [];

  const selectedEvidence = state.evidence.find((item) => item.evidence_id === selected?.id);

  const pendingEvent = state.pending_events[0];

  if (
    pendingEvent?.type === 'dialogue_started' &&
    pendingEvent.payload.scene_id === 'P03' &&
    pendingEvent.payload.npc_id === 'NPC04'
  ) {
    return <NpcDialogueScene key={pendingEvent.event_id} state={state} event={pendingEvent} />;
  }

  const contactActions = state.available_actions.filter(
    (action) => action.type === 'interact' && action.target_id.startsWith('first_contact_'),
  );

  return (
    <>
      <GameLayout
        chapterId={state.chapter.id}
        chapterTitle={state.chapter.title}
        gameTime={state.game_time}
        locationName={state.location.name}
        backgroundAssetId={backgroundId}
        overlayContent={{
          pause: <Link to="/title">타이틀로 돌아가기</Link>,
        }}
      >
        {contactActions.length > 0 && (
          <section className="r103-npc-contacts" aria-label="현관 상호작용">
            {contactActions.map((action) => (
              <button
                key={action.target_id}
                type="button"
                className="r103-npc-contact-button"
                disabled={actionMutation.isPending}
                onClick={() =>
                  perform({
                    type: 'interact',
                    target_id: action.target_id,
                  })
                }
              >
                {action.label}
              </button>
            ))}
          </section>
        )}

        {moveActions.map((action) => {
          const bounds = moveHotspots?.[action.target_id];

          if (!bounds) return null;

          return (
            <SceneHotspot
              key={action.target_id}
              label={action.label}
              {...bounds}
              disabled={actionMutation.isPending}
              onClick={() =>
                perform({
                  type: 'move',
                  target_id: action.target_id,
                })
              }
            />
          );
        })}

        {evidenceHotspots.map(({ evidenceId, ...bounds }) => {
          const available = state.available_actions.find(
            (action) => action.type === 'inspect' && action.target_id === evidenceId,
          );

          const collected = state.evidence.find((item) => item.evidence_id === evidenceId);

          if (!available && !collected) return null;

          return (
            <SceneHotspot
              key={evidenceId}
              kind="inspect"
              label={collected?.title ?? available?.label ?? evidenceId}
              {...bounds}
              disabled={actionMutation.isPending}
              onClick={() => inspect(evidenceId)}
            />
          );
        })}

        {actionMutation.isPending && (
          <p className="r103-exploration-feedback" role="status">
            {actionMutation.variables?.action.type === 'inspect' ? '증거 조사 중...' : '이동 중...'}
          </p>
        )}

        {actionMutation.isError && (
          <p className="r103-exploration-feedback r103-exploration-error" role="alert">
            {actionMutation.error instanceof GameApiError
              ? actionMutation.error.message
              : actionMutation.variables?.action.type === 'inspect'
                ? '증거 조사에 실패했습니다. 다시 시도해 주세요.'
                : '이동에 실패했습니다. 다시 시도해 주세요.'}
          </p>
        )}
      </GameLayout>

      {selected && selectedEvidence && (
        <EvidenceViewer
          key={selectedEvidence.evidence_id}
          evidence={selectedEvidence}
          newlyAcquired={selected.newlyAcquired}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
