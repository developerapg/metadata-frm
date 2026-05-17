/**
 * DatabaseAdapter — motor-agnostic contract.
 *
 * INVARIANT (Vision §2, Riesgo §9): Designer and Runtime modules MUST go through this interface.
 * The only place that imports `pg` (or any motor-specific driver) is the adapter implementation.
 *
 * MVP ships only PgAdapter. Future MySql/Oracle/SqlServer adapters land WITHOUT touching
 * Designer or Runtime code.
 */

import type { LogicalDataType } from '../schemas/common.js';

/** Adapter-level dataType, including the sentinel for unmapped raw types. */
export type AdapterDataType = LogicalDataType | 'unknown';

export interface ConnectionConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  schema: string;
  /** Optional, for engines that support it. PG: ignored. */
  ssl?: boolean;
}

export interface TestConnectionResult {
  ok: boolean;
  error?: string;
  /** Engine version string (informational). Only set when ok=true. */
  serverVersion?: string;
}

export interface TableInfo {
  schema: string;
  name: string;
  columnCount: number;
  hasPrimaryKey: boolean;
  /** Inferred reason a table is unusable (e.g. no PK). When set, the ingester skips it. */
  omittedReason?: string;
}

export interface ColumnInfo {
  name: string;
  rawType: string;
  dataType: AdapterDataType;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  notNull: boolean;
  unique: boolean;
  maxLength?: number;
  precision?: number;
  scale?: number;
  defaultExpression?: string;
}

export interface FkInfo {
  constraintName: string;
  fromSchema: string;
  fromTable: string;
  fromColumns: string[];
  toSchema: string;
  toTable: string;
  toColumns: string[];
}

export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface PageResult<Row> {
  rows: Row[];
  total: number;
  page: number;
  pageSize: number;
}

export type FilterOperator = '=' | '<>' | '<' | '<=' | '>' | '>=' | 'LIKE' | 'ILIKE' | 'IN' | 'IS NULL' | 'IS NOT NULL';

export interface Filter {
  column: string;
  op: FilterOperator;
  value?: unknown;
}

export type PrimaryKey = Record<string, unknown>;
export type Row = Record<string, unknown>;

/**
 * Translated SQL error. The adapter is the ONLY place that sees raw SQLSTATE codes.
 * Designer/Runtime receive `SqlError` and surface `userMessage` directly to the user.
 */
export class SqlError extends Error {
  constructor(
    public readonly userMessage: string,
    public readonly sqlState: string | undefined,
    public readonly cause?: unknown,
  ) {
    super(userMessage);
    this.name = 'SqlError';
  }
}

export interface DatabaseAdapter {
  readonly engine: 'postgres' | 'mysql' | 'oracle' | 'sqlserver';

  testConnection(cfg: ConnectionConfig): Promise<TestConnectionResult>;

  /**
   * Idempotently creates the METADATA table + indexes inside the user's database
   * (in the given schema). Runs the DDL in `src/db/sql/metadata.sql`.
   */
  bootstrapMetadata(cfg: ConnectionConfig): Promise<void>;

  // ── Introspection (Fase 3) ────────────────────────────────────────────────
  listTables(cfg: ConnectionConfig): Promise<TableInfo[]>;
  describeTable(cfg: ConnectionConfig, table: string): Promise<ColumnInfo[]>;
  listForeignKeys(cfg: ConnectionConfig): Promise<FkInfo[]>;

  // ── Runtime CRUD against physical tables (Fase 8-9) ───────────────────────
  select(
    cfg: ConnectionConfig,
    table: string,
    filters: Filter[],
    page: PageRequest,
  ): Promise<PageResult<Row>>;
  selectByPk(cfg: ConnectionConfig, table: string, pk: PrimaryKey): Promise<Row | null>;
  insert(cfg: ConnectionConfig, table: string, data: Row): Promise<Row>;
  update(cfg: ConnectionConfig, table: string, pk: PrimaryKey, data: Row): Promise<Row>;
  delete(cfg: ConnectionConfig, table: string, pk: PrimaryKey): Promise<void>;
}

export class NotImplementedError extends Error {
  constructor(method: string) {
    super(`DatabaseAdapter method not implemented in this phase: ${method}`);
    this.name = 'NotImplementedError';
  }
}
