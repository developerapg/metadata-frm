import { create } from 'zustand';

type Theme = 'dark' | 'light';
type Accent = 'blue' | 'purple' | 'green' | 'amber';

interface UIState {
  theme: Theme;
  accent: Accent;
  /** Sección "Conexiones" del Sidebar izquierdo expandida (cards) o colapsada (tira 26px). */
  sidebarConnectionsOpen: boolean;
  /** Panel de log del módulo de ingesta expandido o colapsado a tira vertical. */
  ingestionLogOpen: boolean;
  setTheme: (t: Theme) => void;
  setAccent: (a: Accent) => void;
  toggleSidebarConnections: () => void;
  toggleIngestionLog: () => void;
}

export const useUI = create<UIState>((set) => ({
  theme: 'dark',
  accent: 'blue',
  sidebarConnectionsOpen: true,
  ingestionLogOpen: true,
  setTheme: (theme) => set({ theme }),
  setAccent: (accent) => set({ accent }),
  toggleSidebarConnections: () =>
    set((s) => ({ sidebarConnectionsOpen: !s.sidebarConnectionsOpen })),
  toggleIngestionLog: () => set((s) => ({ ingestionLogOpen: !s.ingestionLogOpen })),
}));
