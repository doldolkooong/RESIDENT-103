import { useEffect, useId, useRef, type ReactNode } from 'react';

import { X } from 'lucide-react';
import { GameButton } from './GameButton';

interface GameModalProps {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}

export function GameModal({ open, title, children, onClose }: GameModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="r103-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="r103-modal-header">
        <h2 id={titleId} className="r103-modal-title">
          {title}
        </h2>

        <GameButton variant="ghost" aria-label="닫기" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </GameButton>
      </header>

      {children}
    </dialog>
  );
}
