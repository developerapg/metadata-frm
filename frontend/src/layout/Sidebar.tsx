import { Icon, type IconName } from '../components/Icon';
import { Dot, Badge } from '../components/Badge';
import type { ConnectionDto } from '../types/connection';

export type ModuleId = 'home' | 'designer' | 'runtime' | 'ingestion';

interface SidebarProps {
  connections: ConnectionDto[];
  activeModule: ModuleId;
  onModule: (m: ModuleId) => void;
  onEditConnection: (c: ConnectionDto) => void;
  onActivateConnection: (id: number) => void;
  onDeleteConnection: (c: ConnectionDto) => void;
  onNewConnection: () => void;
  onSettings: () => void;
  connectionsOpen: boolean;
  onToggleConnections: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const MODULES: Array<{ id: ModuleId; label: string; icon: IconName }> = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'ingestion', label: 'Schema Ingestion', icon: 'db' },
  { id: 'designer', label: 'Form Designer', icon: 'edit' },
  { id: 'runtime', label: 'Runtime', icon: 'play' },
];

export function Sidebar({
  connections,
  activeModule,
  onModule,
  onEditConnection,
  onActivateConnection,
  onDeleteConnection,
  onNewConnection,
  onSettings,
  connectionsOpen,
  onToggleConnections,
  sidebarOpen,
  onToggleSidebar,
}: SidebarProps) {
  if (!sidebarOpen) {
    return <SidebarCollapsed activeModule={activeModule} onModule={onModule} onExpand={onToggleSidebar} />;
  }

  return (
    <aside className="w-[230px] shrink-0 bg-bg2 border-r border-border flex flex-col">
      {/* Logo row */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <div className="w-[26px] h-[26px] rounded-md bg-accent flex items-center justify-center text-white">
          <Icon name="db" size={14} />
        </div>
        <span className="text-[14px] font-semibold text-t1">MFT</span>
        <Badge variant="neutral" className="ml-auto">Beta</Badge>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="text-t3 hover:text-t1"
          aria-label="Colapsar sidebar"
          title="Colapsar sidebar"
        >
          <Icon name="chevL" size={13} />
        </button>
      </div>

      {/* Conexiones — cards (estilo del ex-ConnectionsPanel derecho) */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
          Conexiones
        </span>
        <button
          type="button"
          onClick={onToggleConnections}
          className="text-t3 hover:text-t1"
          aria-label={connectionsOpen ? 'Colapsar conexiones' : 'Expandir conexiones'}
        >
          <Icon name={connectionsOpen ? 'chevD' : 'chevR'} size={13} />
        </button>
      </div>

      {connectionsOpen && (
        <div className="px-2 pb-3 flex flex-col gap-1.5 max-h-[50vh] overflow-y-auto">
          {connections.length === 0 && (
            <p className="text-[12px] text-t3 px-2 py-2">No hay conexiones todavía.</p>
          )}
          {connections.map((c) => (
            <div
              key={c.id}
              className={`rounded-[4px] border p-2 flex flex-col gap-1.5 transition-colors ${
                c.isActive
                  ? 'border-accent/40 bg-accent-dim'
                  : 'border-border bg-bg3 hover:border-border-strong'
              }`}
            >
              <div className="flex items-center gap-2">
                <Dot active={c.isActive} />
                <button
                  type="button"
                  onClick={() => onEditConnection(c)}
                  className="text-[13px] font-medium text-t1 truncate text-left flex-1 hover:text-accent"
                  title="Editar conexión"
                >
                  {c.name}
                </button>
              </div>
              <span className="font-mono text-[11px] text-t3 truncate">
                {c.host}:{c.port}/{c.database}
              </span>
              <div className="flex items-center gap-2 mt-1">
                {c.isActive ? (
                  <Badge variant="accent">Activa</Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => onActivateConnection(c.id)}
                    className="text-[11px] text-accent hover:underline font-medium"
                  >
                    Activar
                  </button>
                )}
                <span className="text-[11px] text-t3" aria-hidden>·</span>
                <button
                  type="button"
                  onClick={() => onDeleteConnection(c)}
                  className="text-[11px] text-err hover:underline font-medium"
                  title="Eliminar conexión"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={onNewConnection}
            className="mt-1 flex items-center justify-center gap-1.5 border border-dashed border-border-strong rounded-[4px] py-2 text-[12px] text-t3 hover:text-accent hover:border-accent transition-colors"
          >
            <Icon name="plus" size={11} /> Nueva conexión
          </button>
        </div>
      )}

      {/* Módulos */}
      <div className="px-3 pt-3 pb-1 border-t border-border">
        <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
          Módulos
        </span>
      </div>
      <nav className="flex flex-col">
        {MODULES.map((m) => {
          const active = activeModule === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onModule(m.id)}
              className={`flex items-center gap-2 px-4 py-[7px] text-left text-[13px] border-l-2 transition-colors ${
                active
                  ? 'border-accent bg-accent-dim text-accent'
                  : 'border-transparent text-t2 hover:bg-bg4 hover:text-t1'
              }`}
            >
              <Icon name={m.icon} size={13} />
              <span>{m.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="mt-auto border-t border-border">
        <button
          type="button"
          onClick={onSettings}
          className="flex items-center gap-2 px-4 py-[7px] w-full text-left text-[13px] text-t2 hover:bg-bg4 hover:text-t1"
        >
          <Icon name="settings" size={13} />
          <span>Configuración</span>
        </button>
      </div>
    </aside>
  );
}

function SidebarCollapsed({
  activeModule,
  onModule,
  onExpand,
}: {
  activeModule: ModuleId;
  onModule: (m: ModuleId) => void;
  onExpand: () => void;
}) {
  return (
    <aside className="w-[26px] shrink-0 bg-bg2 border-r border-border flex flex-col items-center py-3 gap-2 text-t3">
      <button
        type="button"
        onClick={onExpand}
        className="hover:text-t1"
        aria-label="Expandir sidebar"
        title="Expandir sidebar"
      >
        <Icon name="chevR" size={13} />
      </button>
      <div className="w-3 h-px bg-border my-1" aria-hidden />
      {MODULES.map((m) => {
        const active = activeModule === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onModule(m.id)}
            className={`w-5 h-5 flex items-center justify-center rounded-sm transition-colors ${
              active ? 'text-accent' : 'hover:text-t1'
            }`}
            aria-label={m.label}
            title={m.label}
          >
            <Icon name={m.icon} size={13} />
          </button>
        );
      })}
    </aside>
  );
}
