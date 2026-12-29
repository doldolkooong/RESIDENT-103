import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';

import type { Evidence } from '@/types/game';
import { getAssetUrl } from '@/services/assets/assetService';

import { EvidenceOverlay } from './EvidenceOverlay';

import '@/styles/evidence.css';

interface EvidenceViewerProps {
  evidence: Evidence;
  newlyAcquired: boolean;
  onClose: () => void;
}

export function EvidenceViewer({ evidence, newlyAcquired, onClose }: EvidenceViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [ratio, setRatio] = useState(1055 / 1491);

  const assetId = evidence.image_asset_id;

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
