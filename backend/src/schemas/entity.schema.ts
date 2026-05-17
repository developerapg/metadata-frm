import type { JSONSchemaType } from 'ajv';
import { CARDINALITIES, type Cardinality } from './common.js';

/** Framework Conceptual v1.1 §5.2 — elemento del array relations[]. */
export interface Relation {
  /** Identificador libre dentro del array (ej. rel_001). */
  id: string;
  /** IdObject (UUID) de la Entity destino. */
  relatedEntity: string;
  cardinality: Cardinality;
  /** IdObject (UUID) del Attribute FK en esta Entity que implementa el vínculo. Opcional. */
  relatedAttribute?: string;
}

/** Framework Conceptual v1.1 §5.2 — Entity Content. */
export interface EntityContent {
  /** Nombre canónico en PascalCase. Coincide con ObjectName. */
  name: string;
  description?: string;
  /** Nombre exacto de la tabla física en la BD del negocio. */
  source: string;
  /** IdObject (UUID) de los Attribute hijos. Coexiste con la jerarquía parent (§5.2 nota). */
  attributes?: string[];
  relations?: Relation[];
}

export const entityContentSchema: JSONSchemaType<EntityContent> = {
  type: 'object',
  required: ['name', 'source'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1 },
    description: { type: 'string', nullable: true },
    source: { type: 'string', minLength: 1 },
    attributes: {
      type: 'array',
      nullable: true,
      items: { type: 'string', format: 'uuid' },
    },
    relations: {
      type: 'array',
      nullable: true,
      items: {
        type: 'object',
        required: ['id', 'relatedEntity', 'cardinality'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          relatedEntity: { type: 'string', format: 'uuid' },
          cardinality: { type: 'string', enum: [...CARDINALITIES] },
          relatedAttribute: { type: 'string', format: 'uuid', nullable: true },
        },
      },
    },
  },
};
