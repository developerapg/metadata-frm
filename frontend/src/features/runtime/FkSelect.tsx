import { useFkOptions } from '../../api/runtime';

interface Props {
  connectionId: number;
  formId: string;
  attributeId: string;
  value: unknown;
  onChange: (v: unknown) => void;
  disabled?: boolean;
}

/**
 * Select de FK poblado desde la entidad relacionada.
 * El backend aplica una convención automática para el label (name/title/label/...).
 * En Fase 9 no hay search inline; cabe hasta 50 opciones por carga.
 */
export function FkSelect({ connectionId, formId, attributeId, value, onChange, disabled }: Props) {
  const { data, isLoading, error } = useFkOptions(connectionId, formId, attributeId);

  const base =
    'h-[32px] px-2 text-[13px] bg-bg3 border border-border rounded-[4px] text-t1 focus:outline-none focus:border-accent disabled:opacity-60 w-full';

  if (error) {
    return (
      <div className="flex flex-col gap-1">
        <input
          className={`${base} font-mono`}
          value={value == null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="FK (fallback texto)"
        />
        <span className="text-[10px] text-err">
          No se pudieron cargar opciones: {error instanceof Error ? error.message : 'error'}
        </span>
      </div>
    );
  }

  const options = data ?? [];
  const stringValue = value == null ? '' : String(value);

  return (
    <select
      className={base}
      value={stringValue}
      disabled={disabled || isLoading}
      onChange={(e) => {
        const selected = options.find((o) => String(o.value) === e.target.value);
        onChange(selected ? selected.value : e.target.value);
      }}
    >
      <option value="">{isLoading ? 'Cargando…' : '— Selecciona —'}</option>
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
      {/* Preservar el valor actual si no está en las primeras 50 opciones */}
      {stringValue && !options.find((o) => String(o.value) === stringValue) && (
        <option value={stringValue}>{stringValue} (actual)</option>
      )}
    </select>
  );
}
