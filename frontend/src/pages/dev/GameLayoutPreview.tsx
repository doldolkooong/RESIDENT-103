import { useState } from 'react';
import { GameLayout } from '@/components/game';
import { SceneHotspot } from '@/components/game/SceneHotspot';

const scenes = [
  {
    name: '204호 거실',
    assetId: 'bg/l01_normal',
    hotspots: [
      {
        target: 1,
        label: '204호 현관',
        x: 76,
        y: 18,
        width: 22,
        height: 68,
      },
    ],
  },
  {
    name: '204호 현관',
    assetId: 'bg/l02_normal',
    hotspots: [
      {
        target: 0,
        label: '204호 거실',
        x: 2,
        y: 15,
        width: 20,
        height: 75,
      },
      {
        target: 2,
        label: '2층 복도·게시판',
        x: 36,
        y: 10,
        width: 32,
        height: 78,
      },
    ],
  },
  {
    name: '2층 복도·게시판',
    assetId: 'bg/l03_normal',
    hotspots: [
      {
        target: 1,
        label: '204호 현관',
        x: 83,
        y: 10,
        width: 16,
        height: 80,
      },
    ],
  },
];

export function GameLayoutPreview() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const scene = scenes[sceneIndex];

  return (
    <GameLayout
      chapterId="CH00"
      chapterTitle="프롤로그"
      gameTime="20:00"
      locationName={scene.name}
      backgroundAssetId={scene.assetId}
    >
      {scene.hotspots.map((hotspot) => (
        <SceneHotspot
          key={`${sceneIndex}-${hotspot.target}`}
          label={hotspot.label}
          x={hotspot.x}
          y={hotspot.y}
          width={hotspot.width}
          height={hotspot.height}
          onClick={() => setSceneIndex(hotspot.target)}
        />
      ))}
    </GameLayout>
  );
}
