import type { ReactNode } from 'react';
import { Modal } from './Modal';
import { Btn } from './Btn';

interface Props {
  open: boolean;
  title: ReactNode;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      width={440}
      footer={
        <>
          <Btn label={cancelLabel} variant="ghost" size="sm" onClick={onCancel} />
          <Btn
            label={confirmLabel}
            variant={danger ? 'danger' : 'primary'}
            size="sm"
            onClick={onConfirm}
          />
        </>
      }
    >
      <div className="text-[13px] text-t2">{message}</div>
    </Modal>
  );
}
