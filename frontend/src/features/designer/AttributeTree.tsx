import { Icon } from '../../components/Icon';
import { Badge, Tag } from '../../components/Badge';
import type { EntityAttribute, EntityDetail } from '../../types/entity';

interface Props {
  entity: EntityDetail;
  /** UUIDs ya presentes en el canvas — se muestran al 55% opacity y son no clickeables. */
  inCanvas: Set<string>;
  onAdd: (attr: EntityAttribute) => void;
  onCollapse: () => void;
}

export function AttributeTree({ entity, inCanvas, onAdd, onCollapse }: Props) {
  return (
    <aside className="w-[240px] shrink-0 bg-bg2 border-r border-border flex flex-col">
      <div className="flex items-center gap-2 px-3 py-3 border-b border-border">
        <span className="text-[10px] uppercase tracking-[0.1em] text-t3 font-medium">
          Atributos
        </span>
        <button
          type="button"
          onClick={onCollapse}
          className="ml-auto text-t3 hover:text-t1"
          aria-label="Colapsar panel"
        >
          <Icon name="chevL" size={13} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* Root entity */}
        <div className="px-3 py-1 flex items-center gap-2">
          <Icon name="db" size={12} className="text-accent" />
          <span className="text-[12px] text-t1 font-medium truncate">{entity.name}</span>
          <Tag>{entity.source}</Tag>
        </div>

        <div className="flex flex-col">
          {entity.attributes.map((a, i) => {
            const last = i === entity.attributes.length - 1;
            const used = inCanvas.has(a.id);
            return (
              <button
                key={a.id}
                type="button"
                disabled={used}
                onClick={() => onAdd(a)}
                className={`flex items-center gap-2 pl-4 pr-3 py-1.5 text-left text-[12px] transition-colors ${
                  used
                    ? 'opacity-55 cursor-not-allowed'
                    : 'hover:bg-bg3 hover:text-t1 text-t2'
                }`}
                title={used ? 'Ya en el lienzo' : 'Click para agregar al lienzo'}
              >
                <span className="font-mono text-[11px] text-t3 select-none">
                  {last ? '└─' : '├─'}
                </span>
                <span className="flex-1 truncate">{a.name}</span>
                <span className="font-mono text-[10px] text-t3">{a.dataType}</span>
                {a.isPrimaryKey && <Badge variant="accent">PK</Badge>}
                {a.isForeignKey && !a.isPrimaryKey && <Badge variant="neutral">FK</Badge>}
              </button>
            );
          })}
          {entity.attributes.length === 0 && (
            <p className="text-[12px] text-t3 italic px-4 py-2">Sin atributos.</p>
          )}
        </div>
      </div>
    </aside>
  );
}

export function AttributeTreeCollapsed({ onExpand }: { onExpand: () => void }) {
  return (
    <button
      type="button"
      onClick={onExpand}
      className="w-[26px] shrink-0 bg-bg2 border-r border-border flex flex-col items-center py-3 gap-2 text-t3 hover:text-t1"
      aria-label="Expandir atributos"
    >
      <Icon name="chevR" size={13} />
      <span
        className="text-[10px] uppercase tracking-[0.1em] font-medium"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
      >
        Atributos
      </span>
    </button>
  );
}
