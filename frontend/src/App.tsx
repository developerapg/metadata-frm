import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Sidebar } from './layout/Sidebar';
import { Home } from './features/home/Home';
import { IngestionPage } from './features/ingestion/IngestionPage';
import { DesignerPage } from './features/designer/DesignerPage';
import { RuntimePage } from './features/runtime/RuntimePage';
import { ConnectionModal } from './features/connections/ConnectionModal';
import {
  useConnections,
  useCreateConnection,
  useUpdateConnection,
  useDeleteConnection,
  useActivateConnection,
} from './api/connections';
import { useUI } from './stores/ui';
import { useDirtyGuard } from './stores/dirtyGuard';
import { useDesigner } from './stores/designer';
import { Btn } from './components/Btn';
import { ConfirmModal } from './components/ConfirmModal';
import type { ConnectionDto } from './types/connection';
import type { ModuleId } from './layout/Sidebar';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <Shell />
    </QueryClientProvider>
  );
}

function Shell() {
  const theme = useUI((s) => s.theme);
  const accent = useUI((s) => s.accent);
  const setTheme = useUI((s) => s.setTheme);
  const setAccent = useUI((s) => s.setAccent);
  const sidebarConnectionsOpen = useUI((s) => s.sidebarConnectionsOpen);
  const toggleSidebarConnections = useUI((s) => s.toggleSidebarConnections);
  const sidebarOpen = useUI((s) => s.sidebarOpen);
  const toggleSidebar = useUI((s) => s.toggleSidebar);

  const { data: connections = [] } = useConnections();
  const create = useCreateConnection();
  const update = useUpdateConnection();
  const remove = useDeleteConnection();
  const activate = useActivateConnection();

  const [module, setModule] = useState<ModuleId>('home');
  const pending = useDirtyGuard((s) => s.pending);
  const confirmPending = useDirtyGuard((s) => s.confirm);
  const cancelPending = useDirtyGuard((s) => s.cancel);
  const requestGuard = useDirtyGuard((s) => s.request);

  /** Navega de módulo respetando cambios sin guardar del Designer. */
  const navigateModule = (next: ModuleId) => {
    if (next === module) return;
    const dirty = useDesigner.getState().dirty;
    if (module === 'designer' && dirty) {
      requestGuard({
        title: 'Cambios sin guardar',
        message: 'Hay cambios en el formulario en edición. Si continúas se perderán.',
        onConfirm: () => setModule(next),
      });
      return;
    }
    setModule(next);
  };
  const [designerEntityId, setDesignerEntityId] = useState<string | null>(null);
  const [runtimeEntityId, setRuntimeEntityId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConnectionDto | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.remove('accent-blue', 'accent-purple', 'accent-green', 'accent-amber');
    root.classList.add(`accent-${accent}`);
  }, [theme, accent]);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = (c: ConnectionDto) => {
    setEditing(c);
    setModalOpen(true);
  };

  return (
    <div className="h-screen flex flex-col bg-bg1 text-t1">
      <div className="flex flex-1 min-h-0">
        <Sidebar
          connections={connections}
          activeModule={module}
          onModule={navigateModule}
          onEditConnection={openEdit}
          onActivateConnection={(id) => {
            const dirty = useDesigner.getState().dirty;
            if (module === 'designer' && dirty) {
              requestGuard({
                title: 'Cambios sin guardar',
                message:
                  'Cambiar de conexión activa descarta el formulario en edición. ¿Continuar?',
                onConfirm: () => activate.mutate(id),
              });
              return;
            }
            activate.mutate(id);
          }}
          onDeleteConnection={async (c) => {
            if (!confirm(`¿Eliminar la conexión "${c.name}"?`)) return;
            try {
              await remove.mutateAsync(c.id);
            } catch (err) {
              alert(err instanceof Error ? err.message : 'Error al eliminar');
            }
          }}
          onNewConnection={openNew}
          onSettings={() => setSettingsOpen((v) => !v)}
          connectionsOpen={sidebarConnectionsOpen}
          onToggleConnections={toggleSidebarConnections}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={toggleSidebar}
        />
        {module === 'home' && (
          <Home
            onGoToIngestion={() => navigateModule('ingestion')}
            onDesignEntity={(entityId) => {
              setDesignerEntityId(entityId);
              navigateModule('designer');
            }}
            onRunEntity={(entityId) => {
              setRuntimeEntityId(entityId);
              navigateModule('runtime');
            }}
            onNewConnection={openNew}
          />
        )}
        {module === 'ingestion' && (
          <IngestionPage
            onGoToDesigner={() => navigateModule('designer')}
            onGoToHome={() => navigateModule('home')}
          />
        )}
        {module === 'designer' && (
          <DesignerPage
            initialEntityId={designerEntityId}
            onGoToHome={() => navigateModule('home')}
          />
        )}
        {module === 'runtime' && (
          <RuntimePage
            initialEntityId={runtimeEntityId}
            onGoToHome={() => navigateModule('home')}
          />
        )}
      </div>

      {settingsOpen && (
        <div className="border-t border-border bg-bg2 px-5 py-3 flex items-center gap-6">
          <span className="text-[11px] uppercase tracking-[0.07em] text-t3">Tema</span>
          {(['dark', 'light'] as const).map((t) => (
            <Btn
              key={t}
              label={t}
              size="sm"
              variant={theme === t ? 'primary' : 'ghost'}
              onClick={() => setTheme(t)}
            />
          ))}
          <span className="text-[11px] uppercase tracking-[0.07em] text-t3 ml-4">Acento</span>
          {(['blue', 'purple', 'green', 'amber'] as const).map((a) => (
            <Btn
              key={a}
              label={a}
              size="sm"
              variant={accent === a ? 'primary' : 'ghost'}
              onClick={() => setAccent(a)}
            />
          ))}
        </div>
      )}

      <ConnectionModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        submitting={create.isPending || update.isPending}
        onSubmit={async (input) => {
          try {
            if (editing) {
              await update.mutateAsync({ id: editing.id, input });
            } else {
              const created = await create.mutateAsync(input);
              if (!connections.some((c) => c.isActive)) {
                await activate.mutateAsync(created.id);
              }
            }
            setModalOpen(false);
          } catch (err) {
            alert(err instanceof Error ? err.message : 'Error');
          }
        }}
        onDelete={async (id) => {
          if (!confirm('¿Eliminar esta conexión?')) return;
          await remove.mutateAsync(id);
          setModalOpen(false);
        }}
      />

      <ConfirmModal
        open={!!pending}
        title={pending?.title ?? ''}
        message={pending?.message ?? ''}
        confirmLabel="Descartar y continuar"
        cancelLabel="Volver"
        danger
        onConfirm={confirmPending}
        onCancel={cancelPending}
      />
    </div>
  );
}

