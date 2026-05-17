import { useEffect, useMemo, useState } from 'react';
import { Btn } from '../../components/Btn';
import { Badge, Tag } from '../../components/Badge';
import { Table, type TableColumn } from '../../components/Table';
import { useConnections } from '../../api/connections';
import { useProjectEntities } from '../../api/projects';
import { useFormsByEntity } from '../../api/forms';
import { useRuntimeList } from '../../api/runtime';
import { operatorsFor, operatorNeedsValue, coerceValue } from './operators';
import type { FilterOperator, RuntimeColumn, RuntimeListResult } from '../../types/runtime';
import type { LogicalDataType } from '../../types/entity';

interface Props {
  initialEntityId?: string | null;
  initialFormId?: string | null;
  onGoToHome: () => void;
  onNew?: (formId: string) => void;
  onEdit?: (formId: string, pk: Record<string, unknown>) => void;
  /** Notifica al padre cambios de selección para que pueda preservarlos entre montajes. */
  onSelectionChange?: (sel: { entityId: string | null; formId: string | null }) => void;
}

interface FilterDraft {
  column: string;
  op: FilterOperator;
  value: string;
}

export function RuntimeListPage({
  initialEntityId,
  initialFormId,
  onGoToHome,
  onNew,
  onEdit,
  onSelectionChange,
}: Props) {
  const { data: connections = [] } = useConnections();
  const active = connections.find((c) => c.isActive);
  const projectQuery = useProjectEntities(active?.id);

  const [entityId, setEntityId] = useState<string | null>(initialEntityId ?? null);
  const [formId, setFormId] = useState<string | null>(initialFormId ?? null);
  const formsQuery = useFormsByEntity(active?.id, entityId ?? undefined);
  const listMut = useRuntimeList();

  const [filter, setFilter] = useState<FilterDraft>({ column: '', op: '=', value: '' });
  const pageSize = 25;
  const [result, setResult] = useState<RuntimeListResult | null>(null);

  // Auto-seleccionar primer form 'list' (o cualquier form si solo hay CRUD).
  // Solo si el formId actual no pertenece a la lista que acaba de cargarse —
  // así preservamos la selección cuando el List se remonta tras volver de Edit.
  useEffect(() => {
    if (!formsQuery.data) return;
    if (formsQuery.data.length === 0) {
      setFormId(null);
      return;
    }
    if (formId && formsQuery.data.some((f) => f.id === formId)) return;
    const preferred =
      formsQuery.data.find((f) => f.mode === 'list') ?? formsQuery.data[0];
    setFormId(preferred?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formsQuery.data]);

  // Reportar la selección actual al padre para preservación entre montajes.
  useEffect(() => {
    onSelectionChange?.({ entityId, formId });
  }, [entityId, formId, onSelectionChange]);

  // Auto-ejecutar la primera vez que tengamos form + connection
  useEffect(() => {
    if (active && formId) {
      runQuery(1, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, formId]);

  const columns = result?.columns ?? [];
  const dataTypeBySource = useMemo(() => {
    const m = new Map<string, LogicalDataType>();
    columns.forEach((c) => m.set(c.source, c.dataType));
    return m;
  }, [columns]);

  function runQuery(pageNum: number, filtersOverride?: FilterDraft[]) {
    if (!active || !formId) return;
    const drafts = filtersOverride ?? (filter.column && (operatorNeedsValue(filter.op) ? filter.value !== '' : true)
      ? [filter]
      : []);
    const filters = drafts.map((d) => {
      const dt = dataTypeBySource.get(d.column) ?? 'string';
      return operatorNeedsValue(d.op)
        ? { column: d.column, op: d.op, value: coerceValue(d.value, dt) }
        : { column: d.column, op: d.op };
    });
    listMut.mutate(
      { connectionId: active.id, formId, filters, page: pageNum, pageSize },
      {
        onSuccess: (data) => {
          setResult(data);
        },
      },
    );
  }

  function clearFilters() {
    setFilter({ column: '', op: '=', value: '' });
    runQuery(1, []);
  }

  // Empty states
  if (!active) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin conexión activa</Badge>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </main>
    );
  }

  const entities = projectQuery.data?.entities ?? [];
  if (!projectQuery.data?.ingested) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin ingesta</Badge>
          <h2 className="text-[16px] font-semibold text-t1">
            Necesitas ingestar el schema antes de ejecutar
          </h2>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </main>
    );
  }

  const forms = formsQuery.data ?? [];
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  // Tabla
  const pkColumns = result?.pkColumns ?? [];
  const canEdit = pkColumns.length > 0 && onEdit;

  const dataColumns: TableColumn<Record<string, unknown>>[] = columns.map((c): TableColumn<Record<string, unknown>> => ({
    key: c.source,
    header: (
      <span className="flex items-center gap-1">
        <span>{c.label ?? c.name}</span>
        {c.isPrimaryKey && <Badge variant="accent">PK</Badge>}
        {c.isForeignKey && !c.isPrimaryKey && <Badge variant="neutral">FK</Badge>}
      </span>
    ),
    cell: (row) => renderCell(row[c.source], c),
  }));

  const tableColumns: TableColumn<Record<string, unknown>>[] = canEdit
    ? [
        ...dataColumns,
        {
          key: '__actions',
          header: 'Acciones',
          width: '110px',
          align: 'right',
          cell: (row) => {
            const pk: Record<string, unknown> = {};
            for (const c of pkColumns) pk[c] = row[c];
            return (
              <div className="flex items-center justify-end gap-1">
                <Btn
                  icon="edit"
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit!(formId!, pk)}
                  title="Editar"
                  aria-label="Editar registro"
                />
                <Btn
                  icon="trash"
                  variant="danger"
                  size="sm"
                  onClick={() => onEdit!(formId!, pk)}
                  title="Editar (incluye eliminar)"
                  aria-label="Eliminar registro"
                />
              </div>
            );
          },
        },
      ]
    : dataColumns;

  return (
    <main className="flex-1 flex flex-col min-w-0">
      {/* Topbar */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-bg2 flex-wrap">
        <Btn label="Inicio" icon="back" variant="ghost" size="sm" onClick={onGoToHome} />
        <span className="w-px h-4 bg-border" aria-hidden />

        <select
          value={entityId ?? ''}
          onChange={(e) => {
            setEntityId(e.target.value || null);
            setResult(null);
          }}
          className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
          style={{ minWidth: 170 }}
        >
          <option value="">— Selecciona entidad —</option>
          {entities.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>

        {entityId && (
          <select
            value={formId ?? ''}
            onChange={(e) => {
              setFormId(e.target.value || null);
              setResult(null);
            }}
            className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
            style={{ minWidth: 180 }}
          >
            <option value="">— Selecciona form —</option>
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.mode} · v{f.version}
              </option>
            ))}
          </select>
        )}

        {result && (
          <>
            <span className="w-px h-4 bg-border" aria-hidden />
            <Tag>{result.physicalTable}</Tag>
            <span className="text-[11px] text-t3">{result.total} registros</span>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {formId && onNew && (
            <Btn
              label="+ Nuevo Registro"
              variant="primary"
              size="sm"
              onClick={() => onNew(formId)}
            />
          )}
        </div>
      </div>

      {!formId ? (
        <div className="flex-1 flex items-center justify-center text-t3 text-[13px]">
          {forms.length === 0
            ? 'Esta entidad no tiene formularios. Crea uno en Form Designer.'
            : 'Selecciona un formulario.'}
        </div>
      ) : (
        <>
          {/* Filtros */}
          <div className="flex items-center gap-2 px-5 py-2 border-b border-border flex-wrap">
            <select
              value={filter.column}
              onChange={(e) => {
                const newCol = e.target.value;
                const dt = dataTypeBySource.get(newCol) ?? 'string';
                const ops = operatorsFor(dt);
                setFilter({
                  column: newCol,
                  op: ops[0] ?? '=',
                  value: '',
                });
              }}
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent"
              style={{ minWidth: 150 }}
            >
              <option value="">— Campo —</option>
              {columns.map((c) => (
                <option key={c.source} value={c.source}>
                  {c.label ?? c.name}
                </option>
              ))}
            </select>

            <select
              value={filter.op}
              onChange={(e) => setFilter({ ...filter, op: e.target.value as FilterOperator })}
              disabled={!filter.column}
              className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 disabled:opacity-50 focus:outline-none focus:border-accent"
              style={{ minWidth: 120 }}
            >
              {(filter.column
                ? operatorsFor(dataTypeBySource.get(filter.column) ?? 'string')
                : ['=']
              ).map((op) => (
                <option key={op} value={op}>{op}</option>
              ))}
            </select>

            {operatorNeedsValue(filter.op) && (
              <input
                value={filter.value}
                onChange={(e) => setFilter({ ...filter, value: e.target.value })}
                placeholder="Valor"
                className="h-[28px] px-2 text-[12px] bg-bg3 border border-border rounded-[4px] text-t1 placeholder:text-t3 focus:outline-none focus:border-accent"
                style={{ minWidth: 200 }}
                onKeyDown={(e) => { if (e.key === 'Enter') runQuery(1); }}
              />
            )}

            <Btn
              label="Buscar"
              icon="search"
              variant="primary"
              size="sm"
              disabled={listMut.isPending}
              onClick={() => runQuery(1)}
            />
            <Btn label="Limpiar" variant="ghost" size="sm" onClick={clearFilters} />

            {listMut.isError && (
              <span className="text-[11px] text-err">
                {listMut.error instanceof Error ? listMut.error.message : 'Error'}
              </span>
            )}
          </div>

          {/* Tabla */}
          <div className="flex-1 overflow-auto">
            {listMut.isPending && !result ? (
              <div className="p-8 text-center text-t3 text-[13px]">Cargando…</div>
            ) : !result ? (
              <div className="p-8 text-center text-t3 text-[13px]">
                Sin datos todavía. Pulsa Buscar.
              </div>
            ) : (
              <Table
                columns={tableColumns}
                rows={result.rows}
                rowKey={(r) => stableKey(r, columns)}
                empty={
                  filter.column
                    ? 'Sin resultados para el filtro aplicado.'
                    : 'La tabla no tiene registros.'
                }
              />
            )}
          </div>

          {/* Paginación */}
          {result && result.total > 0 && (
            <div className="flex items-center justify-between px-5 py-2 border-t border-border bg-bg2 text-[12px] text-t3">
              <span>
                Mostrando {(result.page - 1) * result.pageSize + 1}–
                {Math.min(result.page * result.pageSize, result.total)} de {result.total} registros
              </span>
              <div className="flex items-center gap-1">
                <Btn
                  label="← Anterior"
                  variant="ghost"
                  size="sm"
                  disabled={result.page <= 1 || listMut.isPending}
                  onClick={() => runQuery(result.page - 1)}
                />
                <span className="px-2 text-t2">{result.page} / {totalPages}</span>
                <Btn
                  label="Siguiente →"
                  variant="ghost"
                  size="sm"
                  disabled={result.page >= totalPages || listMut.isPending}
                  onClick={() => runQuery(result.page + 1)}
                />
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}

function renderCell(value: unknown, col: RuntimeColumn): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-t3 italic">—</span>;
  }
  if (col.dataType === 'boolean') {
    return value
      ? <Badge variant="success">Sí</Badge>
      : <Badge variant="neutral">No</Badge>;
  }
  if (col.dataType === 'json') {
    try {
      return <span className="font-mono text-[11px] text-t3 truncate inline-block max-w-[200px]">{JSON.stringify(value)}</span>;
    } catch {
      return String(value);
    }
  }
  if (col.dataType === 'datetime' && typeof value === 'string') {
    return <span className="font-mono text-[11px] text-t2">{value}</span>;
  }
  if (col.isPrimaryKey || col.isForeignKey || col.dataType === 'uuid') {
    return <span className="font-mono text-[11px] text-t2 truncate inline-block max-w-[260px]">{String(value)}</span>;
  }
  return <span className="text-t2 truncate inline-block max-w-[300px]">{String(value)}</span>;
}

function stableKey(row: Record<string, unknown>, columns: RuntimeColumn[]): string {
  const pk = columns.find((c) => c.isPrimaryKey);
  if (pk && row[pk.source] !== undefined && row[pk.source] !== null) return String(row[pk.source]);
  return JSON.stringify(row);
}
