import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';

import { GameHud } from '@/components/game/GameHud';
import { SceneHotspot } from '@/components/game/SceneHotspot';
import { SceneBackground } from '@/components/game/SceneBackground';
import { useGameShortcuts } from '@/hooks/useGameShortcuts';
import { useGameStore } from '@/stores/gameStore';
import { loadAssetImage } from '@/services/assets/preload';

vi.mock('@/services/assets/preload', () => ({
  loadAssetImage: vi.fn(),
}));

const loadImage = vi.mocked(loadAssetImage);

function createImage(assetId: string): HTMLImageElement {
  const image = document.createElement('img');
  image.src = `/assets/${assetId}.webp`;
  return image;
}

beforeEach(() => {
  useGameStore.setState({ overlay: 'none' });

  loadImage.mockReset();
  loadImage.mockImplementation(async (assetId) => createImage(assetId));
});

describe('Game HUD', () => {
  function renderHud() {
    return render(
      <GameHud
        chapterId="CH00"
        chapterTitle="프롤로그"
        gameTime="20:00"
        locationName="204호 거실"
      />,
    );
  }

  it('renders chapter, time and location', () => {
    renderHud();

    expect(screen.getByText('CHAPTER 00')).toBeVisible();
    expect(screen.getByText('20:00')).toBeVisible();
    expect(screen.getByText('103동 · 204호 거실')).toBeVisible();
  });

  it.each([
    ['조사 노트', 'notebook'],
    ['지도', 'map'],
    ['관계도', 'relationship'],
    ['설정', 'settings'],
    ['일시정지', 'pause'],
  ])('opens %s', (label, overlay) => {
    renderHud();

    fireEvent.click(screen.getByRole('button', { name: label }));

    expect(useGameStore.getState().overlay).toBe(overlay);
  });

  it('toggles an active overlay', () => {
    renderHud();

    const button = screen.getByRole('button', {
      name: '관계도',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(useGameStore.getState().overlay).toBe('none');
  });
});

describe('Game Shortcuts', () => {
  it.each([
    ['n', 'notebook'],
    ['m', 'map'],
    ['r', 'relationship'],
    ['Escape', 'pause'],
    ['R', 'relationship'],
  ])('handles shortcut %s', (key, overlay) => {
    renderHook(() => useGameShortcuts());

    fireEvent.keyDown(window, { key });

    expect(useGameStore.getState().overlay).toBe(overlay);
  });

  it('ignores keyboard input inside a text field', () => {
    renderHook(() => useGameShortcuts());
    render(<input aria-label="대화 입력" />);

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'r' });

    expect(useGameStore.getState().overlay).toBe('none');
  });

  it('ignores modifier keys', () => {
    renderHook(() => useGameShortcuts());

    fireEvent.keyDown(window, {
      key: 'r',
      ctrlKey: true,
    });

    expect(useGameStore.getState().overlay).toBe('none');
  });

  it('ignores repeated key events', () => {
    renderHook(() => useGameShortcuts());

    fireEvent.keyDown(window, {
      key: 'r',
      repeat: true,
    });

    expect(useGameStore.getState().overlay).toBe('none');
  });

  it('does not switch an open overlay', () => {
    useGameStore.setState({ overlay: 'map' });

    renderHook(() => useGameShortcuts());

    fireEvent.keyDown(window, { key: 'r' });

    expect(useGameStore.getState().overlay).toBe('map');
  });

  it('removes the listener on unmount', () => {
    const { unmount } = renderHook(() => useGameShortcuts());

    unmount();

    fireEvent.keyDown(window, { key: 'r' });

    expect(useGameStore.getState().overlay).toBe('none');
  });
});

describe('Scene Hotspot', () => {
  it('renders a named interaction area', () => {
    render(
      <SceneHotspot label="204호 현관" x={10} y={20} width={30} height={40} onClick={vi.fn()} />,
    );

    const hotspot = screen.getByRole('button', {
      name: '204호 현관',
    });

    expect(hotspot).toHaveStyle({
      left: '10%',
      top: '20%',
      width: '30%',
      height: '40%',
    });
  });

  it('executes its interaction', () => {
    const onClick = vi.fn();

    render(<SceneHotspot label="현관" x={10} y={10} width={20} height={40} onClick={onClick} />);

    fireEvent.click(screen.getByRole('button'));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('disables unavailable interactions', () => {
    render(
      <SceneHotspot
        label="잠긴 문"
        x={10}
        y={10}
        width={20}
        height={40}
        onClick={vi.fn()}
        disabled
      />,
    );

    expect(screen.getByRole('button')).toBeDisabled();
  });
});

describe('Scene Background', () => {
  it('renders a loaded scene', async () => {
    const { container } = render(<SceneBackground assetId="bg/l01_normal" />);

    await waitFor(() => {
      expect(container.querySelector('[data-scene-asset="bg/l01_normal"]')).toBeInTheDocument();
    });
  });

  it('retains the previous image during loading', async () => {
    const { container, rerender } = render(<SceneBackground assetId="bg/l01_normal" />);

    await waitFor(() => {
      expect(container.querySelector('[data-scene-asset="bg/l01_normal"]')).toBeInTheDocument();
    });

    let resolveImage!: (image: HTMLImageElement) => void;

    loadImage.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveImage = resolve;
      }),
    );

    rerender(<SceneBackground assetId="bg/l02_normal" />);

    expect(container.querySelector('[data-scene-asset="bg/l01_normal"]')).toBeInTheDocument();

    expect(screen.getByRole('status')).toBeInTheDocument();

    await act(async () => {
      resolveImage(createImage('bg/l02_normal'));
    });

    await waitFor(() => {
      expect(container.querySelector('[data-scene-asset="bg/l02_normal"]')).toBeInTheDocument();
    });
  });

  it('provides a retry after an image loading failure', async () => {
    loadImage.mockRejectedValueOnce(new Error('Image unavailable'));

    const { container } = render(<SceneBackground assetId="bg/l01_normal" />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    await waitFor(() => {
      expect(container.querySelector('[data-scene-asset="bg/l01_normal"]')).toBeInTheDocument();
    });
  });
});
