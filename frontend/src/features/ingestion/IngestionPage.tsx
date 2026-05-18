import { useState, useEffect, useRef, useCallback } from 'react';
import { useConnections, useTestConnection } from '../../api/connections';
import {
  useIngestionState,
  usePreview,
  useStartExecute,
  subscribeToJob,
} from '../../api/ingestion';
import { Btn } from '../../components/Btn';
import { Icon } from '../../components/Icon';
import { Badge, Dot, Tag } from '../../components/Badge';
import { useUI } from '../../stores/ui';
import type { PreviewTable, LogEntry, IngestSummary, BlockedEntity } from '../../types/ingestion';

type JobStatus = 'idle' | 'running' | 'done' | 'error';

export function IngestionPage({
  onGoToDesigner,
  onGoToHome,
}: {
  onGoToDesigner: () => void;
  onGoToHome: () => void;
}) {
  const { data: connections = [] } = useConnections();
  const active = connections.find((c) => c.isActive);

  const logOpen = useUI((s) => s.ingestionLogOpen);
  const toggleLog = useUI((s) => s.toggleIngestionLog);

  const testMutation = useTestConnection();
  const previewMutation = usePreview();
  const executeMutation = useStartExecute();
  const stateQuery = useIngestionState(active?.id);

  const [selectedTables, setSelectedTables] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(true);

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [jobStatus, setJobStatus] = useState<JobStatus>('idle');
  const [summary, setSummary] = useState<IngestSummary | null>(null);
  const [blockedEntities, setBlockedEntities] = useState<BlockedEntity[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const appendLog = useCallback((entry: LogEntry) => {
    setLogs((prev) => [...prev, entry]);
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Reset preview/job state when the active connection changes
  useEffect(() => {
    previewMutation.reset();
    setSelectedTables(new Set());
    setSelectAll(true);
    setLogs([]);
    setJobStatus('idle');
    setSummary(null);
    setBlockedEntities([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const tables: PreviewTable[] = previewMutation.data?.tables ?? [];

  const handlePreview = () => {
    if (!active) return;
    previewMutation.mutate(active.id, {
      onSuccess: (data) => {
        const ingestable = data.tables.filter((t) => !t.omitted).map((t) => t.name);
        setSelectedTables(new Set(ingestable));
        setSelectAll(true);
      },
    });
  };

  const toggleTable = (name: string) => {
    setSelectedTables((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      setSelectAll(false);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectAll) {
      setSelectedTables(new Set());
      setSelectAll(false);
    } else {
      const ingestable = tables.filter((t) => !t.omitted).map((t) => t.name);
      setSelectedTables(new Set(ingestable));
      setSelectAll(true);
    }
  };

  const handleExecute = () => {
    if (!active) return;
    setLogs([]);
    setSummary(null);
    setBlockedEntities([]);
    setJobStatus('running');
    executeMutation.mutate(
      {
        connectionId: active.id,
        selectedTables: selectAll ? null : Array.from(selectedTables),
      },
      {
        onSuccess: ({ jobId }) => {
          subscribeToJob(
            jobId,
            appendLog,
            (s) => {
              setSummary(s);
              setJobStatus('done');
              stateQuery.refetch();
            },
            (msg, blocked) => {
              appendLog({ level: 'error', message: msg, ts: new Date().toISOString() });
              setJobStatus('error');
              if (blocked && blocked.length > 0) setBlockedEntities(blocked);
            },
          );
        },
        onError: (err) => {
          appendLog({
            level: 'error',
            message: err instanceof Error ? err.message : 'Error inesperado',
            ts: new Date().toISOString(),
          });
          setJobStatus('error');
        },
      },
    );
  };

  const statusBadge = {
    idle: null,
    running: <Badge variant="warn">En progreso…</Badge>,
    done: <Badge variant="success">✓ Completado</Badge>,
    error: <Badge variant="error">✗ Error</Badge>,
  }[jobStatus];

  // ── Empty state: no active connection ─────────────────────────────────────
  if (!active) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin conexión activa</Badge>
          <h2 className="text-[16px] font-semibold text-t1">
            Activa una conexión para ingestar
          </h2>
          <p className="text-[13px] text-t2">
            Para descubrir el schema necesitas tener una conexión activa. Vuelve a Inicio y
            selecciona o crea una conexión.
          </p>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </div>
    );
  }

  const ingestableCount = tables.filter((t) => !t.omitted).length;
  const selectedCount = selectAll
    ? ingestableCount
    : tables.filter((t) => !t.omitted && selectedTables.has(t.name)).length;

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Topbar with active connection summary */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border">
        <Dot active />
        <span className="text-[16px] font-semibold text-t1">{active.name}</span>
        <Tag>{active.schema}</Tag>
        <span className="font-mono text-[12px] text-t3 truncate">
          {active.host}:{active.port}/{active.database}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Btn
            label={testMutation.isPending ? 'Probando…' : 'Probar'}
            icon="check"
            variant="ghost"
            size="sm"
            disabled={testMutation.isPending}
            onClick={() => testMutation.mutate({ id: active.id })}
          />
          {testMutation.data?.ok && <Badge variant="success">✓ OK</Badge>}
          {testMutation.data && !testMutation.data.ok && (
            <Badge variant="error">✗ {testMutation.data.error ?? 'Fallo'}</Badge>
          )}
          <Btn
            label={previewMutation.isPending ? 'Descubriendo…' : 'Descubrir tablas'}
            icon="search"
            variant="subtle"
            size="sm"
            disabled={previewMutation.isPending}
            onClick={handlePreview}
          />
        </div>
      </div>

      {/* Content: tables (flex) | log (295px) */}
      <div className="flex flex-1 min-h-0">
        {/* Tables panel */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-border">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-border">
            <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
              Tablas descubiertas
              {previewMutation.data ? ` (${previewMutation.data.totalTables})` : ''}
            </span>
            {tables.length > 0 && (
              <label className="flex items-center gap-1.5 ml-auto text-[12px] text-t2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectAll}
                  onChange={toggleAll}
                  className="accent-[var(--accent)]"
                />
                Todas ({selectedCount}/{ingestableCount})
              </label>
            )}
          </div>

          {tables.length > 0 && stateQuery.data?.ingested && (
            <div className="px-5 py-2 border-b border-border bg-bg2 text-[11px] text-t3">
              <span className="text-accent font-medium">Re-ingesta selectiva.</span>{' '}
              Las tablas que marques se borran y recrean; las demás entidades existentes
              ({stateQuery.data.entities.length}) permanecen intactas con sus formularios.
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {previewMutation.isPending && (
              <p className="text-t3 text-[12px] p-5">Descubriendo schema…</p>
            )}
            {previewMutation.isError && (
              <p className="text-err text-[12px] p-5">
                {previewMutation.error instanceof Error
                  ? previewMutation.error.message
                  : 'Error al descubrir el schema'}
              </p>
            )}
            {!previewMutation.isPending && !previewMutation.isError && tables.length === 0 && (
              stateQuery.data?.ingested ? (
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex items-center gap-2">
                    <Badge variant="success">✓ Schema ya ingestado</Badge>
                    <span className="text-[11px] text-t3">
                      {stateQuery.data.entities.length} entidad(es) en METADATA
                    </span>
                    <div className="ml-auto">
                      <Btn
                        label="Re-ingestar"
                        icon="refresh"
                        variant="subtle"
                        size="sm"
                        onClick={handlePreview}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col">
                    {stateQuery.data.entities.map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center gap-3 py-2 border-b border-border text-[13px]"
                      >
                        <span className="font-mono text-[12px] text-t1 flex-1 truncate">
                          {e.name}
                        </span>
                        <Tag>{e.source}</Tag>
                        <span className="text-[11px] text-t3">{e.attributeCount} attrs</span>
                        {e.relationCount > 0 && (
                          <span className="text-[11px] text-t3">{e.relationCount} rel</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-t3 italic">
                    Re-ingestar es selectivo: solo las tablas que marques se borran y recrean.
                    Las demás entidades permanecen intactas con sus atributos, relaciones y formularios.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 p-10 text-center">
                  <p className="text-t3 text-[13px]">
                    Aún no se ha descubierto ningún schema.
                  </p>
                  <Btn
                    label="Descubrir tablas"
                    variant="primary"
                    size="md"
                    icon="search"
                    onClick={handlePreview}
                  />
                </div>
              )
            )}
            {tables.map((t) => {
              const checked = selectAll
                ? !t.omitted
                : !t.omitted && selectedTables.has(t.name);
              return (
                <div
                  key={t.name}
                  className={`flex items-center gap-3 px-5 py-2 border-b border-border text-[13px] ${
                    t.omitted ? 'opacity-50' : 'hover:bg-bg3'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={t.omitted}
                    checked={checked}
                    onChange={() => toggleTable(t.name)}
                    className="accent-[var(--accent)] shrink-0"
                  />
                  <span
                    className={`font-mono text-[12px] flex-1 truncate ${
                      t.omitted ? 'text-t3' : 'text-t1'
                    }`}
                  >
                    {t.name}
                  </span>
                  <span className="text-[11px] text-t3">{t.columnCount} col</span>
                  {t.hasPrimaryKey ? (
                    <Badge variant="success">✓ PK</Badge>
                  ) : (
                    <Badge variant="error">Sin PK</Badge>
                  )}
                  {t.warnings.length > 0 && (
                    <span title={t.warnings.join('\n')}>
                      <Badge variant="warn">{t.warnings.length} ⚠</Badge>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer with execute button */}
          {tables.length > 0 && (
            <div className="px-5 py-3 border-t border-border flex items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 text-[11px] text-t3">
                <span>
                  {previewMutation.data?.ingestable} ingestable(s) · {previewMutation.data?.omitted}{' '}
                  omitida(s)
                </span>
                {stateQuery.data?.ingested && (
                  <span>
                    Se re-ingestarán <span className="text-t2 font-medium">{selectedCount}</span>{' '}
                    tabla(s).{' '}
                    {stateQuery.data.entities.length - selectedCount > 0 && (
                      <>
                        <span className="text-t2 font-medium">
                          {stateQuery.data.entities.length - selectedCount}
                        </span>{' '}
                        entidad(es) existente(s) permanecerá(n) intacta(s).
                      </>
                    )}
                  </span>
                )}
              </div>
              <Btn
                label={jobStatus === 'running' ? 'Ingesta en curso…' : '▶ Ejecutar Ingesta'}
                variant="primary"
                disabled={selectedCount === 0 || jobStatus === 'running'}
                onClick={handleExecute}
              />
            </div>
          )}
        </div>

        {/* Log panel — colapsable a tira 26px (mismo patrón que el ex-ConnectionsPanel) */}
        {!logOpen ? (
          <button
            type="button"
            onClick={toggleLog}
            className="w-[26px] shrink-0 bg-bg2 border-l border-border flex flex-col items-center py-3 gap-2 text-t3 hover:text-t1"
            aria-label="Expandir log de ingesta"
          >
            <Icon name="chevL" size={13} />
            <span
              className="text-[10px] uppercase tracking-[0.1em] font-medium"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              Log de ingesta
            </span>
            {jobStatus === 'running' && <Badge variant="warn">•</Badge>}
          </button>
        ) : (
        <aside className="w-[295px] shrink-0 bg-bg2 flex flex-col border-l border-border">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
            <button
              type="button"
              onClick={toggleLog}
              className="text-t3 hover:text-t1"
              aria-label="Colapsar log"
            >
              <Icon name="chevR" size={13} />
            </button>
            <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
              Log de ingesta
            </span>
            <div className="ml-auto flex items-center gap-2">
              {statusBadge}
              {logs.length > 0 && jobStatus !== 'running' && (
                <Btn
                  label="Limpiar"
                  icon="trash"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLogs([]);
                    setSummary(null);
                    setJobStatus('idle');
                  }}
                />
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] flex flex-col gap-0.5">
            {logs.length === 0 && (
              <span className="text-t3 italic">Sin actividad todavía…</span>
            )}
            {logs.map((entry, i) => (
              <div
                key={i}
                className={
                  entry.level === 'warn'
                    ? 'text-warn'
                    : entry.level === 'error'
                      ? 'text-err'
                      : 'text-t2'
                }
              >
                {entry.message}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>

          {jobStatus === 'done' && summary && (
            <div className="p-3 border-t border-border flex flex-col gap-2">
              <div className="flex gap-2 flex-wrap">
                <Badge variant="success">✓ {summary.entitiesCreated} creadas</Badge>
                {summary.entitiesPreserved > 0 && (
                  <Badge variant="neutral">{summary.entitiesPreserved} preservadas</Badge>
                )}
                <Badge variant="neutral">{summary.attributesCreated} attrs</Badge>
                <Badge variant="neutral">{summary.relationsDetected} rel</Badge>
                {summary.warnings.length > 0 && (
                  <Badge variant="warn">⚠ {summary.warnings.length} warn</Badge>
                )}
              </div>
              <Btn
                label="Ir a Form Designer →"
                variant="primary"
                size="sm"
                icon="edit"
                onClick={onGoToDesigner}
              />
            </div>
          )}

          {jobStatus === 'error' && blockedEntities.length > 0 && (
            <div className="p-3 border-t border-border flex flex-col gap-2 bg-err-dim/30">
              <span className="text-[12px] font-medium text-err">
                Re-ingesta bloqueada por formularios
              </span>
              <span className="text-[11px] text-t2">
                Eliminá los formularios de estas entidades desde el Form Designer y reintentá:
              </span>
              <ul className="flex flex-col gap-1">
                {blockedEntities.map((b) => (
                  <li
                    key={b.entityId}
                    className="flex items-center justify-between gap-2 text-[11px] text-t2"
                  >
                    <span className="font-mono truncate">{b.tableName}</span>
                    <Badge variant="warn">
                      {b.formCount} form{b.formCount === 1 ? '' : 's'}
                    </Badge>
                  </li>
                ))}
              </ul>
              <Btn
                label="Ir a Form Designer →"
                variant="ghost"
                size="sm"
                icon="edit"
                onClick={onGoToDesigner}
              />
            </div>
          )}
        </aside>
        )}
      </div>
    </div>
  );
}
