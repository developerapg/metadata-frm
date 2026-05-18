import { create } from 'zustand';

interface PendingAction {
  title: string;
  message: string;
  onConfirm: () => void;
}

interface DirtyGuardState {
  pending: PendingAction | null;
  request: (action: PendingAction) => void;
  confirm: () => void;
  cancel: () => void;
}

/**
 * Cola de 1 acción pendiente que requiere confirmación cuando hay cambios sin guardar.
 * El ConfirmModal global vive en App.tsx y consume este store.
 */
export const useDirtyGuard = create<DirtyGuardState>((set, get) => ({
  pending: null,
  request: (action) => set({ pending: action }),
  confirm: () => {
    const p = get().pending;
    set({ pending: null });
    p?.onConfirm();
  },
  cancel: () => set({ pending: null }),
}));
