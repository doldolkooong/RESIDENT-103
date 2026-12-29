import { useState } from 'react';
import { Background, Controls, Position, ReactFlow } from '@xyflow/react';
import { FileText, UserRound, NotebookPen, Network, Plus } from 'lucide-react';

import { GameButton } from '@/components/ui';
import { useInvestigation } from '@/hooks/useInvestigation';
import type { GameState } from '@/types/game';
import type { InvestigationState } from '@/types/gameSave';
import { npcNames } from './discovered';

import '@xyflow/react/style.css';

type Node = InvestigationState['nodes'][number];
type Edge = InvestigationState['edges'][number];

const icons = { npc: UserRound, evidence: FileText, note: NotebookPen };

function references(state: GameState, data: InvestigationState) {
  const nodes = [...data.nodes];

  function add(type: Node['type'], reference: string, label: string) {
    if (nodes.some((item) => item.type === type && item.reference_id === reference)) return;
    nodes.push({
      id: type + '-' + reference,
      type,
      reference_id: reference,
      label,
      position: { x: (nodes.length % 3) * 245, y: Math.floor(nodes.length / 3) * 120 },
    });
  }

  state.discovered_npcs.forEach((id) => add('npc', id, npcNames[id]));
  state.evidence.forEach((item) => add('evidence', item.evidence_id, item.title));
  return nodes;
}

function emptyEdge(): Edge {
  return { id: '', source: '', target: '', label: '', memo: '', evidence_ids: [] };
}

