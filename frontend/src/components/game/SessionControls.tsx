import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { GameButton } from '@/components/ui';
import { getGameApi } from '@/services/api/game';
import { useGameStore } from '@/stores/gameStore';
import type { GameState } from '@/types/game';

export function SessionControls({ state }: { state: GameState }) {
  const queryClient = useQueryClient();
  const setOverlay = useGameStore((store) => store.setOverlay);
  const sessionId = state.session_id;
  const saves = useQuery({
    queryKey: ['game', 'checkpoints', sessionId],
    queryFn: async () => (await getGameApi()).listCheckpoints(sessionId),
  });

  const operation = useMutation({
    mutationFn: async (id?: string) => {
      const api = await getGameApi();
      const request = { request_id: crypto.randomUUID(), expected_revision: state.revision };
      if (id) return api.restoreCheckpoint(sessionId, id, request);
      await api.createCheckpoint(sessionId, request);
    },
    onSuccess: async (restored) => {
      if (!restored) {
        await saves.refetch();
        return;
      }
      queryClient.removeQueries({ queryKey: ['game', 'investigation', sessionId] });
      queryClient.removeQueries({ queryKey: ['game', 'dialogues', sessionId] });
      queryClient.setQueryData(['game', 'session', sessionId], restored);
      await queryClient.invalidateQueries({ queryKey: ['game'] });
      setOverlay('none');
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ['game', 'session', sessionId] }),
  });

  return (
    <section className="r103-session-controls">
      {state.status === 'active' && (
        <GameButton disabled={operation.isPending} onClick={() => operation.mutate(undefined)}>
          현재 진행 저장
        </GameButton>
      )}
      {saves.isPending && <p role="status">저장 기록 확인 중...</p>}
      {saves.data?.length === 0 && <p className="r103-muted">수동 저장 기록이 없습니다.</p>}
      {saves.data?.map((save) => (
        <GameButton
          key={save.checkpoint_id}
          variant="ghost"
          disabled={operation.isPending}
          onClick={() => operation.mutate(save.checkpoint_id)}
        >
          {save.chapter_id} · {save.game_time} · {new Date(save.created_at).toLocaleString('ko-KR')}{' '}
          불러오기
        </GameButton>
      ))}
      {(operation.isError || saves.isError) && <p role="alert">저장 기록을 확인해 주세요.</p>}
    </section>
  );
}
