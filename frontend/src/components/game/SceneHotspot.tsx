import { DoorOpen, Search } from 'lucide-react';

interface SceneHotspotProps {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  onClick: () => void;
  disabled?: boolean;
  kind?: 'move' | 'inspect';
}

export function SceneHotspot({
  label,
  x,
  y,
  width,
  height,
  onClick,
  disabled = false,
  kind = 'move',
}: SceneHotspotProps) {
  return (
    <button
      type="button"
      className="r103-hotspot"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        left: `${x}%`,
        top: `${y}%`,
        width: `${width}%`,
        height: `${height}%`,
      }}
    >
      <span className="r103-hotspot-label" aria-hidden="true">
        {kind === 'inspect' ? (
          <Search size={16} aria-hidden="true" />
        ) : (
          <DoorOpen size={16} aria-hidden="true" />
        )}
        {label}
      </span>
    </button>
  );
}
