import type { Evidence } from '@/types/game';

const ALIAS_LAYOUTS: Record<
  string,
  {
    x: number;
    y: number;
    fontSize: number;
    maxWidth: number;
    color: string;
  }
> = {
  E01: {
    x: 680,
    y: 923,
    fontSize: 36,
    maxWidth: 581,
    color: '#302c27',
  },

  E04: {
    x: 654,
    y: 974,
    fontSize: 43,
    maxWidth: 440,
    color: '#2A2B2C',
  },

  E08: {
    x: 654,
    y: 974,
    fontSize: 43,
    maxWidth: 440,
    color: '#2A2B2C',
  },
};

export function EvidenceOverlay({ evidence }: { evidence: Evidence }) {
  const layout = ALIAS_LAYOUTS[evidence.evidence_id];
  const alias = evidence.overlay_values.player_alias;

  if (!layout || typeof alias !== 'string' || !alias.trim()) {
    return null;
  }

  const length = Array.from(alias).length;

  const fontSize = Math.min(layout.fontSize, layout.maxWidth / Math.max(length, 1));

  return (
    <svg
      className="r103-evidence-overlay"
      viewBox="0 0 1055 1491"
      preserveAspectRatio="none"
      aria-label="증거 기록 텍스트"
    >
      <text
        x={layout.x}
        y={layout.y}
        fontSize={fontSize}
        fill={layout.color}
        fontFamily="Noto Serif KR, Batang, serif"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {alias}
      </text>
    </svg>
  );
}
