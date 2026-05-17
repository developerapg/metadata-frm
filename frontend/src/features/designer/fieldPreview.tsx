import type { LogicalDataType } from '../../types/entity';

/**
 * Asociación dataType → componente de preview (Vision §5.2).
 * En Fase 6 son read-only/disabled — el modal de Vista Previa los renderiza tal cual,
 * el FieldCard del canvas los muestra como ejemplo. Sin lógica de valores reales.
 */
export function FieldPreviewInput({
  dataType,
  label,
  disabled = true,
}: {
  dataType: LogicalDataType;
  label?: string;
  disabled?: boolean;
}) {
  const base =
    'w-full text-[12px] bg-bg3 border border-border rounded-[4px] px-2 py-1.5 text-t2 disabled:opacity-70';

  switch (dataType) {
    case 'boolean':
      return (
        <label className="flex items-center gap-2 text-[12px] text-t2">
          <input type="checkbox" disabled={disabled} className="accent-[var(--accent)]" />
          <span>{label ?? 'Sí / No'}</span>
        </label>
      );
    case 'date':
      return <input type="date" disabled={disabled} className={base} />;
    case 'datetime':
      return <input type="datetime-local" disabled={disabled} className={base} />;
    case 'integer':
    case 'decimal':
      return <input type="number" disabled={disabled} placeholder="0" className={base} />;
    case 'uuid':
      return (
        <input
          type="text"
          disabled={disabled}
          placeholder="00000000-0000-…"
          className={`${base} font-mono`}
        />
      );
    case 'json':
      return (
        <textarea
          disabled={disabled}
          rows={2}
          placeholder="{}"
          className={`${base} font-mono resize-none`}
        />
      );
    case 'string':
    default:
      return <input type="text" disabled={disabled} placeholder="Texto…" className={base} />;
  }
}
