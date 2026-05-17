import type { LogicalDataType } from './entity';

export type FilterOperator =
  | '='
  | '<>'
  | '<'
  | '<='
  | '>'
  | '>='
  | 'LIKE'
  | 'ILIKE'
  | 'IN'
  | 'IS NULL'
  | 'IS NOT NULL';

export interface RuntimeFilter {
  column: string;
  op: FilterOperator;
  value?: unknown;
}

export interface RuntimeColumn {
  name: string;
  source: string;
  dataType: LogicalDataType;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  label?: string;
}

export interface RuntimeListResult {
  formId: string;
  formName: string;
  formMode: 'crud' | 'list';
  entityId: string;
  entityName: string;
  physicalTable: string;
  pkColumns: string[];
  columns: RuntimeColumn[];
  rows: Array<Record<string, unknown>>;
  total: number;
  page: number;
  pageSize: number;
}

export interface RuntimeFormColumn extends RuntimeColumn {
  attributeId: string;
  required: boolean;
  unique: boolean;
  placeholder?: string;
  helpText?: string;
  validations?: { minLength?: number; maxLength?: number };
  fkTargetEntityId?: string;
}

export interface RuntimeFormDescriptor {
  formId: string;
  formName: string;
  formMode: 'crud' | 'list';
  entityId: string;
  entityName: string;
  physicalTable: string;
  pkColumns: string[];
  columns: RuntimeFormColumn[];
}

export interface FkOption {
  value: unknown;
  label: string;
}

export type RuntimeRow = Record<string, unknown>;

export interface RuntimeListInput {
  filters?: RuntimeFilter[];
  page?: number;
  pageSize?: number;
}
