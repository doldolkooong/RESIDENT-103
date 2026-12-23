import { cloneElement, useId, useState, type ReactElement } from 'react';

interface GameTooltipProps {
  content: string;
  children: ReactElement<{
    'aria-describedby'?: string;
  }>;
}

export function GameTooltip({ content, children }: GameTooltipProps) {
  const id = useId();

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const visible = (hovered || focused) && !dismissed;

  return (
    <span
      className="r103-tooltip-wrapper"
      onPointerEnter={() => {
        setHovered(true);
        setDismissed(false);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => {
        setFocused(true);
        setDismissed(false);
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && visible) {
          event.stopPropagation();
          setDismissed(true);
        }
      }}
    >
      {cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' '),
      })}

      <span id={id} role="tooltip" className="r103-tooltip" hidden={!visible}>
        {content}
      </span>
    </span>
  );
}
