import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import { EvidenceViewer } from '@/components/game/EvidenceViewer';
import type { Evidence } from '@/types/game';

const { getAssetUrl } = vi.hoisted(() => ({
  getAssetUrl: vi.fn(),
}));

vi.mock('@/services/assets/assetService', () => ({
  getAssetUrl,
}));

const prototype = HTMLDialogElement.prototype;

const originalShowModal = Object.getOwnPropertyDescriptor(prototype, 'showModal');

const originalClose = Object.getOwnPropertyDescriptor(prototype, 'close');

beforeAll(() => {
  Object.defineProperty(prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });

  Object.defineProperty(prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

afterAll(() => {
  if (originalShowModal) {
    Object.defineProperty(prototype, 'showModal', originalShowModal);
  } else {
    Reflect.deleteProperty(prototype, 'showModal');
  }

  if (originalClose) {
    Object.defineProperty(prototype, 'close', originalClose);
  } else {
    Reflect.deleteProperty(prototype, 'close');
  }
});

beforeEach(() => {
  getAssetUrl.mockReset();
  getAssetUrl.mockResolvedValue('/assets/evidence/e01.webp');
});

const evidence: Evidence = {
  evidence_id: 'E01',
  title: '임대차계약서',
  kind: 'required',
  image_asset_id: 'evidence/e01',
  acquired_chapter_id: 'CH00',
  acquired_game_time: '20:00',
  snapshot: {
    player_alias: '테스트 입주민',
  },
  overlay_values: {
    player_alias: '테스트 입주민',
  },
};

function renderViewer(overrides: Partial<Evidence> = {}, newlyAcquired = true) {
  const onClose = vi.fn();

  const view = render(
    <EvidenceViewer
      evidence={{ ...evidence, ...overrides }}
      newlyAcquired={newlyAcquired}
      onClose={onClose}
    />,
  );

  return { ...view, onClose };
}

describe('Evidence Viewer', () => {
  it('navigates between new findings and compares a previously collected record', async () => {
    const record = {
      ...evidence,
      evidence_id: 'E06',
      title: '205호 표찰 기록',
      snapshot: {
        story: {
          title: '문이 있었다',
          paragraphs: ['사진에 남긴 문틀을 살펴봤다.'],
          links: [{ id: 'E04', title: '최초 입주민 명단', text: '호수는 그대로다.' }],
        },
      },
    };
    const next = { ...evidence, evidence_id: 'E07', title: '두 번째 공지' };
    const onSelect = vi.fn();
    render(
      <EvidenceViewer
        evidence={record}
        newlyAcquired
        batch={[record, next]}
        onSelect={onSelect}
        onClose={vi.fn()}
      />,
    );
    await screen.findByRole('img', { name: record.title });
    const body = screen.getByText('호수는 그대로다.').parentElement!.parentElement!;
    Object.defineProperty(body, 'scrollHeight', { value: 740 });
    fireEvent.click(screen.getByRole('button', { name: /연결된 기록/ }));
    expect(body.scrollTop).toBe(740);
    fireEvent.click(screen.getByRole('button', { name: /기록 대조/ }));
    fireEvent.click(screen.getByRole('button', { name: 'E06' }));
    fireEvent.click(screen.getByRole('button', { name: /다음 단서/ }));
    expect(onSelect.mock.calls).toEqual([['E04'], ['E06'], ['E07']]);
  });

  it('opens the evidence and displays its acquired alias', async () => {
    const { container } = renderViewer();

    expect(
      screen.getByRole('dialog', {
        name: '임대차계약서',
      }),
    ).toBeVisible();

    const image = await screen.findByRole('img', {
      name: '임대차계약서',
    });

    expect(image).toHaveAttribute('src', '/assets/evidence/e01.webp');

    expect(container.querySelector('.r103-evidence-overlay text')).toHaveTextContent(
      '테스트 입주민',
    );

    expect(container.querySelector('.r103-evidence-sr-only')).toBeInTheDocument();
  });

  it('does not show an acquisition notice when reopened', async () => {
    const { container } = renderViewer({}, false);

    await screen.findByRole('img', {
      name: '임대차계약서',
    });

    expect(container.querySelector('.r103-evidence-sr-only')).toBeNull();
  });

  it('closes through the accessible close button', () => {
    const { onClose } = renderViewer();

    fireEvent.click(
      screen.getByRole('button', {
        name: '증거 닫기',
      }),
    );

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes when clicking outside the evidence', async () => {
    const { container, onClose } = renderViewer();

    const image = await screen.findByRole('img', {
      name: '임대차계약서',
    });

    fireEvent.click(image);

    expect(onClose).not.toHaveBeenCalled();

    const viewport = container.querySelector('.r103-evidence-viewport')!;

    fireEvent.click(viewport);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('handles the native dialog cancel event', () => {
    const { onClose } = renderViewer();

    const dialog = screen.getByRole('dialog');

    fireEvent(
      dialog,
      new Event('cancel', {
        cancelable: true,
        bubbles: false,
      }),
    );

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('handles keyboard zoom controls', async () => {
    const { container } = renderViewer();

    await screen.findByRole('img', {
      name: '임대차계약서',
    });

    const dialog = screen.getByRole('dialog');

    const figure = container.querySelector('.r103-evidence-image')!;

    const initial = figure.getAttribute('style');

    fireEvent.keyDown(dialog, { key: '+' });

    expect(figure.getAttribute('style')).not.toBe(initial);

    fireEvent.keyDown(dialog, { key: '-' });

    expect(figure.getAttribute('style')).toBe(initial);

    fireEvent.keyDown(dialog, { key: '=' });
    fireEvent.keyDown(dialog, { key: '0' });

    expect(figure.getAttribute('style')).toBe(initial);
  });

  it('handles mouse wheel zoom and modifier keys', async () => {
    const { container } = renderViewer();

    await screen.findByRole('img', {
      name: '임대차계약서',
    });

    const viewport = container.querySelector('.r103-evidence-viewport')!;

    const figure = container.querySelector('.r103-evidence-image')!;

    const initial = figure.getAttribute('style');

    fireEvent.wheel(viewport, {
      deltaY: -120,
      ctrlKey: true,
    });

    expect(figure.getAttribute('style')).toBe(initial);

    fireEvent.wheel(viewport, {
      deltaY: -120,
    });

    expect(figure.getAttribute('style')).not.toBe(initial);

    fireEvent.wheel(viewport, {
      deltaY: 120,
    });

    expect(figure.getAttribute('style')).toBe(initial);
  });

  it('uses the actual image aspect ratio', async () => {
    const { container } = renderViewer();

    const image = await screen.findByRole('img', {
      name: '임대차계약서',
    });

    const figure = container.querySelector('.r103-evidence-image')!;

    const initial = figure.getAttribute('style');

    Object.defineProperties(image, {
      naturalWidth: {
        configurable: true,
        value: 1920,
      },
      naturalHeight: {
        configurable: true,
        value: 1080,
      },
    });

    fireEvent.load(image);

    expect(figure.getAttribute('style')).not.toBe(initial);
  });

  it('handles evidence without an image', () => {
    renderViewer({
      image_asset_id: null,
    });

    expect(screen.getByText('표시할 증거 이미지가 없습니다.')).toBeVisible();

    expect(getAssetUrl).not.toHaveBeenCalled();
  });

  it('handles a fallback image and retries successfully', async () => {
    getAssetUrl.mockResolvedValueOnce('/assets/ui/fallback.svg');

    renderViewer();

    expect(await screen.findByRole('alert')).toHaveTextContent('증거 이미지를 불러올 수 없습니다.');

    fireEvent.click(
      screen.getByRole('button', {
        name: '다시 시도',
      }),
    );

    expect(
      await screen.findByRole('img', {
        name: '임대차계약서',
      }),
    ).toBeVisible();

    expect(getAssetUrl).toHaveBeenCalledTimes(2);
  });

  it('handles an asset service failure', async () => {
    getAssetUrl.mockRejectedValueOnce(new Error('Asset unavailable'));

    renderViewer();

    expect(await screen.findByRole('alert')).toHaveTextContent('증거 이미지를 불러올 수 없습니다.');
  });

  it('handles an image loading failure', async () => {
    renderViewer();

    const image = await screen.findByRole('img', {
      name: '임대차계약서',
    });

    fireEvent.error(image);

    expect(screen.getByRole('alert')).toHaveTextContent('증거 이미지를 불러올 수 없습니다.');
  });

  it('closes the native dialog when unmounted', async () => {
    const { unmount } = renderViewer();

    await screen.findByRole('img', {
      name: '임대차계약서',
    });

    const dialog = screen.getByRole('dialog');

    expect(dialog).toHaveAttribute('open');

    unmount();

    expect(dialog).not.toHaveAttribute('open');
  });
});
