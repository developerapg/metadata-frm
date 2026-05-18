import { Icon } from '../../components/Icon';
import { Btn } from '../../components/Btn';
import { Tag, Badge } from '../../components/Badge';
import type { EntityAttribute } from '../../types/entity';
import type { CanvasField } from '../../stores/designer';
import type { FormFieldOverrides } from '../../types/form';

interface Props {
  attr: EntityAttribute | undefined;
  field: CanvasField | undefined;
  onDeselect: () => void;
  onCollapse: () => void;
  onChange: (patch: Partial<FormFieldOverrides>) => void;
  onRemove: () => void;
}

const LABEL_CLS = 'text-[11px] uppercase tracking-[0.07em] text-t3 font-medium';
const INPUT_CLS =
  'w-full text-[12px] bg-bg3 border border-border rounded-[4px] px-2 py-1.5 text-t1 placeholder:text-t3 focus:outline-none focus:border-accent';

/**
 * Panel lateral fijo de propiedades del campo activo.
 * Simétrico al AttributeTree de la izquierda. Colapsable a tira de 26px.
 * Los cambios se aplican en vivo al store (dirty=true) y se persisten al click "Guardar".
 */
export function PropertiesPanel({ attr, field, onDeselect, onCollapse, onChange, onRemove }: Props) {
  return (
    <aside className="w-[280px] shrink-0 bg-bg2 border-l border-border flex flex-col">
      <header className="flex items-center gap-2 px-3 py-3 border-b border-border">
        <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
          Propiedades
        </span>
        {field && (
          <button
            type="button"
            onClick={onDeselect}
            className="text-t3 hover:text-t1"
            aria-label="Deseleccionar campo"
            title="Deseleccionar campo"
          >
            <Icon name="x" size={13} />
          </button>
        )}
        <button
          type="button"
          onClick={onCollapse}
          className="ml-auto text-t3 hover:text-t1"
          aria-label="Colapsar panel"
          title="Colapsar panel"
        >
          <Icon name="chevR" size={13} />
        </button>
      </header>

      {!attr || !field ? (
        <div className="flex-1 flex items-center justify-center px-4 text-center">
          <p className="text-[12px] text-t3">
            Selecciona un campo del lienzo para editar sus propiedades.
          </p>
        </div>
      ) : (
        <PropertiesEditor attr={attr} field={field} onChange={onChange} onRemove={onRemove} />
      )}
    </aside>
  );
}

function PropertiesEditor({
  attr,
  field,
  onChange,
  onRemove,
}: {
  attr: EntityAttribute;
  field: CanvasField;
  onChange: (patch: Partial<FormFieldOverrides>) => void;
  onRemove: () => void;
}) {
  const supportsLengthValidations = attr.dataType === 'string';

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Tag>{attr.name}</Tag>
        <Tag>{attr.dataType}</Tag>
        {attr.isPrimaryKey && <Badge variant="accent">PK</Badge>}
        {attr.isForeignKey && !attr.isPrimaryKey && <Badge variant="neutral">FK</Badge>}
      </div>

      <Field label="Etiqueta">
        <input
          className={INPUT_CLS}
          value={field.label ?? ''}
          onChange={(e) => onChange({ label: e.target.value })}
          placeholder={attr.name}
        />
      </Field>

      <Field label="Placeholder">
        <input
          className={INPUT_CLS}
          value={field.placeholder ?? ''}
          onChange={(e) => onChange({ placeholder: e.target.value })}
          placeholder="—"
        />
      </Field>

      <Field label="Texto de ayuda">
        <textarea
          rows={2}
          className={`${INPUT_CLS} resize-none`}
          value={field.helpText ?? ''}
          onChange={(e) => onChange({ helpText: e.target.value })}
          placeholder="Aparece bajo el input"
        />
      </Field>

      <label className="flex items-center gap-2 text-[12px] text-t2 select-none cursor-pointer">
        <input
          type="checkbox"
          checked={field.required ?? attr.required}
          onChange={(e) => onChange({ required: e.target.checked })}
          className="accent-[var(--accent)]"
        />
        <span>Obligatorio</span>
        {field.required === undefined && (
          <span className="text-[10px] text-t3 italic">(hereda: {attr.required ? 'sí' : 'no'})</span>
        )}
      </label>

      {supportsLengthValidations && (
        <div className="flex flex-col gap-2 pt-2 border-t border-border">
          <span className={LABEL_CLS}>Validaciones (string)</span>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Min long.">
              <input
                type="number"
                min={0}
                className={INPUT_CLS}
                value={field.validations?.minLength ?? ''}
                onChange={(e) =>
                  onChange({
                    validations: {
                      ...(field.validations ?? {}),
                      minLength: e.target.value === '' ? undefined : Number(e.target.value),
                    },
                  })
                }
              />
            </Field>
            <Field label="Max long.">
              <input
                type="number"
                min={1}
                className={INPUT_CLS}
                value={field.validations?.maxLength ?? ''}
                onChange={(e) =>
                  onChange({
                    validations: {
                      ...(field.validations ?? {}),
                      maxLength: e.target.value === '' ? undefined : Number(e.target.value),
                    },
                  })
                }
              />
            </Field>
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-border">
        <Field label="xPath" hint="Reservado para navegación futura — sin efecto en MVP">
          <input
            className={`${INPUT_CLS} font-mono`}
            value={field.xPath ?? ''}
            onChange={(e) => onChange({ xPath: e.target.value })}
            placeholder="/path/al/campo"
          />
        </Field>
      </div>

      <div className="pt-2 border-t border-border">
        <Btn
          label="Quitar del lienzo"
          icon="trash"
          variant="danger"
          size="sm"
          onClick={onRemove}
        />
      </div>
    </div>
  );
}

export function PropertiesPanelCollapsed({ onExpand }: { onExpand: () => void }) {
  return (
    <button
      type="button"
      onClick={onExpand}
      className="w-[26px] shrink-0 bg-bg2 border-l border-border flex flex-col items-center py-3 gap-2 text-t3 hover:text-t1"
      aria-label="Expandir propiedades"
    >
      <Icon name="chevL" size={13} />
      <span
        className="text-[10px] uppercase tracking-[0.1em] font-medium"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
      >
        Propiedades
      </span>
    </button>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={LABEL_CLS}>{label}</span>
      {children}
      {hint && <span className="text-[10px] text-t3 italic">{hint}</span>}
    </label>
  );
}
