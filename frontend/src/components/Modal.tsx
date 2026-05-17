import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from './Btn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export function Modal({ open, onClose, title, children, footer, width = 520 }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[3px] animate-[fadein_150ms_ease-out]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-bg2 border border-border-strong rounded-lg shadow-[0_32px_80px_rgba(0,0,0,0.5)] flex flex-col max-h-[90vh] animate-[fadein_150ms_ease-out]"
        style={{ width }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-[18px] py-[14px] bg-bg3 border-b border-border rounded-t-lg">
          <h2 className="text-[15px] font-semibold text-t1">{title}</h2>
          <Btn icon="x" size="sm" variant="ghost" onClick={onClose} aria-label="Cerrar" />
        </header>
        <div className="px-[22px] py-5 overflow-y-auto">{children}</div>
        {footer && (
          <footer className="px-[18px] py-3 border-t border-border flex items-center justify-between gap-2">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
