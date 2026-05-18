import { create } from 'zustand';

type Theme = 'dark' | 'light';
type Accent = 'blue' | 'purple' | 'green' | 'amber';

interface UIState {
  theme: Theme;
  accent: Accent;
  /** Sidebar izquierdo completo expandido o colapsado a tira vertical de 26px. */
  sidebarOpen: boolean;
  /** Sección "Conexiones" del Sidebar izquierdo expandida (cards) o colapsada. */
  sidebarConnectionsOpen: boolean;
  /** Panel de log del módulo de ingesta expandido o colapsado a tira vertical. */
  ingestionLogOpen: boolean;
  /** Panel de Propiedades del Form Designer expandido o colapsado a tira vertical. */
  propsPanelOpen: boolean;
  setTheme: (t: Theme) => void;
  setAccent: (a: Accent) => void;
  toggleSidebar: () => void;
  toggleSidebarConnections: () => void;
  toggleIngestionLog: () => void;
  togglePropsPanel: () => void;
}

export const useUI = create<UIState>((set) => ({
  theme: 'dark',
  accent: 'blue',
  sidebarOpen: true,
  sidebarConnectionsOpen: true,
  ingestionLogOpen: true,
  propsPanelOpen: true,
  setTheme: (theme) => set({ theme }),
  setAccent: (accent) => set({ accent }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleSidebarConnections: () =>
    set((s) => ({ sidebarConnectionsOpen: !s.sidebarConnectionsOpen })),
  toggleIngestionLog: () => set((s) => ({ ingestionLogOpen: !s.ingestionLogOpen })),
  togglePropsPanel: () => set((s) => ({ propsPanelOpen: !s.propsPanelOpen })),
}));
