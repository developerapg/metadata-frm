import { Icon } from '../../components/Icon';
import { Btn } from '../../components/Btn';
import { Tag, Badge } from '../../components/Badge';
import type { EntityAttribute } from '../../types/entity';
import type { CanvasField } from '../../stores/designer';
import type { FormFieldOverrides } from '../../types/form';

interface Props {
  attr: EntityAttribute;
  field: CanvasField;
  onClose: () => void;
  onChange: (patch: Partial<FormFieldOverrides>) => void;
  onRemove: () => void;
}

const LABEL_CLS = 'text-[11px] uppercase tracking-[0.07em] text-t3 font-medium';
const INPUT_CLS =
  'w-full text-[12px] bg-bg3 border border-border rounded-[4px] px-2 py-1.5 text-t1 placeholder:text-t3 focus:outline-none focus:border-accent';

/**
 * Panel flotante de propiedades del campo activo (design guide §Form Designer).
 * Position: absolute bottom-right del canvas. 256px de ancho.
 * Editar aquí marca el store como dirty y se persiste al click "Guardar".
 */
export function PropertiesPanel({ attr, field, onClose, onChange, onRemove }: Props) {
  const supportsLengthValidations = attr.dataType === 'string';

  return (
    <aside
      className="absolute bottom-4 right-4 w-[256px] bg-bg2 border border-border-strong rounded-[8px] shadow-[0_16px_48px_rgba(0,0,0,0.4)] flex flex-col z-10"
      onClick={(e) => e.stopPropagation()}
    >
      <header className="flex items-center gap-2 px-3 py-2 border-b border-border bg-bg3 rounded-t-[8px]">
        <span className="text-[12px] font-semibold text-t1">Propiedades</span>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-t3 hover:text-t1"
          aria-label="Cerrar propiedades"
        >
          <Icon name="x" size={13} />
        </button>
      </header>

      <div className="px-3 py-3 flex flex-col gap-3 max-h-[calc(100vh-200px)] overflow-y-auto">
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
          <Field
            label="xPath"
            hint="Reservado para navegación futura — sin efecto en MVP"
          >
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
    </aside>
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
