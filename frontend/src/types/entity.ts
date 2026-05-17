/** Mirrors backend/src/modules/entities/service.ts. */

export type LogicalDataType =
  | 'string'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'uuid'
  | 'json';

export interface EntityAttribute {
  id: string;
  name: string;
  dataType: LogicalDataType;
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
}
