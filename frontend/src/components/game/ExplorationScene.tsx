import { NpcDialogueScene } from './NpcDialogueScene';
import { lazy, Suspense, useContext, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { ArrowRight, CircleCheck, Footprints, MessageCircle, Search } from 'lucide-react';
import { GameButton, GameModal } from '@/components/ui';
import { CinematicPlayer, type CinematicFrames } from '@/components/cinematic/CinematicPlayer';
import { prologueScene, PrologueContext } from '@/pages/game/prologueFrames';
import { ApartmentMap } from './ApartmentMap';
import { InvestigationNotebook } from './InvestigationNotebook';
import { GameLayout } from './GameLayout';
import { SceneHotspot } from './SceneHotspot';
import { EvidenceViewer } from './EvidenceViewer';
import { SessionControls } from './SessionControls';
import { HorrorEvent, StoryScene } from './StoryScene';
import { useGameStore } from '@/stores/gameStore';

import { MOVE_HOTSPOTS } from './explorationHotspots';
import { EVIDENCE_HOTSPOTS } from './evidenceHotspots';

import { GameApiError, getGameApi } from '@/services/api/game';

import type {
  GameState,
  GameActionRequest,
  GameAction,
  GameEvent,
  AvailableAction,
} from '@/types/game';

import '@/styles/exploration.css';

const RelationshipBoard = lazy(() => import('./RelationshipBoard'));

interface ExplorationSceneProps {
  state: GameState;
}

export function ExplorationScene({ state }: ExplorationSceneProps) {
  const queryClient = useQueryClient();
  const requestLock = useRef(false);
  const setOverlay = useGameStore((store) => store.setOverlay);
  const showPrologue = useContext(PrologueContext);
  const [interlude, setInterlude] = useState<CinematicFrames>();
  const [scare, setScare] = useState<GameEvent>();
  const [decision, setDecision] = useState<AvailableAction>();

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

    onSuccess: ({ state: nextState, events }, request) => {
      const current = queryClient.setQueryData<GameState>(sessionKey, (previous) =>
        previous && previous.revision > nextState.revision ? previous : nextState,
      );

      const notice =
        events.find((item) => item.type === 'notification') ??
        events.find((item) => item.type === 'horror_triggered');
      const frames =
        showPrologue && current?.revision === nextState.revision
          ? prologueScene(nextState, events)
          : undefined;
      setInterlude(frames);
      // 노크와 방송 잡음은 같은 서버 이벤트의 시네마틱과 중복해서 띄우지 않는다.
      setScare(frames && notice?.type === 'horror_triggered' ? undefined : notice);
      const acquired = events.find((item) => item.type === 'evidence_acquired')?.payload
        .evidence_id;
      const evidenceId =
        typeof acquired === 'string'
          ? acquired
          : request.action.type === 'inspect'
            ? request.action.target_id
            : null;
      if (
        evidenceId &&
        current?.location.id === state.location.id &&
        current.evidence.some((item) => item.evidence_id === evidenceId)
      ) {
        setSelected({
          id: evidenceId,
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
      setScare(undefined);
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

  if (interlude && !selectedEvidence) {
    return <CinematicPlayer frames={interlude} onComplete={() => setInterlude(undefined)} />;
  }

  if (pendingEvent?.type === 'dialogue_started') {
    return <NpcDialogueScene key={pendingEvent.event_id} state={state} event={pendingEvent} />;
  }

  if (state.ending) {
    return <StoryScene state={state} busy={false} onContinue={() => undefined} />;
  }

  const contactActions = state.available_actions.filter(
    (action) => action.type === 'interact' && action.target_id.startsWith('first_contact_'),
  );
  const extraActions = state.available_actions.filter((action) => {
    if (state.chapter.id === 'CH00') return false;
    if (action.type === 'move') return !moveHotspots?.[action.target_id];
    if (action.type === 'inspect')
      return !evidenceHotspots.some((item) => item.evidenceId === action.target_id);
    return (
      !contactActions.includes(action) &&
      action.type !== 'acknowledge_event' &&
      !action.target_id.startsWith('assist_')
    );
  });

  return (
    <>
      <GameLayout
        chapterId={state.chapter.id}
        chapterTitle={state.chapter.title}
        gameTime={state.game_time}
        locationName={state.location.name}
        backgroundAssetId={backgroundId}
        overlayContent={{
          pause: (
            <>
              <SessionControls state={state} />
              <Link to="/title">타이틀로 돌아가기</Link>
            </>
          ),
          notebook: (
            <InvestigationNotebook
              state={state}
              onInspect={(id) => {
                setOverlay('none');
                inspect(id);
              }}
            />
          ),
          relationship: (
            <Suspense fallback={<p role="status">관계도를 펼치는 중...</p>}>
              <RelationshipBoard state={state} />
            </Suspense>
          ),
          map: (
            <ApartmentMap
              state={state}
              onAction={({ type, target_id }) => {
                setOverlay('none');
                perform({ type, target_id });
              }}
            />
          ),
        }}
      >
        <StoryScene
          state={state}
          busy={actionMutation.isPending}
          onContinue={() =>
            perform({ type: 'acknowledge_event', target_id: pendingEvent.event_id })
          }
        />
        {scare && !selected && <HorrorEvent key={scare.event_id} event={scare} />}
        {extraActions.length > 0 && (
          <section
            className="r103-story-actions"
            data-location={state.location.id}
            aria-label="주변 행동"
          >
            <h2>
              <span>103</span> {state.location.name}
            </h2>
            {[...extraActions]
              .sort((a, b) => Number(a.type === 'move') - Number(b.type === 'move'))
              .map((item) => {
                const { type, target_id, label } = item;
                const Icon =
                  type === 'move'
                    ? Footprints
                    : type === 'interact'
                      ? MessageCircle
                      : type === 'confirm'
                        ? CircleCheck
                        : Search;
                return (
                  <button
                    key={type + target_id}
                    type="button"
                    disabled={actionMutation.isPending}
                    data-kind={type}
                    onClick={() => {
                      if (type === 'confirm' && /^(F0[1-5]|S14[A-C]|R01)$/.test(target_id)) {
                        setDecision(item);
                      } else {
                        perform({ type, target_id });
                      }
                    }}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                    <ArrowRight size={14} />
                  </button>
                );
              })}
          </section>
        )}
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

        {!pendingEvent &&
          evidenceHotspots.map(({ evidenceId, ...bounds }) => {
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
            {actionMutation.variables?.action.type === 'inspect'
              ? '증거 조사 중...'
              : actionMutation.variables?.action.type === 'move'
                ? '이동 중...'
                : '진행 중...'}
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

      {decision && (
        <GameModal open title="선택 확인" onClose={() => setDecision(undefined)}>
          <div className="r103-decision">
            <p>{decision.label}</p>
            <p className="r103-muted">이 선택은 이후의 이야기에 영향을 줍니다.</p>
            <div className="r103-note-actions">
              <GameButton variant="ghost" onClick={() => setDecision(undefined)}>
                돌아가기
              </GameButton>
              <GameButton
                variant="primary"
                onClick={() => {
                  setDecision(undefined);
                  perform({ type: decision.type, target_id: decision.target_id });
                }}
              >
                선택 확정
              </GameButton>
            </div>
          </div>
        </GameModal>
      )}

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
