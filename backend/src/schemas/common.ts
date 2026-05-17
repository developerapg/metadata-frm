/**
 * Catálogo de dataType lógico — Framework Conceptual v1.1 §5.3.1.
 * Exactamente 8 tipos. Tipos PG no mapeables se OMITEN durante la ingesta
 * y se reportan en el reporte (FR-SI-07), no se persisten como 'unknown'.
 */
export const LOGICAL_DATA_TYPES = [
  'string',
  'integer',
  'decimal',
  'boolean',
  'date',
  'datetime',
  'uuid',
  'json',
] as const;

export type LogicalDataType = (typeof LOGICAL_DATA_TYPES)[number];

/**
 * Catálogo ObjectType — Framework Conceptual v1.1 §4.2.
 * Códigos no secuenciales por diseño (espacio reservado para Rule/Event en 7/8/9).
 */
export const OBJECT_TYPE = {
  rootProject: 1,
  Entity: 5,
  attribute: 6,
  FormDefinition: 10,
  FormField: 11,
} as const;

export type ObjectTypeCode = (typeof OBJECT_TYPE)[keyof typeof OBJECT_TYPE];

/** Nombre descriptivo persistido en METADATA.ObjectTypeName (Framework §4.1). */
export const OBJECT_TYPE_NAME: Record<ObjectTypeCode, string> = {
  1: 'rootProject',
  5: 'Entity',
  6: 'attribute',
  10: 'FormDefinition',
  11: 'FormField',
};

/** Cardinalidades permitidas en Relation (Framework §5.2). */
export const CARDINALITIES = ['1:1', '1:N', 'N:1', 'N:N'] as const;
export type Cardinality = (typeof CARDINALITIES)[number];
