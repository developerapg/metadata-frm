import type { JSONSchemaType } from 'ajv';

/**
 * Framework Conceptual v1.1 §6 (extensión MVP) — FormDefinition Content.
 * ObjectType=10. Persistido como hijo (parent) de un Entity (ObjectType=5).
 *
 * Múltiples FormDefinitions pueden colgar de la misma Entity (nombrados).
 * El nombre canónico (FormDefinition.ObjectName) coincide con `name` del Content.
 *
 * Los `fields[].attributeId` apuntan por UUID al Attribute (ObjectType=6) hijo de la
 * Entity padre. La validez referencial NO se valida en AJV (cross-artifact),
 * se valida en el FormsService antes de persistir.
 *
 * Nota histórica: `mode` ('crud' | 'list') existía como discriminador en MVP v1.
 * Desde v2 todos los forms son unificados (CRUD + listado en una sola definición);
 * el campo se preserva por compatibilidad con datos antiguos pero ya no afecta el UI.
 */

export type FormMode = 'crud' | 'list';
export const FORM_MODES: readonly FormMode[] = ['crud', 'list'] as const;

export interface FormFieldOverrides {
  /** Override del label visible. Si se omite, UI usa attribute.name. */
  label?: string;
  placeholder?: string;
  helpText?: string;
  /** Override de required del Attribute base. Si se omite, hereda. */
  required?: boolean;
  validations?: {
    minLength?: number;
    maxLength?: number;
  };
  /**
   * xPath libre — mecanismo de navegación reservado para iteraciones futuras.
   * Sin semántica en MVP; se persiste tal cual lo defina el diseñador.
   */
  xPath?: string;
}

export interface FormFieldEntry extends FormFieldOverrides {
  /** UUID del Attribute referenciado. Debe ser hijo del Entity de este form. */
  attributeId: string;
}

export interface FormDefinitionContent {
  /** Nombre del form (libre, único dentro de la Entity). Coincide con ObjectName. */
  name: string;
  description?: string;
  /** UUID de la Entity sobre la que opera el form. */
  entity: string;
  mode: FormMode;
  version: number;
  fields: FormFieldEntry[];
}

export const formDefinitionContentSchema: JSONSchemaType<FormDefinitionContent> = {
  type: 'object',
  required: ['name', 'entity', 'mode', 'version', 'fields'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1 },
    description: { type: 'string', nullable: true },
    entity: { type: 'string', format: 'uuid' },
    mode: { type: 'string', enum: ['crud', 'list'] },
    version: { type: 'integer', minimum: 1 },
    fields: {
      type: 'array',
      items: {
        type: 'object',
        required: ['attributeId'],
        additionalProperties: false,
        properties: {
          attributeId: { type: 'string', format: 'uuid' },
          label: { type: 'string', nullable: true },
          placeholder: { type: 'string', nullable: true },
          helpText: { type: 'string', nullable: true },
          required: { type: 'boolean', nullable: true },
          xPath: { type: 'string', nullable: true },
          validations: {
            type: 'object',
            nullable: true,
            additionalProperties: false,
            properties: {
              minLength: { type: 'integer', minimum: 0, nullable: true },
              maxLength: { type: 'integer', minimum: 1, nullable: true },
            },
          },
        },
      },
    },
  },
};
