/**
 * PostgreSQL data_type / udt_name → MFT LogicalDataType.
 *
 * El catálogo lógico (Framework Conceptual v1.1 §5.3.1) tiene 8 tipos. Los tipos PG
 * que no encajan retornan 'unknown' — el ejecutor los OMITE (FR-SI-07) y los reporta
 * en el log de ingesta. 'unknown' NO se persiste como dataType de Attribute.
 *
 * 'time' / 'timetz' / 'bytea' caen a 'unknown' porque no están en el catálogo §5.3.1.
 * Si en una iteración futura se incorporan, se añade al enum y aquí.
 */
import type { LogicalDataType } from '../../schemas/common.js';

export type MappedType = LogicalDataType | 'unknown';

const MAP: Record<string, MappedType> = {
  // strings
  'character varying': 'string',
  'character': 'string',
  'text': 'string',
  'citext': 'string',
  'name': 'string',
  'varchar': 'string',
  'char': 'string',
  'bpchar': 'string',

  // integers
  'smallint': 'integer',
  'integer': 'integer',
  'bigint': 'integer',
  'int2': 'integer',
  'int4': 'integer',
  'int8': 'integer',
  'serial': 'integer',
  'bigserial': 'integer',
  'smallserial': 'integer',

  // decimal / floating
  'numeric': 'decimal',
  'decimal': 'decimal',
  'real': 'decimal',
  'double precision': 'decimal',
  'float4': 'decimal',
  'float8': 'decimal',
  'money': 'decimal',

  // boolean
  'boolean': 'boolean',
  'bool': 'boolean',

  // dates/times mapeables al catálogo lógico
  'date': 'date',
  'timestamp': 'datetime',
  'timestamp without time zone': 'datetime',
  'timestamp with time zone': 'datetime',
  'timestamptz': 'datetime',

  // uuid
  'uuid': 'uuid',

  // json
  'json': 'json',
  'jsonb': 'json',
};

export function mapPgType(rawType: string): MappedType {
  const key = rawType.toLowerCase().trim();
  return MAP[key] ?? 'unknown';
}
