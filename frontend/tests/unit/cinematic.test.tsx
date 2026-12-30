import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';

import { CinematicPlayer } from '@/components/cinematic/CinematicPlayer';
import { OpeningCinematic } from '@/components/cinematic/OpeningCinematic';
import { PROLOGUE_FRAMES } from '@/pages/game/prologueFrames';

vi.mock('@/components/game', () => ({
  SceneBackground: ({ assetId }: { assetId: string }) => (
    <div data-testid="scene-background" data-asset={assetId} />
  ),
}));

const frames = [
  {
    id: 'test-01',
    assetId: 'title/title01',
    speaker: '안내 방송',
    text: '안내드립니다.',
  },
] as const;

function setReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches })),
  );
}

beforeEach(() => {
  localStorage.clear();
  setReducedMotion(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function clickButton(name: string) {
  fireEvent.click(screen.getByRole('button', { name, exact: true }));
}

describe('Cinematic Player', () => {
  it('reveals text progressively and allows immediate completion', () => {
    vi.useFakeTimers();
    setReducedMotion(false);

    const { container } = render(<CinematicPlayer frames={frames} onComplete={vi.fn()} />);

    const text = container.querySelector('.r103-cinematic-text [aria-hidden="true"]');

    expect(text?.textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(35);
    });

    expect(text?.textContent).toBe('안');

    clickButton('자막 전체 표시');

    expect(text?.textContent).toBe('안내드립니다.');
  });

  it('displays complete text with reduced motion', () => {
    render(<CinematicPlayer frames={frames} onComplete={vi.fn()} />);

    expect(screen.getByRole('button', { name: '게임 시작' })).toBeVisible();
  });

  it('lets the player explore before unpacking without advancing the story', () => {
    render(<CinematicPlayer frames={PROLOGUE_FRAMES} initialId="P01-room" onComplete={vi.fn()} />);
    clickButton('창밖을 본다');
    expect(screen.getByRole('button', { name: '창밖을 본다' })).toBeDisabled();
    expect(screen.getAllByText(/비어 있는 그네/)).toHaveLength(2);
    clickButton('싱크대를 살핀다');
    expect(screen.getByRole('button', { name: '짐 상자를 뜯는다' })).toHaveFocus();
    clickButton('짐 상자를 뜯는다');
    expect(screen.getByRole('button', { name: '문자를 확인한다' })).toBeVisible();
  });

  it('reveals phone messages one at a time', () => {
    const { container } = render(
      <CinematicPlayer frames={PROLOGUE_FRAMES} initialId="P01-phone" onComplete={vi.fn()} />,
    );

    const bubbles = () => container.querySelectorAll('.r103-phone-bubble');

    expect(bubbles()).toHaveLength(0);

    clickButton('문자를 확인한다');
    expect(bubbles()).toHaveLength(1);

    clickButton('다음 장면');
    expect(bubbles()).toHaveLength(2);

    clickButton('다음 장면');
    expect(bubbles()).toHaveLength(3);

    expect(bubbles()[2]).toHaveTextContent('입주 축하드립니다.');
  });

  it('completes a non-skippable cinematic once', () => {
    const onComplete = vi.fn();

    render(<CinematicPlayer frames={frames} onComplete={onComplete} skippable={false} />);

    expect(screen.queryByRole('button', { name: '건너뛰기' })).not.toBeInTheDocument();

    clickButton('게임 시작');
    clickButton('게임 시작');

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('skips a cinematic only once', () => {
    const onComplete = vi.fn();

    render(<CinematicPlayer frames={frames} onComplete={onComplete} />);

    clickButton('건너뛰기');
    clickButton('건너뛰기');

    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

describe('Opening Cinematic', () => {
  function renderOpening(sessionId = 'session-01', revision = 0) {
    return render(
      <OpeningCinematic sessionId={sessionId} scenarioVersion="1.1" revision={revision}>
        <p>게임 플레이 화면</p>
      </OpeningCinematic>,
    );
  }

  it('persists completion for the same session', () => {
    const view = renderOpening();

    clickButton('건너뛰기');

    expect(screen.getByText('게임 플레이 화면')).toBeVisible();

    expect(localStorage.getItem('resident-103:opening:v1:1.1:session-01')).toBe('completed');

    view.unmount();
    renderOpening();

    expect(screen.getByText('게임 플레이 화면')).toBeVisible();
  });

  it('replays the opening for a different session', () => {
    const view = renderOpening();

    clickButton('건너뛰기');
    view.unmount();

    renderOpening('session-02');

    expect(screen.getByRole('main', { name: '시네마틱' })).toBeVisible();
  });

  it('bypasses the opening for a progressed session', () => {
    renderOpening('session-01', 3);

    expect(screen.getByText('게임 플레이 화면')).toBeVisible();
  });

  it('resumes the last scene of an interrupted opening', () => {
    const view = renderOpening();

    clickButton('다음 장면');
    view.unmount();

    renderOpening();

    expect(screen.getAllByText(/택시가 골목을/)[0]).toBeVisible();
  });

  it('continues when browser storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    renderOpening();

    clickButton('건너뛰기');

    expect(screen.getByText('게임 플레이 화면')).toBeVisible();
  });
});
