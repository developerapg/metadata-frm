import type { LogicalDataType } from '../../types/entity';

/**
 * Asociación dataType → componente de preview (Vision §5.2).
 * Read-only en el canvas. El placeholder real (override del campo) se inyecta para previsualizar.
 */
export function FieldPreviewInput({
  dataType,
  label,
  placeholder,
  disabled = true,
}: {
  dataType: LogicalDataType;
  label?: string;
  placeholder?: string;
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
      return <input type="number" disabled={disabled} placeholder={placeholder ?? '0'} className={base} />;
    case 'uuid':
      return (
        <input
          type="text"
          disabled={disabled}
          placeholder={placeholder ?? '00000000-0000-…'}
          className={`${base} font-mono`}
        />
      );
    case 'json':
      return (
        <textarea
          disabled={disabled}
          rows={2}
          placeholder={placeholder ?? '{}'}
          className={`${base} font-mono resize-none`}
        />
      );
    case 'string':
    default:
      return <input type="text" disabled={disabled} placeholder={placeholder ?? 'Texto…'} className={base} />;
  }
}
