import { Modal } from '../../components/Modal';
import { Btn } from '../../components/Btn';
import { Badge, Tag } from '../../components/Badge';
import { FieldPreviewInput } from './fieldPreview';
import type { EntityAttribute } from '../../types/entity';
import type { CanvasField } from '../../stores/designer';

interface Props {
  open: boolean;
  onClose: () => void;
  entityName: string;
  mode: 'crud' | 'list';
  fields: CanvasField[];
  attributesById: Map<string, EntityAttribute>;
}

/**
 * Vista previa read-only del FormDefinition que se está diseñando.
 * Renderiza los campos del canvas en orden con sus inputs deshabilitados,
 * según la asociación dataType → componente (Vision §5.2).
 */
export function PreviewModal({ open, onClose, entityName, mode, fields, attributesById }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          Vista previa <Tag>{entityName}</Tag>
          <Badge variant={mode === 'crud' ? 'accent' : 'neutral'}>
            {mode === 'crud' ? 'CRUD' : 'List/Search'}
          </Badge>
        </span>
      }
      width={620}
      footer={
        <>
          <span className="text-[11px] text-t3">
            {fields.length} campo(s) — preview no persistente (Fase 6)
          </span>
          <Btn label="Cerrar" variant="primary" onClick={onClose} />
        </>
      }
    >
      {fields.length === 0 ? (
        <p className="text-t3 text-[13px] italic">Aún no hay campos en el lienzo.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {fields.map((f) => {
            const attr = attributesById.get(f.attributeId);
            if (!attr) return null;
            return (
              <div key={attr.id} className="flex flex-col gap-1.5">
                <label className="text-[11px] uppercase tracking-[0.07em] text-t3 font-medium flex items-center gap-2">
                  <span>{f.label ?? attr.name}</span>
                  {attr.required && <span className="text-err">*</span>}
                  <Tag>{attr.dataType}</Tag>
                </label>
                <FieldPreviewInput dataType={attr.dataType} />
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
