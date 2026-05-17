import type { JSONSchemaType } from 'ajv';
import { LOGICAL_DATA_TYPES, type LogicalDataType } from './common.js';

/**
 * Framework Conceptual v1.1 §5.3.2 — constraints por dataType.
 * El motor valida que las claves presentes sean compatibles con el dataType.
 */
export interface AttributeConstraints {
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  precision?: number;
  minDate?: string;
  maxDate?: string;
}

/**
 * Framework Conceptual v1.1 §5.3 — Attribute Content.
 * Separación intencional: propiedades de negocio en la raíz, propiedades técnicas en metadata.
 */
export interface AttributeContent {
  /** Nombre del atributo en snake_case. */
  name: string;
  description?: string;
  dataType: LogicalDataType;
  required: boolean;
  unique: boolean;
  defaultValue?: unknown;
  isBusinessKey: boolean;
  metadata: {
    /** Nombre exacto de la columna en la tabla física. */
    source: string;
    isPrimaryKey: boolean;
    isForeignKey: boolean;
    /** id libre de la Relation en la Entity padre que este campo implementa. */
    foreignKeyRef?: string;
    constraints: AttributeConstraints;
  };
}

export const attributeContentSchema: JSONSchemaType<AttributeContent> = {
  type: 'object',
  required: ['name', 'dataType', 'required', 'unique', 'isBusinessKey', 'metadata'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1 },
    description: { type: 'string', nullable: true },
    dataType: { type: 'string', enum: [...LOGICAL_DATA_TYPES] },
    required: { type: 'boolean' },
    unique: { type: 'boolean' },
    // defaultValue es opcional y de tipo libre (any) — Framework §5.3.
    // AJV/JSONSchemaType no soporta 'any' nativamente; lo declaramos sin restricción.
    defaultValue: {} as never,
    isBusinessKey: { type: 'boolean' },
    metadata: {
      type: 'object',
      required: ['source', 'isPrimaryKey', 'isForeignKey', 'constraints'],
      additionalProperties: false,
      properties: {
        source: { type: 'string', minLength: 1 },
        isPrimaryKey: { type: 'boolean' },
        isForeignKey: { type: 'boolean' },
        foreignKeyRef: { type: 'string', minLength: 1, nullable: true },
        constraints: {
          type: 'object',
          additionalProperties: false,
          properties: {
            minLength: { type: 'integer', minimum: 0, nullable: true },
            maxLength: { type: 'integer', minimum: 1, nullable: true },
            pattern: { type: 'string', nullable: true },
            min: { type: 'number', nullable: true },
            max: { type: 'number', nullable: true },
            precision: { type: 'integer', minimum: 0, nullable: true },
            minDate: { type: 'string', nullable: true },
            maxDate: { type: 'string', nullable: true },
          },
        },
      },
    },
  },
};
