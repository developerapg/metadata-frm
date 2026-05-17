import { MetadataStore } from '../../db/metadata-store.js';
import { ConnectionsService, HttpError } from '../connections/service.js';
import { OBJECT_TYPE } from '../../schemas/index.js';
import type { EntityContent, AttributeContent } from '../../schemas/index.js';

export interface EntityAttribute {
  id: string;
  name: string;
  dataType: AttributeContent['dataType'];
  required: boolean;
  unique: boolean;
  isBusinessKey: boolean;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  source: string;
  foreignKeyRef?: string;
}

export interface EntityDetail {
  id: string;
  name: string;
  source: string;
  description?: string;
  attributes: EntityAttribute[];
  relations: EntityContent['relations'];
}

export class EntitiesService {
  constructor(private readonly connections: ConnectionsService) {}

  /**
   * Devuelve una entidad + sus Attributes hidratados desde METADATA.
   * connectionId es necesario para resolver qué BD del usuario consultar — METADATA
   * vive en la BD del propio negocio (Framework §4.1), no en SQLite local.
   */
  async getEntity(connectionId: number, entityId: string): Promise<EntityDetail> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const children = await store.findChildren(entityId);
      // Cargo la Entity en sí buscando por IdObject — findChildren no la incluye.
      const all = await store.findByType(OBJECT_TYPE.Entity);
      const entityRow = all.find((r) => r.IdObject === entityId);
      if (!entityRow) {
        throw new HttpError(404, `Entity ${entityId} no encontrada`);
      }
      const entityContent = entityRow.Content as EntityContent;

      const attrs: EntityAttribute[] = children
        .filter((r) => r.ObjectType === OBJECT_TYPE.attribute)
        .map((r) => {
          const c = r.Content as AttributeContent;
          return {
            id: r.IdObject,
            name: c.name,
            dataType: c.dataType,
            required: c.required,
            unique: c.unique,
            isBusinessKey: c.isBusinessKey,
            isPrimaryKey: c.metadata.isPrimaryKey,
            isForeignKey: c.metadata.isForeignKey,
            source: c.metadata.source,
            foreignKeyRef: c.metadata.foreignKeyRef,
          };
        });

      // Ordenar como en Content.attributes[] si está disponible (preserva orden de ingesta)
      const order = entityContent.attributes ?? [];
      if (order.length > 0) {
        attrs.sort((a, b) => {
          const ia = order.indexOf(a.id);
          const ib = order.indexOf(b.id);
          if (ia === -1 && ib === -1) return 0;
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        });
      }

      return {
        id: entityRow.IdObject,
        name: entityContent.name,
        source: entityContent.source,
        description: entityContent.description,
        attributes: attrs,
        relations: entityContent.relations,
      };
    } finally {
      await store.close();
    }
  }
}
