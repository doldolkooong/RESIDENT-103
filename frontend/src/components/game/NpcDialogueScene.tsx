import { useEffect, useRef, useState } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { AudioLines, Send } from 'lucide-react';

import { SceneBackground } from './SceneBackground';
import { GameButton } from '@/components/ui';

import { GameApiError, getGameApi } from '@/services/api/game';

import { getAssetUrl } from '@/services/assets/assetService';

import type { DialogueRequest, GameActionRequest, GameEvent, GameState } from '@/types/game';

import '@/styles/npc-dialogue.css';

interface NpcDialogueSceneProps {
  state: GameState;
  event: GameEvent;
}

type Operation =
  { kind: 'send'; request: DialogueRequest } | { kind: 'finish'; request: GameActionRequest };

const NPC_ID = 'NPC04';

const NEUTRAL_PORTRAIT = 'npc/npc04/npc04_neutral';

function NpcPortrait({ assetId }: { assetId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        let result = await getAssetUrl(assetId);

        if (result.includes('fallback.svg')) {
          result = await getAssetUrl(NEUTRAL_PORTRAIT);
        }

        if (!active) return;

        if (result.includes('fallback.svg')) {
          setFailed(true);
        } else {
          setUrl(result);
        }
      } catch {
        if (active) setFailed(true);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [assetId]);

  if (failed) {
    return <p role="status">인물 이미지를 불러올 수 없습니다.</p>;
  }

  if (!url) {
    return <p role="status">상대방 확인 중...</p>;
  }

  return (
    <img
      className="r103-npc-portrait"
      src={url}
      alt="한유진"
      data-portrait-asset={assetId}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

function NpcLine({ text }: { text: string }) {
  const characters = Array.from(text);

  const [visible, setVisible] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? characters.length : 0,
  );

  const complete = visible >= characters.length;

  useEffect(() => {
    if (complete) return;

    const timer = window.setTimeout(() => {
      setVisible((value) => value + 1);
    }, 25);

    return () => window.clearTimeout(timer);
  }, [visible, complete]);

  return (
    <>
      <p>
        <span className="r103-sr-only">{text}</span>

        <span aria-hidden="true">{characters.slice(0, visible).join('')}</span>
      </p>

      {!complete && (
        <button
          type="button"
          className="r103-npc-reveal"
          onClick={() => setVisible(characters.length)}
        >
          전체 표시
        </button>
      )}
    </>
  );
}

export function NpcDialogueScene({ state, event }: NpcDialogueSceneProps) {
  const queryClient = useQueryClient();

  const requestLock = useRef(false);
  const historyRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState('');

  const recording = event.payload.contact_method === 'first_contact_recording';

  const intercom = event.payload.contact_method === 'first_contact_intercom';

  const sessionKey = ['game', 'session', state.session_id];

  const dialogueKey = ['game', 'dialogues', state.session_id];

  const history = useQuery({
    queryKey: dialogueKey,

    queryFn: async () => {
      const api = await getGameApi();
      return api.listDialogues(state.session_id);
    },

    refetchOnMount: 'always',
    staleTime: 0,
  });

  const messages = (history.data ?? []).filter((message) => message.npc_id === NPC_ID);

  const latestNpc = [...messages].reverse().find((message) => message.role === 'npc');

  const portrait = latestNpc?.portrait_asset_id ?? NEUTRAL_PORTRAIT;

  useEffect(() => {
    const element = historyRef.current;

    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [history.data]);

  const operation = useMutation({
    retry: false,

    mutationFn: async (input: Operation) => {
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: sessionKey,
          exact: true,
        }),

        queryClient.cancelQueries({
          queryKey: dialogueKey,
          exact: true,
        }),
      ]);

      const api = await getGameApi();

      if (input.kind === 'send') {
        const response = await api.sendDialogue(state.session_id, input.request);

        return response.state;
      }

      const response = await api.performAction(state.session_id, input.request);

      return response.state;
    },

    onSuccess: async (nextState, input) => {
      queryClient.setQueryData<GameState>(sessionKey, (current) =>
        current && current.revision > nextState.revision ? current : nextState,
      );

      void queryClient.invalidateQueries({
        queryKey: ['game', 'sessions'],
      });

      if (input.kind === 'send') {
        setDraft('');

        await queryClient.invalidateQueries({
          queryKey: dialogueKey,
          exact: true,
        });
      }
    },

    onError: async () => {
      // 응답 유실 및 Revision 충돌 시 실제 저장 상태를 확인한다.
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: sessionKey,
          exact: true,
        }),

        queryClient.invalidateQueries({
          queryKey: dialogueKey,
          exact: true,
        }),
      ]);
    },

    onSettled: () => {
      requestLock.current = false;
    },
  });

  const busy = operation.isPending;

  function getCurrentState() {
    return queryClient.getQueryData<GameState>(sessionKey) ?? state;
  }

  function send() {
    const message = draft.trim();

    if (
      recording ||
      requestLock.current ||
      busy ||
      history.isPending ||
      history.isError ||
      !message ||
      message.length > 1000
    ) {
      return;
    }

    const current = getCurrentState();

    if (current.pending_events[0]?.event_id !== event.event_id) {
      return;
    }

    requestLock.current = true;

    operation.mutate({
      kind: 'send',

      request: {
        request_id: crypto.randomUUID(),
        expected_revision: current.revision,
        npc_id: NPC_ID,
        message,
      },
    });
  }

  function finish() {
    if (requestLock.current || busy) return;

    const current = getCurrentState();

    const allowed = current.available_actions.some(
      (action) => action.type === 'acknowledge_event' && action.target_id === event.event_id,
    );

    if (!allowed) return;

    requestLock.current = true;

    operation.mutate({
      kind: 'finish',

      request: {
        request_id: crypto.randomUUID(),
        expected_revision: current.revision,

        action: {
          type: 'acknowledge_event',
          target_id: event.event_id,
        },
      },
    });
  }

  return (
    <main className="r103-game-viewport" aria-label="NPC 대화">
      <div className="r103-game-stage">
        <SceneBackground assetId={state.location.background_asset_id} />

        <div className="r103-npc-dim" />

        <div className="r103-npc-context">
          <span>
            {state.chapter.id} · {state.chapter.title}
          </span>

          <span>
            {state.game_time} · {state.location.name}
          </span>
        </div>

        <div className="r103-npc-layout">
          <section className="r103-npc-person" aria-label="대화 상대">
            {recording ? (
              <div className="r103-npc-recording">
                <AudioLines size={64} />
                <p>인터폰 녹음 기록</p>
              </div>
            ) : (
              <NpcPortrait key={portrait} assetId={portrait} />
            )}
          </section>

          <section className="r103-npc-panel">
            <header className="r103-npc-header">
              <p>{recording ? '녹음 메시지' : intercom ? '인터폰 연결' : '205호 입주민'}</p>

              <h1>한유진</h1>
            </header>

            <div ref={historyRef} className="r103-npc-history" aria-label="대화 기록">
              {history.isPending && <p role="status">대화 연결 중...</p>}

              {history.isError && (
                <div role="alert">
                  <p>대화 기록을 불러올 수 없습니다.</p>

                  <GameButton variant="ghost" onClick={() => void history.refetch()}>
                    다시 시도
                  </GameButton>
                </div>
              )}

              {messages.map((message) => (
                <article
                  key={message.message_id}
                  className={`r103-npc-line r103-npc-line--${message.role}`}
                >
                  <span className="r103-npc-speaker">
                    {message.role === 'player' ? '나' : '한유진'}
                  </span>

                  {message.message_id === latestNpc?.message_id ? (
                    <NpcLine text={message.content} />
                  ) : (
                    <p>{message.content}</p>
                  )}
                </article>
              ))}

              {busy && operation.variables?.kind === 'send' && (
                <p role="status" className="r103-npc-thinking">
                  한유진이 답변하고 있습니다...
                </p>
              )}
            </div>

            {operation.isError && (
              <p className="r103-npc-error" role="alert">
                {operation.error instanceof GameApiError
                  ? operation.error.message
                  : '처리에 실패했습니다. 대화 기록을 확인해 주세요.'}
              </p>
            )}

            {!recording && (
              <form
                className="r103-npc-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <textarea
                  aria-label="대화 입력"
                  placeholder="대화를 입력하세요..."
                  value={draft}
                  maxLength={1000}
                  rows={2}
                  disabled={busy || history.isPending || history.isError}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />

                <button
                  type="submit"
                  aria-label="메시지 전송"
                  disabled={busy || history.isPending || history.isError || !draft.trim()}
                >
                  <Send size={20} />
                </button>
              </form>
            )}

            <footer className="r103-npc-footer">
              {!recording && <span>{draft.length}/1000</span>}

              <GameButton variant="ghost" disabled={busy || history.isPending} onClick={finish}>
                {recording ? '확인 완료' : '대화 종료'}
              </GameButton>
            </footer>
          </section>
        </div>
      </div>
    </main>
  );
}
