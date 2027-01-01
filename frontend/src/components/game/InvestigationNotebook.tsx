import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, FileText, NotebookPen, MessagesSquare, Search } from 'lucide-react';

import { GameButton } from '@/components/ui';
import { useInvestigation } from '@/hooks/useInvestigation';
import { getGameApi } from '@/services/api/game';
import type { GameState, NpcId } from '@/types/game';
import { readStory } from './evidenceStory';
import { npcNames } from './discovered';

const tabs = [
  { id: 'evidence', label: '증거', Icon: FileText },
  { id: 'dialogues', label: '대화 기록', Icon: MessagesSquare },
  { id: 'notes', label: '내 메모', Icon: NotebookPen },
] as const;

type Tab = (typeof tabs)[number]['id'];

interface NotebookProps {
  state: GameState;
  onInspect: (id: string) => void;
}

export function InvestigationNotebook({ state, onInspect }: NotebookProps) {
  const [tab, setTab] = useState<Tab>('evidence');
  const [active, setActive] = useState('');
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState<NpcId | ''>('');

  const history = useQuery({
    queryKey: ['game', 'dialogues', state.session_id],
    queryFn: async () => (await getGameApi()).listDialogues(state.session_id),
    enabled: tab === 'dialogues',
    staleTime: 0,
  });

  const matches = (value: string) => value.toLowerCase().includes(search.trim().toLowerCase());
  const evidence = state.evidence.filter((item) => {
    if (!search.trim()) return true;
    const story = readStory(item);
    return matches(
      [
        item.title,
        item.snapshot.text,
        story?.title,
        ...(story?.paragraphs ?? []),
        ...(story?.links.map((link) => link.text) ?? []),
      ].join(' '),
    );
  });
  const current = evidence.find((item) => item.evidence_id === active) ?? evidence.at(-1);
  const entry = current && readStory(current);
  const messages = history.data?.filter(
    (message) => (!person || message.npc_id === person) && matches(message.content),
  );

  return (
    <section className="r103-investigation">
      <nav className="r103-switches" aria-label="조사 기록 분류">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setSearch('');
            }}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>

      {tab !== 'notes' && (
        <div className="r103-record-filters">
          {tab === 'dialogues' && (
            <select
              value={person}
              aria-label="대화 상대 선택"
              onChange={(e) => setPerson(e.target.value as NpcId | '')}
            >
              <option value="">전체 인물</option>
              {state.discovered_npcs.map((id) => (
                <option key={id} value={id}>
                  {npcNames[id]}
                </option>
              ))}
            </select>
          )}
          <label>
            <Search size={16} />
            <input
              type="search"
              aria-label="기록 검색"
              placeholder={tab === 'evidence' ? '증거 이름 또는 내용 검색' : '대화 내용 검색'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
      )}
      {tab === 'evidence' && (
        <div className="r103-files">
          {!current ? (
            <p className="r103-empty">
              {search ? '일치하는 증거가 없습니다.' : '아직 조사한 증거가 없습니다.'}
            </p>
          ) : (
            <>
              <div className="r103-file-list">
                {evidence.map((item) => (
                  <button
                    type="button"
                    key={item.evidence_id}
                    aria-pressed={item === current}
                    onClick={() => setActive(item.evidence_id)}
                  >
                    <span>{item.evidence_id.slice(1)}</span>
                    {item.title}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
              <article className="r103-paper" key={current.evidence_id}>
                <small>서림아파트 103동 / {current.acquired_game_time}</small>
                <h3>{entry?.title ?? '조사 기록'}</h3>
                <p className="r103-record-text">{String(current.snapshot.text ?? '')}</p>
                {current.overlay_values.current_votes ? (
                  <p className="r103-votes">
                    현재 회신 ·{' '}
                    {Object.entries(current.overlay_values.current_votes)
                      .map(([house, vote]) => house + '호 ' + String(vote))
                      .join(' / ')}
                  </p>
                ) : null}
                {entry && <p>{entry.paragraphs[0]}</p>}
                <GameButton onClick={() => onInspect(current.evidence_id)}>자세히 보기</GameButton>
              </article>
            </>
          )}
        </div>
      )}
      {tab === 'dialogues' && (
        <div className="r103-entries">
          {history.isPending ? (
            <p role="status">대화 기록 확인 중...</p>
          ) : history.isError ? (
            <GameButton onClick={() => void history.refetch()}>대화 기록 다시 불러오기</GameButton>
          ) : messages?.length ? (
            messages.map((message) => (
              <article key={message.message_id}>
                <strong>
                  {message.role === 'player' ? '나 → ' : ''}
                  {npcNames[message.npc_id]}
                </strong>
                <p>{message.content}</p>
              </article>
            ))
          ) : (
            <p className="r103-empty">
              {search ? '일치하는 대화가 없습니다.' : '아직 나눈 대화가 없습니다.'}
            </p>
          )}
        </div>
      )}
      {tab === 'notes' && <Notes sessionId={state.session_id} />}
    </section>
  );
}

function Notes({ sessionId }: { sessionId: string }) {
  const { board, save } = useInvestigation(sessionId);
  const [editing, setEditing] = useState('');
  const [draft, setDraft] = useState('');

  if (board.isPending) return <p role="status">메모 확인 중...</p>;
  if (board.isError)
    return <GameButton onClick={() => void board.refetch()}>메모 다시 불러오기</GameButton>;
  const data = board.data;

  function clear() {
    setDraft('');
    setEditing('');
  }

  function submit() {
    const content = draft.trim();
    if (!content || save.isPending) return;
    const notes = editing
      ? data.notes.map((note) => (note.id === editing ? { ...note, content } : note))
      : [{ id: crypto.randomUUID(), content }, ...data.notes];

    save.mutate({ ...data, notes }, { onSuccess: clear });
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          aria-label="메모 내용"
          value={draft}
          disabled={save.isPending}
          maxLength={2000}
          rows={3}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="수상한 점이나 다음에 물어볼 내용을 기록하세요."
        />
        <div className="r103-note-actions">
          <span>{data.notes.length} / 100</span>
          {editing && (
            <GameButton variant="ghost" onClick={clear}>
              취소
            </GameButton>
          )}
          <GameButton
            type="submit"
            variant="primary"
            loading={save.isPending}
            disabled={!draft.trim() || (!editing && data.notes.length >= 100)}
          >
            {editing ? '수정 저장' : '메모 저장'}
          </GameButton>
        </div>
      </form>
      {save.isError && (
        <p role="alert">저장하지 못했습니다. 최신 메모를 확인한 뒤 다시 시도해 주세요.</p>
      )}
      <div className="r103-entries">
        {data.notes.map((note) => (
          <article key={note.id}>
            <p>{note.content}</p>
            <div className="r103-note-actions">
              <GameButton
                variant="ghost"
                disabled={save.isPending}
                onClick={() => {
                  setEditing(note.id);
                  setDraft(note.content);
                }}
              >
                수정
              </GameButton>
              <GameButton
                variant="ghost"
                disabled={save.isPending}
                onClick={() => {
                  if (window.confirm('이 메모를 삭제할까요?')) {
                    save.mutate(
                      { ...data, notes: data.notes.filter((item) => item.id !== note.id) },
                      {
                        onSuccess: () => {
                          if (editing === note.id) clear();
                        },
                      },
                    );
                  }
                }}
              >
                삭제
              </GameButton>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
