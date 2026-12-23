import { useId, type HTMLAttributes } from 'react';

type GamePanelProps = HTMLAttributes<HTMLElement> & {
  heading?: string;
};

export function GamePanel({ heading, children, className = '', ...props }: GamePanelProps) {
  const headingId = useId();

  return (
    <section
      {...props}
      aria-labelledby={heading ? headingId : props['aria-labelledby']}
      className={`r103-panel ${className}`.trim()}
    >
      {heading && (
        <h2 id={headingId} className="r103-panel-heading">
          {heading}
        </h2>
      )}
      {children}
    </section>
  );
}
