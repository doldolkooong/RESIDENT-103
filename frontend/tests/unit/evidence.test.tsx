import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';

import { EvidenceOverlay } from '@/components/game/EvidenceOverlay';
import type { Evidence } from '@/types/game';

function makeEvidence(
  id = 'E01',
  overlayValues: Record<string, unknown> = {
    player_alias: '테스트 입주민',
  },
): Evidence {
  return {
    evidence_id: id,
    title: '테스트 증거',
    kind: 'required',
    image_asset_id: `evidence/${id.toLowerCase()}`,
    acquired_chapter_id: 'CH00',
    acquired_game_time: '20:00',
    snapshot: { ...overlayValues },
    overlay_values: overlayValues,
  };
}

describe('Evidence Overlay', () => {
  it('renders the acquired alias on the rental agreement', () => {
    const { container } = render(<EvidenceOverlay evidence={makeEvidence()} />);

    const text = container.querySelector('svg text');

    expect(text).toHaveTextContent('테스트 입주민');
    expect(text).toHaveAttribute('x', '680');
    expect(text).toHaveAttribute('y', '923');
  });

  it('uses the resident roster coordinates', () => {
    const { container } = render(<EvidenceOverlay evidence={makeEvidence('E04')} />);

    const text = container.querySelector('svg text');

    expect(text).toHaveTextContent('테스트 입주민');
    expect(text).toHaveAttribute('x', '654');
    expect(text).toHaveAttribute('y', '974');
  });

  it('supports the subsequent resident roster', () => {
    const { container } = render(<EvidenceOverlay evidence={makeEvidence('E08')} />);

    expect(container.querySelector('svg text')).toHaveTextContent('테스트 입주민');
  });

  it('does not render missing or invalid aliases', () => {
    for (const alias of [undefined, null, '', ' ', 123]) {
      const { container, unmount } = render(
        <EvidenceOverlay
          evidence={makeEvidence('E01', {
            player_alias: alias,
          })}
        />,
      );

      expect(container.querySelector('svg')).toBeNull();
      unmount();
    }
  });

  it('does not render overlays for unsupported evidence', () => {
    const { container } = render(<EvidenceOverlay evidence={makeEvidence('E02')} />);

    expect(container.querySelector('svg')).toBeNull();
  });

  it('reduces the font size for long aliases', () => {
    const { container } = render(
      <EvidenceOverlay
        evidence={makeEvidence('E01', {
          player_alias: '가'.repeat(20),
        })}
      />,
    );

    const text = container.querySelector('svg text');

    expect(Number(text?.getAttribute('font-size'))).toBeLessThan(36);
  });
});