export default function RelationshipBoard({ state }: { state: GameState }) {
  const { board, save } = useInvestigation(state.session_id);
  const [draft, setDraft] = useState(emptyEdge);

  if (board.isPending) return <p role="status">인물 관계도 확인 중...</p>;
  if (board.isError)
    return <GameButton onClick={() => void board.refetch()}>관계도 다시 불러오기</GameButton>;

  const data = board.data;
  const choices = references(state, data);
  const source = draft.source || choices[0]?.id;
  const target = draft.target || choices.find((node) => node.id !== source)?.id;
  const visible = choices.filter(
    (item) =>
      item.type === 'npc' ||
      data.nodes.some((node) => item.id === node.id) ||
      item.id === source ||
      item.id === target,
  );
  const saving = save.isPending;
  const canSave =
    source &&
    target &&
    source !== target &&
    draft.label.trim() &&
    visible.length <= 100 &&
    (draft.id || data.edges.length < 200);

  function submit() {
    if (!canSave || saving || !target) return;
    const edge = {
      ...draft,
      id: draft.id || crypto.randomUUID(),
      source,
      target,
      label: draft.label.trim(),
    };
    const edges = draft.id
      ? data.edges.map((item) => (item.id === edge.id ? edge : item))
      : [...data.edges, edge];
    save.mutate({ ...data, nodes: visible, edges }, { onSuccess: () => setDraft(emptyEdge()) });
  }

  function remove() {
    if (!window.confirm('이 연결을 삭제할까요?')) return;
    const edges = data.edges.filter((item) => item.id !== draft.id);
    const nodes = data.nodes.filter(
      (node) =>
        node.type !== 'evidence' ||
        edges.some((edge) => [edge.source, edge.target].includes(node.id)),
    );
    save.mutate({ ...data, nodes, edges }, { onSuccess: () => setDraft(emptyEdge()) });
  }

  if (!choices.length)
    return (
      <section className="r103-empty">
        <Network size={36} />
        <p>아직 연결할 기록이 없습니다.</p>
        <p>이웃과 대화하거나 증거를 조사하면 여기에 표시됩니다.</p>
      </section>
    );

  return (
    <section className="r103-board">
      <div className="r103-graph" aria-label="수사 기록 연결망">
        <ReactFlow
          key={visible.map((node) => node.id).join('|')}
          defaultNodes={visible.map((node) => {
            const Icon = icons[node.type];
            return {
              id: node.id,
              position: node.position,
              className: 'r103-node r103-node--' + node.type,
              sourcePosition: Position.Right,
              targetPosition: Position.Left,
              data: {
                label: (
                  <>
                    <Icon size={16} />
                    {node.label}
                  </>
                ),
              },
            };
          })}
          edges={data.edges.map((edge) => ({
            ...edge,
            type: 'smoothstep',
            style: { stroke: edge.id === draft.id ? '#e6e0d4' : '#b87e73', strokeWidth: 2 },
            labelStyle: { fill: '#e6e0d4' },
            labelBgStyle: { fill: '#191b19' },
          }))}
          nodesConnectable={false}
          nodesDraggable={!saving}
          deleteKeyCode={null}
          onNodeDragStop={(_, node) => {
            if (saving) return;
            const nodes = visible.map((item) =>
              item.id === node.id ? { ...item, position: node.position } : item,
            );
            save.mutate({ ...data, nodes });
          }}
          onEdgeClick={(_, edge) => {
            const match = data.edges.find((item) => item.id === edge.id);
            if (match) setDraft(match);
          }}
          fitView
          fitViewOptions={{ padding: 0.25, maxZoom: 1.15 }}
          minZoom={0.15}
          forceColorMode="dark"
        >
          <Background gap={20} color="#41453e" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <strong>{draft.id ? '연결 수정' : '새 연결'}</strong>
        {choices.length < 2 ? (
          <p>다른 인물이나 증거를 찾아 연결해 보세요.</p>
        ) : (
          <fieldset disabled={saving}>
            <label>
              시작
              <select
                value={source}
                onChange={(e) => setDraft({ ...draft, source: e.target.value, target: '' })}
              >
                {choices.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              대상
              <select
                value={target}
                onChange={(e) => setDraft({ ...draft, target: e.target.value })}
              >
                {choices
                  .filter((item) => item.id !== source)
                  .map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.label}
                    </option>
                  ))}
              </select>
            </label>
            <input
              aria-label="관계 이름"
              maxLength={200}
              placeholder="관계 이름"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            />
            <textarea
              rows={2}
              aria-label="연결 메모"
              maxLength={2000}
              placeholder="추론 메모 (선택)"
              value={draft.memo}
              onChange={(e) => setDraft({ ...draft, memo: e.target.value })}
            />
            {state.evidence.length > 0 && (
              <details>
                <summary>근거로 남길 증거 · {draft.evidence_ids.length}</summary>
                {state.evidence.map(({ evidence_id: id, title }) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={draft.evidence_ids.includes(id)}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          evidence_ids: event.target.checked
                            ? [...draft.evidence_ids, id]
                            : draft.evidence_ids.filter((key) => key !== id),
                        })
                      }
                    />
                    {title}
                  </label>
                ))}
              </details>
            )}
            <GameButton type="submit" variant="primary" disabled={!canSave}>
              {draft.id ? (
                '수정 저장'
              ) : (
                <>
                  <Plus size={15} />
                  연결 저장
                </>
              )}
            </GameButton>
            {draft.id && (
              <div className="r103-note-actions">
                <GameButton variant="ghost" onClick={() => setDraft(emptyEdge())}>
                  취소
                </GameButton>
                <GameButton variant="ghost" onClick={remove}>
                  연결 삭제
                </GameButton>
              </div>
            )}
          </fieldset>
        )}
        {save.isError && <p role="alert">저장하지 못했습니다. 최신 연결을 확인해 주세요.</p>}
        {saving && <p role="status">저장 중...</p>}
        {data.edges.length > 0 && (
          <label>
            저장한 연결
            <select
              value={draft.id}
              onChange={(e) =>
                setDraft(data.edges.find((edge) => edge.id === e.target.value) ?? emptyEdge())
              }
            >
              <option value="">새 연결</option>
              {data.edges.map((edge) => (
                <option key={edge.id} value={edge.id}>
                  {edge.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="r103-muted">
          항목을 끌어 옮기거나 선을 눌러 수정하세요. 위치는 자동으로 저장됩니다.
        </p>
      </form>
    </section>
  );
}
