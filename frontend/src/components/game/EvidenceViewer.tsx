import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';

import type { Evidence } from '@/types/game';
import { getAssetUrl } from '@/services/assets/assetService';

import { readStory } from './evidenceStory';
import { EvidenceOverlay } from './EvidenceOverlay';

import '@/styles/evidence.css';

interface EvidenceViewerProps {
  evidence: Evidence;
  newlyAcquired: boolean;
  batch?: Evidence[];
  onSelect?: (id: string) => void;
  onClose: () => void;
}

export function EvidenceViewer({
  evidence,
  newlyAcquired,
  batch = [],
  onSelect,
  onClose,
}: EvidenceViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const readingRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [ratio, setRatio] = useState(1055 / 1491);

  const assetId = evidence.image_asset_id;
  const story = readStory(evidence);
  const index = batch.findIndex((item) => item.evidence_id === evidence.evidence_id);
  const next = batch[index + 1];

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    if (!assetId) return;

    let active = true;

    async function load() {
      try {
        const nextUrl = await getAssetUrl(assetId!);

        if (!active) return;

        if (!nextUrl || nextUrl.includes('fallback.svg')) {
          setFailed(true);
          return;
        }

        setUrl(nextUrl);
      } catch {
        if (active) setFailed(true);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [assetId, attempt]);

  function changeZoom(delta: number) {
    setZoom((value) => Math.max(100, Math.min(250, value + delta)));
  }

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) return;

    function handleWheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey) return;

      event.preventDefault();

      changeZoom(event.deltaY < 0 ? 10 : -10);
    }

    viewport.addEventListener('wheel', handleWheel, {
      passive: false,
    });

    return () => {
      viewport.removeEventListener('wheel', handleWheel);
    };
  }, []);

  function retry() {
    setFailed(false);
    setUrl(null);
    setAttempt((value) => value + 1);
  }

  const imageSize = {
    '--r103-evidence-width-vw': `${(88 * zoom) / 100}vw`,
    '--r103-evidence-width-dvh': `${(88 * ratio * zoom) / 100}dvh`,
  } as CSSProperties;

  return (
    <dialog
      ref={dialogRef}
      className="r103-evidence-dialog"
      data-story={!!story}
      aria-label={evidence.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === '+' || event.key === '=') {
          event.preventDefault();
          changeZoom(10);
        }

        if (event.key === '-') {
          event.preventDefault();
          changeZoom(-10);
        }

        if (event.key === '0') {
          setZoom(100);
        }
      }}
    >
      {newlyAcquired && (
        <span className="r103-evidence-sr-only" role="status">
          새로운 증거가 조사 기록에 등록되었습니다.
        </span>
      )}

      <button type="button" className="r103-evidence-close" onClick={onClose}>
        증거 닫기
      </button>

      {story && (
        <aside className="r103-reading" aria-label="조사 기록">
          <header>
            <span>
              {newlyAcquired ? '기록 추가됨' : '조사 수첩'} / {evidence.evidence_id} ·
              {evidence.acquired_game_time}
            </span>
            <h2>{story.title}</h2>
            <strong>{evidence.title}</strong>
            {story.links.length > 0 && (
              <button
                className="r103-compare"
                onClick={() => {
                  const body = readingRef.current;
                  if (body) body.scrollTop = body.scrollHeight;
                }}
              >
                연결된 기록 {story.links.length}건 ↓
              </button>
            )}
          </header>
          <div ref={readingRef} className="r103-reading-body" tabIndex={0}>
            {story.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {story.links.map((link) => (
              <section key={link.id}>
                <button onClick={() => onSelect?.(link.id)}>기록 대조 · {link.title} ↗</button>
                <p>{link.text}</p>
              </section>
            ))}
          </div>
          <footer>
            {batch.length > 1 && (
              <nav aria-label="함께 발견한 증거">
                {batch.map((item) => (
                  <button
                    key={item.evidence_id}
                    aria-pressed={item.evidence_id === evidence.evidence_id}
                    onClick={() => onSelect?.(item.evidence_id)}
                  >
                    {item.evidence_id}
                  </button>
                ))}
              </nav>
            )}
            {next ? (
              <button onClick={() => onSelect?.(next.evidence_id)}>
                다음 단서 · {next.title} →
              </button>
            ) : (
              <button onClick={onClose}>조사 계속하기 ›</button>
            )}
          </footer>
        </aside>
      )}

      <div
        ref={viewportRef}
        className="r103-evidence-viewport"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        {!assetId ? (
          <p className="r103-record-text">
            {typeof evidence.snapshot.text === 'string'
              ? evidence.snapshot.text
              : '표시할 증거 이미지가 없습니다.'}
          </p>
        ) : failed ? (
          <div className="r103-evidence-error">
            <p role="alert">증거 이미지를 불러올 수 없습니다.</p>

            <button type="button" onClick={retry}>
              다시 시도
            </button>
          </div>
        ) : !url ? (
          <p role="status">증거 확인 중...</p>
        ) : (
          <figure className="r103-evidence-image" style={imageSize}>
            <img
              src={url}
              alt={evidence.title}
              draggable={false}
              onLoad={(event) => {
                const image = event.currentTarget;

                if (image.naturalHeight > 0) {
                  setRatio(image.naturalWidth / image.naturalHeight);
                }
              }}
              onError={() => setFailed(true)}
            />

            <EvidenceOverlay evidence={evidence} />
          </figure>
        )}
      </div>
    </dialog>
  );
}
