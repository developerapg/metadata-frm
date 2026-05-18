import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '../../components/Icon';
import { Badge, Tag } from '../../components/Badge';
import { FieldPreviewInput } from './fieldPreview';
import type { EntityAttribute } from '../../types/entity';
import type { CanvasField } from '../../stores/designer';

interface Props {
  fields: CanvasField[];
  attributesById: Map<string, EntityAttribute>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRemove: (id: string) => void;
  onReorder: (from: number, to: number) => void;
  /** 'compact' cuando ambos paneles laterales están abiertos; 'wide' cuando hay más espacio. */
  density?: 'compact' | 'wide';
}

export function Canvas({
  fields,
  attributesById,
  selectedId,
  onSelect,
  onRemove,
  onReorder,
  density = 'compact',
}: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = fields.map((f) => f.attributeId);
  const maxW = density === 'wide' ? 'max-w-3xl' : 'max-w-2xl';

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    onReorder(from, to);
    // sanity check — arrayMove available if needed externally
    void arrayMove;
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-bg1">
      <div className="flex-1 overflow-y-auto p-8">
        {fields.length === 0 ? (
          <DragZoneEmpty maxW={maxW} />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              <div className={`${maxW} mx-auto flex flex-col gap-3`}>
                {fields.map((f) => {
                  const attr = attributesById.get(f.attributeId);
                  if (!attr) return null;
                  return (
                    <SortableFieldCard
                      key={f.attributeId}
                      attr={attr}
                      field={f}
                      selected={selectedId === f.attributeId}
                      onSelect={() => onSelect(f.attributeId)}
                      onRemove={() => onRemove(f.attributeId)}
                    />
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </main>
  );
}

function DragZoneEmpty({ maxW }: { maxW: string }) {
  return (
    <div className={`${maxW} mx-auto flex flex-col items-center justify-center min-h-[300px] border-2 border-dashed border-border-strong rounded-[8px] p-12 text-center`}>
      <Icon name="plus" size={28} className="text-t3 mb-3" />
      <p className="text-[14px] text-t2 font-medium">Lienzo vacío</p>
      <p className="text-[12px] text-t3 mt-1 max-w-xs">
        Click en un atributo del panel izquierdo para agregarlo. Arrastra los campos del lienzo
        para reordenarlos.
      </p>
    </div>
  );
}

function SortableFieldCard({
  attr,
  field,
  selected,
  onSelect,
  onRemove,
}: {
  attr: EntityAttribute;
  field: CanvasField;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const displayLabel = field.label?.trim() || attr.name;
  const isRequired = field.required ?? attr.required;
  const helpText = field.helpText?.trim();
  const placeholder = field.placeholder?.trim();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: attr.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group bg-bg2 border rounded-[6px] p-3 flex items-start gap-3 cursor-pointer transition-shadow ${
        selected
          ? 'border-accent shadow-[0_0_0_3px_var(--accent-dim)]'
          : 'border-border hover:border-border-strong'
      }`}
    >
      {/* Drag handle */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="text-t3 hover:text-t1 cursor-grab active:cursor-grabbing mt-1 select-none"
        aria-label="Arrastrar"
        onClick={(e) => e.stopPropagation()}
      >
        <GripIcon />
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[13px] text-t1 font-medium truncate">{displayLabel}</span>
          <Tag>{attr.dataType}</Tag>
          {attr.isPrimaryKey && <Badge variant="accent">PK</Badge>}
          {attr.isForeignKey && !attr.isPrimaryKey && <Badge variant="neutral">FK</Badge>}
          {isRequired && <Badge variant="warn">requerido</Badge>}
        </div>
        <FieldPreviewInput dataType={attr.dataType} placeholder={placeholder} />
        {helpText && <p className="text-[11px] text-t3 mt-1">{helpText}</p>}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="text-t3 hover:text-err opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Quitar del lienzo"
        title="Quitar del lienzo"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

function GripIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      <circle cx="4" cy="3" r="1" />
      <circle cx="8" cy="3" r="1" />
      <circle cx="4" cy="6" r="1" />
      <circle cx="8" cy="6" r="1" />
      <circle cx="4" cy="9" r="1" />
      <circle cx="8" cy="9" r="1" />
    </svg>
  );
}
