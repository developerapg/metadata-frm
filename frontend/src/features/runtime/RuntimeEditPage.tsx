import { useEffect, useState } from 'react';
import { Btn } from '../../components/Btn';
import { Badge, Tag } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import {
  useRuntimeCreate,
  useRuntimeDelete,
  useRuntimeDescriptor,
  useRuntimeRecord,
  useRuntimeUpdate,
} from '../../api/runtime';
import { FkSelect } from './FkSelect';
import type { LogicalDataType } from '../../types/entity';
import type {
  RuntimeFormColumn,
  RuntimeFormDescriptor,
  RuntimeRow,
} from '../../types/runtime';

interface Props {
  connectionId: number;
  formId: string;
  /** Si es null/empty → modo "nuevo". Si tiene valores → modo "editar". */
  pk?: Record<string, unknown> | null;
  onBackToList: () => void;
  onSaved?: (pk: Record<string, unknown>) => void;
}

export function RuntimeEditPage({ connectionId, formId, pk, onBackToList, onSaved }: Props) {
  const isEdit = !!pk && Object.keys(pk).length > 0;

  // Cuando es edición, traemos descriptor + row a la vez.
  const recordQuery = useRuntimeRecord(
    connectionId,
    formId,
    isEdit ? pk ?? undefined : undefined,
  );
  // Cuando es nuevo, solo descriptor.
  const descriptorQuery = useRuntimeDescriptor(connectionId, isEdit ? undefined : formId);

  const descriptor: RuntimeFormDescriptor | undefined = isEdit
    ? recordQuery.data?.descriptor
    : descriptorQuery.data;
  const initialRow: RuntimeRow | undefined = isEdit ? recordQuery.data?.row : undefined;

  const [form, setForm] = useState<RuntimeRow>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Hidratar form al cargar
  useEffect(() => {
    if (descriptor) {
      const next: RuntimeRow = {};
      for (const c of descriptor.columns) {
        next[c.source] = initialRow ? initialRow[c.source] ?? '' : '';
      }
      setForm(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descriptor?.formId, initialRow]);

  const createMut = useRuntimeCreate();
  const updateMut = useRuntimeUpdate();
  const deleteMut = useRuntimeDelete();

  const updateField = (source: string, value: unknown) =>
    setForm((s) => ({ ...s, [source]: value }));

  const validateClient = (): string | null => {
    if (!descriptor) return null;
    for (const c of descriptor.columns) {
      if (c.isPrimaryKey && isEdit) continue;
      const v = form[c.source];
      if (c.required && (v === '' || v === null || v === undefined)) {
        return `El campo "${c.label ?? c.name}" es obligatorio.`;
      }
      if (c.dataType === 'string' && typeof v === 'string') {
        if (c.validations?.maxLength && v.length > c.validations.maxLength) {
          return `"${c.label ?? c.name}" supera el máximo de ${c.validations.maxLength} caracteres.`;
        }
        if (c.validations?.minLength && v.length > 0 && v.length < c.validations.minLength) {
          return `"${c.label ?? c.name}" requiere al menos ${c.validations.minLength} caracteres.`;
        }
      }
    }
    return null;
  };

  const onSave = async () => {
    setErrorMsg(null);
    const err = validateClient();
    if (err) {
      setErrorMsg(err);
      return;
    }
    if (!descriptor) return;
    try {
      if (isEdit) {
        const updated = await updateMut.mutateAsync({
          connectionId,
          formId,
          pk: pk!,
          data: form,
        });
        onSaved?.(extractPk(updated, descriptor.pkColumns));
        onBackToList();
      } else {
        const created = await createMut.mutateAsync({ connectionId, formId, data: form });
        onSaved?.(extractPk(created, descriptor.pkColumns));
        onBackToList();
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error al guardar');
    }
  };

  const onDelete = async () => {
    if (!isEdit || !descriptor) return;
    try {
      await deleteMut.mutateAsync({ connectionId, formId, pk: pk! });
      setConfirmDelete(false);
      onBackToList();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error al eliminar');
      setConfirmDelete(false);
    }
  };

  const loading = isEdit ? recordQuery.isLoading : descriptorQuery.isLoading;
  const loadError = isEdit ? recordQuery.error : descriptorQuery.error;
  const saving = createMut.isPending || updateMut.isPending;

  if (loading) {
    return (
      <main className="flex-1 flex items-center justify-center text-t3">Cargando…</main>
    );
  }
  if (loadError || !descriptor) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
        <Badge variant="error">No se pudo cargar el formulario</Badge>
        <p className="text-[13px] text-t3 max-w-md">
          {loadError instanceof Error ? loadError.message : 'Error desconocido'}
        </p>
        <Btn label="← Volver al listado" variant="primary" onClick={onBackToList} />
      </main>
    );
  }

  const pkLabel = isEdit
    ? descriptor.pkColumns.map((c) => `${c}=${pk![c]}`).join(' · ')
    : 'Nuevo';

  return (
    <main className="flex-1 flex flex-col min-w-0">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-bg2">
        <Btn label="Volver al listado" icon="back" variant="ghost" size="sm" onClick={onBackToList} />
        <span className="w-px h-4 bg-border" aria-hidden />
        <h1 className="text-[16px] font-semibold text-t1">
          {isEdit ? 'Editar registro' : 'Nuevo registro'}
        </h1>
        <Tag>{descriptor.entityName}</Tag>
        {isEdit && (
          <Badge variant="accent" className="font-mono">{pkLabel}</Badge>
        )}
        <div className="ml-auto flex items-center gap-2">
          {isEdit && (
            <Btn
              label="Eliminar"
              icon="trash"
              variant="danger"
              size="sm"
              onClick={() => setConfirmDelete(true)}
            />
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0">
        <section className="flex-1 overflow-auto p-6">
          {errorMsg && (
            <div className="mb-4 px-3 py-2 bg-err-dim text-err text-[12px] rounded-[4px] border border-err/30">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 max-w-3xl">
            {descriptor.columns.map((c) => (
              <FieldRow
                key={c.source}
                col={c}
                value={form[c.source]}
                onChange={(v) => updateField(c.source, v)}
                editable={!(c.isPrimaryKey && isEdit)}
                connectionId={connectionId}
                formId={formId}
              />
            ))}
          </div>
        </section>

        {/* Metadata side panel */}
        <aside className="w-[260px] shrink-0 bg-bg2 border-l border-border p-4 flex flex-col gap-4 overflow-y-auto">
          <div>
            <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
              Form
            </span>
            <p className="text-[13px] text-t1 font-medium mt-1">{descriptor.formName}</p>
            <Badge variant={descriptor.formMode === 'crud' ? 'accent' : 'neutral'} className="mt-1">
              {descriptor.formMode}
            </Badge>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
              Tabla física
            </span>
            <p className="font-mono text-[12px] text-t2 mt-1">{descriptor.physicalTable}</p>
          </div>
          {isEdit && (
            <div>
              <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
                PK
              </span>
              <pre className="font-mono text-[11px] text-t2 mt-1 whitespace-pre-wrap break-all">
                {JSON.stringify(pk, null, 2)}
              </pre>
            </div>
          )}
          <div>
            <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
              Campos
            </span>
            <p className="text-[12px] text-t2 mt-1">{descriptor.columns.length}</p>
          </div>
        </aside>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-bg2">
        <Btn label="Cancelar" variant="ghost" onClick={onBackToList} disabled={saving} />
        <Btn
          label={saving ? 'Guardando…' : isEdit ? '✓ Guardar cambios' : '✓ Crear'}
          variant="primary"
          onClick={onSave}
          disabled={saving}
        />
      </div>

      {/* Delete confirmation */}
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Eliminar registro"
        footer={
          <>
            <Btn label="Cancelar" variant="ghost" onClick={() => setConfirmDelete(false)} />
            <Btn
              label={deleteMut.isPending ? 'Eliminando…' : 'Eliminar definitivamente'}
              variant="danger"
              onClick={onDelete}
              disabled={deleteMut.isPending}
            />
          </>
        }
      >
        <p className="text-[13px] text-t2">
          ¿Estás seguro de eliminar el registro <span className="font-mono text-t1">{pkLabel}</span> de la tabla{' '}
          <span className="font-mono text-t1">{descriptor.physicalTable}</span>?
        </p>
        <p className="text-[12px] text-t3 mt-2">Esta operación no se puede deshacer.</p>
      </Modal>
    </main>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function extractPk(row: RuntimeRow, pkColumns: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const c of pkColumns) out[c] = row[c];
  return out;
}

// ── Field row ────────────────────────────────────────────────────────────────

interface FieldRowProps {
  col: RuntimeFormColumn;
  value: unknown;
  onChange: (v: unknown) => void;
  editable: boolean;
  connectionId: number;
  formId: string;
}

function FieldRow({ col, value, onChange, editable, connectionId, formId }: FieldRowProps) {
  const isFullWidth = col.dataType === 'json' || (col.validations?.maxLength ?? 0) > 200;
  return (
    <div className={`flex flex-col gap-1 ${isFullWidth ? 'col-span-2' : ''}`}>
      <label className="text-[11px] uppercase tracking-[0.07em] text-t3 font-medium flex items-center gap-1.5">
        <span>{col.label ?? col.name}</span>
        {col.required && <span className="text-err">*</span>}
        {col.isPrimaryKey && <Badge variant="accent">PK</Badge>}
        {col.isForeignKey && !col.isPrimaryKey && <Badge variant="neutral">FK</Badge>}
        <Tag>{col.dataType}</Tag>
      </label>
      <FieldInput
        col={col}
        value={value}
        onChange={onChange}
        editable={editable}
        connectionId={connectionId}
        formId={formId}
      />
      {col.helpText && <span className="text-[11px] text-t3">{col.helpText}</span>}
    </div>
  );
}

function FieldInput({
  col,
  value,
  onChange,
  editable,
  connectionId,
  formId,
}: FieldRowProps) {
  const base =
    'h-[32px] px-2 text-[13px] bg-bg3 border border-border rounded-[4px] text-t1 placeholder:text-t3 focus:outline-none focus:border-accent disabled:opacity-60';

  // FK → select poblado vía /fk-options/:attributeId
  if (col.isForeignKey && !col.isPrimaryKey) {
    return (
      <FkSelect
        connectionId={connectionId}
        formId={formId}
        attributeId={col.attributeId}
        value={value}
        onChange={onChange}
        disabled={!editable}
      />
    );
  }

  switch (col.dataType as LogicalDataType) {
    case 'boolean':
      return (
        <label className="flex items-center gap-2 text-[13px] text-t2 h-[32px]">
          <input
            type="checkbox"
            checked={!!value}
            disabled={!editable}
            onChange={(e) => onChange(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          <span>{value ? 'Sí' : 'No'}</span>
        </label>
      );
    case 'date':
      return (
        <input
          type="date"
          className={base}
          value={typeof value === 'string' ? value.slice(0, 10) : ''}
          disabled={!editable}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'datetime':
      return (
        <input
          type="datetime-local"
          className={base}
          value={typeof value === 'string' ? value.slice(0, 16) : ''}
          disabled={!editable}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'integer':
      return (
        <input
          type="number"
          step={1}
          className={base}
          value={value == null ? '' : String(value)}
          disabled={!editable}
          placeholder={col.placeholder}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number.parseInt(e.target.value, 10))}
        />
      );
    case 'decimal':
      return (
        <input
          type="number"
          step="any"
          className={base}
          value={value == null ? '' : String(value)}
          disabled={!editable}
          placeholder={col.placeholder}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number.parseFloat(e.target.value))}
        />
      );
    case 'uuid':
      return (
        <input
          type="text"
          className={`${base} font-mono`}
          value={value == null ? '' : String(value)}
          disabled={!editable}
          placeholder={col.placeholder ?? '00000000-0000-…'}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'json':
      return (
        <textarea
          rows={5}
          className={`${base} font-mono resize-y h-auto py-2`}
          value={value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value)}
          disabled={!editable}
          placeholder={col.placeholder ?? '{}'}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'string':
    default: {
      const long = (col.validations?.maxLength ?? 0) > 200;
      if (long) {
        return (
          <textarea
            rows={3}
            className={`${base} h-auto py-2 resize-y`}
            value={value == null ? '' : String(value)}
            disabled={!editable}
            placeholder={col.placeholder}
            onChange={(e) => onChange(e.target.value)}
            maxLength={col.validations?.maxLength}
          />
        );
      }
      return (
        <input
          type="text"
          className={base}
          value={value == null ? '' : String(value)}
          disabled={!editable}
          placeholder={col.placeholder}
          onChange={(e) => onChange(e.target.value)}
          maxLength={col.validations?.maxLength}
        />
      );
    }
  }
}
