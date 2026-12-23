import { useEffect, useState } from 'react';
import { loadAssetImage } from '@/services/assets/preload';
import { GameButton, GameLoader } from '@/components/ui';

interface SceneBackgroundProps {
  assetId: string;
}

interface LoadedScene {
  assetId: string;
  url: string;
}

interface SceneState {
  current?: LoadedScene;
  previous?: LoadedScene;
  failed?: string;
}

export function SceneBackground({ assetId }: SceneBackgroundProps) {
  const [scene, setScene] = useState<SceneState>({});
  const [attempt, setAttempt] = useState(0);

  const requestKey = `${assetId}:${attempt}`;

  useEffect(() => {
    let active = true;

    void loadAssetImage(assetId)
      .then((image) => {
        if (!active) return;

        setScene((previous) => ({
          previous: previous.current,
          current: {
            assetId,
            url: image.src,
          },
        }));
      })
      .catch(() => {
        if (!active) return;

        setScene((previous) => ({
          ...previous,
          failed: requestKey,
        }));
      });

    // 이전 공간의 늦은 응답이 최신 화면을 덮지 않도록 한다.
    return () => {
      active = false;
    };
  }, [assetId, requestKey]);

  const failed = scene.failed === requestKey;
  const loading = scene.current?.assetId !== assetId && !failed;

  return (
    <>
      <div className="r103-scene-background" aria-hidden="true">
        {scene.previous && (
          <img className="r103-scene-image" src={scene.previous.url} alt="" draggable={false} />
        )}

        {scene.current && (
          <img
            key={scene.current.assetId}
            className="r103-scene-image r103-scene-image--enter"
            data-scene-asset={scene.current.assetId}
            src={scene.current.url}
            alt=""
            draggable={false}
          />
        )}

        <div className="r103-scene-vignette" />
      </div>

      {(loading || failed) && (
        <div className="r103-scene-status">
          {failed ? (
            <>
              <p role="alert">공간을 불러올 수 없습니다.</p>

              <GameButton onClick={() => setAttempt((value) => value + 1)}>다시 시도</GameButton>
            </>
          ) : (
            <GameLoader message="공간을 불러오는 중..." />
          )}
        </div>
      )}
    </>
  );
}
