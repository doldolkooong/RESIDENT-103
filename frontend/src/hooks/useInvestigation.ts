import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getGameApi } from '@/services/api/game';
import type { InvestigationState } from '@/types/gameSave';

export function useInvestigation(sessionId: string) {
  const client = useQueryClient();
  const queryKey = ['game', 'investigation', sessionId];

  const board = useQuery({
    queryKey,
    queryFn: async () => (await getGameApi()).getInvestigation(sessionId),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  // 메모와 관계도는 게임 진행과 별도의 리비전을 공유한다.
  const save = useMutation({
    mutationKey: queryKey,
    retry: false,
    mutationFn: async ({ revision, nodes, edges, notes }: InvestigationState) => {
      await client.cancelQueries({ queryKey });
      const api = await getGameApi();

      return api.saveInvestigation(sessionId, {
        request_id: crypto.randomUUID(),
        expected_revision: revision,
        nodes,
        edges,
        notes,
      });
    },
    onSuccess: (saved) => {
      client.setQueryData<InvestigationState>(queryKey, (current) =>
        current && current.revision > saved.revision ? current : saved,
      );
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });

  return { board, save };
}
