/**
 * PostgreSQL implementation of DatabaseAdapter.
 *
 * INVARIANT: This is the ONLY file in the codebase that imports `pg`. Designer and Runtime
 * code must depend on the DatabaseAdapter interface, never on `pg` directly.
 *
 * Fase 1 → testConnection + bootstrapMetadata.
 * Fase 3 → listTables + describeTable + listForeignKeys (this file).
 * Fase 8-9 → select/insert/update/delete (still NotImplemented).
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool, type PoolConfig } from 'pg';
import {
  type DatabaseAdapter,
  type ConnectionConfig,
  type TestConnectionResult,
  type TableInfo,
  type ColumnInfo,
  type FkInfo,
  type PageRequest,
  type PageResult,
  type Filter,
  type PrimaryKey,
  type Row,
  SqlError,
} from '../adapter.js';
import { mapPgType } from './typeMap.js';
import { translateSqlError } from '../../errors/sql-translator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const METADATA_SQL_PATH = resolve(__dirname, '../sql/metadata.sql');

const SYSTEM_SCHEMAS_LIKE = ['pg_%', 'information_schema'];

function poolConfig(cfg: ConnectionConfig): PoolConfig {
  return {
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
    max: 4,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 8_000,
  };
}

async function withPool<T>(cfg: ConnectionConfig, fn: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool(poolConfig(cfg));
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

export class PgAdapter implements DatabaseAdapter {
  readonly engine = 'postgres' as const;

  async testConnection(cfg: ConnectionConfig): Promise<TestConnectionResult> {
    try {
      return await withPool(cfg, async (pool) => {
        const r = await pool.query<{ v: string }>('select version() as v');
        return { ok: true, serverVersion: r.rows[0]?.v };
      });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async bootstrapMetadata(cfg: ConnectionConfig): Promise<void> {
    const ddl = readFileSync(METADATA_SQL_PATH, 'utf8');
    await withPool(cfg, async (pool) => {
      const client = await pool.connect();
      try {
        await client.query(`SET search_path TO ${quoteIdent(cfg.schema)}, public`);
        await client.query(ddl);
      } finally {
        client.release();
      }
    });
  }

  // ── Fase 3 — introspection ─────────────────────────────────────────────────

  async listTables(cfg: ConnectionConfig): Promise<TableInfo[]> {
    return withPool(cfg, async (pool) => {
      // Tables + counts + presence of PK in one round trip.
      const sql = `
        WITH t AS (
          SELECT c.oid, n.nspname AS schema_name, c.relname AS table_name
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE c.relkind = 'r'
            AND n.nspname = $1
            AND n.nspname NOT LIKE ALL ($2::text[])
        )
        SELECT
          t.schema_name,
          t.table_name,
          (SELECT count(*)
             FROM pg_attribute a
             WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped) AS column_count,
          EXISTS (
            SELECT 1 FROM pg_constraint con
            WHERE con.conrelid = t.oid AND con.contype = 'p'
          ) AS has_pk
        FROM t
        ORDER BY t.table_name
      `;
      const r = await pool.query<{
        schema_name: string;
        table_name: string;
        column_count: string;
        has_pk: boolean;
      }>(sql, [cfg.schema, SYSTEM_SCHEMAS_LIKE]);

      return r.rows.map((row): TableInfo => {
        const hasPk = row.has_pk === true;
        return {
          schema: row.schema_name,
          name: row.table_name,
          columnCount: Number(row.column_count),
          hasPrimaryKey: hasPk,
          omittedReason: hasPk ? undefined : 'Tabla sin clave primaria — se omite',
        };
      });
    });
  }

  async describeTable(cfg: ConnectionConfig, table: string): Promise<ColumnInfo[]> {
    return withPool(cfg, async (pool) => {
      // Columns + type + null/default. PK / unique / FK flags resolved separately.
      const sql = `
        SELECT
          column_name,
          data_type,
          udt_name,
          is_nullable,
          character_maximum_length,
          numeric_precision,
          numeric_scale,
          column_default,
          ordinal_position
        FROM information_schema.columns
        WHERE table_schema = $1 AND table_name = $2
        ORDER BY ordinal_position
      `;
      const cols = await pool.query<{
        column_name: string;
        data_type: string;
        udt_name: string;
        is_nullable: 'YES' | 'NO';
        character_maximum_length: number | null;
        numeric_precision: number | null;
        numeric_scale: number | null;
        column_default: string | null;
      }>(sql, [cfg.schema, table]);

      // PK columns
      const pk = await pool.query<{ column_name: string }>(
        `SELECT a.attname AS column_name
         FROM pg_constraint con
         JOIN pg_class c ON c.oid = con.conrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
         JOIN unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.attnum
         WHERE n.nspname = $1 AND c.relname = $2 AND con.contype = 'p'
         ORDER BY k.ord`,
        [cfg.schema, table],
      );
      const pkSet = new Set(pk.rows.map((r) => r.column_name));

      // Unique single-column constraints (compound uniques are not flagged per column)
      const uq = await pool.query<{ column_name: string }>(
        `SELECT a.attname AS column_name
         FROM pg_constraint con
         JOIN pg_class c ON c.oid = con.conrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(con.conkey)
         WHERE n.nspname = $1 AND c.relname = $2
           AND con.contype = 'u'
           AND array_length(con.conkey, 1) = 1`,
        [cfg.schema, table],
      );
      const uqSet = new Set(uq.rows.map((r) => r.column_name));

      // FK columns (single-column FKs flagged per column; compound FKs still marked on each member)
      const fk = await pool.query<{ column_name: string }>(
        `SELECT a.attname AS column_name
         FROM pg_constraint con
         JOIN pg_class c ON c.oid = con.conrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(con.conkey)
         WHERE n.nspname = $1 AND c.relname = $2 AND con.contype = 'f'`,
        [cfg.schema, table],
      );
      const fkSet = new Set(fk.rows.map((r) => r.column_name));

      return cols.rows.map((c): ColumnInfo => {
        // Prefer the canonical type name from information_schema; fall back to udt_name for
        // domain types and user-defined types.
        const raw = c.data_type === 'USER-DEFINED' || c.data_type === 'ARRAY' ? c.udt_name : c.data_type;
        return {
          name: c.column_name,
          rawType: raw,
          dataType: mapPgType(raw),
          isPrimaryKey: pkSet.has(c.column_name),
          isForeignKey: fkSet.has(c.column_name),
          notNull: c.is_nullable === 'NO',
          unique: pkSet.has(c.column_name) || uqSet.has(c.column_name),
          maxLength: c.character_maximum_length ?? undefined,
          precision: c.numeric_precision ?? undefined,
          scale: c.numeric_scale ?? undefined,
          defaultExpression: c.column_default ?? undefined,
        };
      });
    });
  }

  async listForeignKeys(cfg: ConnectionConfig): Promise<FkInfo[]> {
    return withPool(cfg, async (pool) => {
      // Compose FK rows by aggregating attribute names in column order (conkey/confkey arrays).
      const sql = `
        SELECT
          con.conname           AS constraint_name,
          ns.nspname            AS from_schema,
          cl.relname            AS from_table,
          fns.nspname           AS to_schema,
          fcl.relname           AS to_table,
          ARRAY(
            SELECT a.attname FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
            JOIN pg_attribute a ON a.attrelid = cl.oid AND a.attnum = k.attnum
            ORDER BY k.ord
          ) AS from_columns,
          ARRAY(
            SELECT a.attname FROM unnest(con.confkey) WITH ORDINALITY AS k(attnum, ord)
            JOIN pg_attribute a ON a.attrelid = fcl.oid AND a.attnum = k.attnum
            ORDER BY k.ord
          ) AS to_columns
        FROM pg_constraint con
        JOIN pg_class      cl  ON cl.oid  = con.conrelid
        JOIN pg_namespace  ns  ON ns.oid  = cl.relnamespace
        JOIN pg_class      fcl ON fcl.oid = con.confrelid
        JOIN pg_namespace  fns ON fns.oid = fcl.relnamespace
        WHERE con.contype = 'f'
          AND ns.nspname = $1
        ORDER BY ns.nspname, cl.relname, con.conname
      `;
      const r = await pool.query<{
        constraint_name: string;
        from_schema: string;
        from_table: string;
        to_schema: string;
        to_table: string;
        from_columns: string[];
        to_columns: string[];
      }>(sql, [cfg.schema]);

      return r.rows.map(
        (row): FkInfo => ({
          constraintName: row.constraint_name,
          fromSchema: row.from_schema,
          fromTable: row.from_table,
          fromColumns: row.from_columns,
          toSchema: row.to_schema,
          toTable: row.to_table,
          toColumns: row.to_columns,
        }),
      );
    });
  }

  // ── Fase 8 — runtime SELECT ───────────────────────────────────────────────
  async select(
    cfg: ConnectionConfig,
    table: string,
    filters: Filter[],
    page: PageRequest,
  ): Promise<PageResult<Row>> {
    return withPool(cfg, async (pool) => {
      try {
        const { whereSql, params } = buildWhere(filters);
        const qIdent = `${quoteIdent(cfg.schema)}.${quoteIdent(table)}`;

        const pageSize = Math.max(1, Math.min(200, page.pageSize | 0));
        const pageNum = Math.max(1, page.page | 0);
        const offset = (pageNum - 1) * pageSize;

        const countRes = await pool.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n FROM ${qIdent} ${whereSql}`,
          params,
        );
        const total = Number(countRes.rows[0]?.n ?? 0);

        const dataRes = await pool.query<Row>(
          `SELECT * FROM ${qIdent} ${whereSql}
             ORDER BY 1
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, pageSize, offset],
        );

        return { rows: dataRes.rows, total, page: pageNum, pageSize };
      } catch (err) {
        throw translateSqlError(err);
      }
    });
  }
  // ── Fase 9 — runtime CRUD ──────────────────────────────────────────────────
  async selectByPk(
    cfg: ConnectionConfig,
    table: string,
    pk: PrimaryKey,
  ): Promise<Row | null> {
    return withPool(cfg, async (pool) => {
      try {
        const qIdent = `${quoteIdent(cfg.schema)}.${quoteIdent(table)}`;
        const { whereSql, params } = buildPkWhere(pk);
        const r = await pool.query<Row>(
          `SELECT * FROM ${qIdent} ${whereSql} LIMIT 1`,
          params,
        );
        return r.rows[0] ?? null;
      } catch (err) {
        throw translateSqlError(err);
      }
    });
  }

  async insert(cfg: ConnectionConfig, table: string, data: Row): Promise<Row> {
    return withPool(cfg, async (pool) => {
      try {
        const qIdent = `${quoteIdent(cfg.schema)}.${quoteIdent(table)}`;
        const cols = Object.keys(data);
        if (cols.length === 0) {
          throw new Error('INSERT sin columnas no es válido.');
        }
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
        const colList = cols.map(quoteIdent).join(', ');
        const params = cols.map((c) => data[c]);
        const r = await pool.query<Row>(
          `INSERT INTO ${qIdent} (${colList}) VALUES (${placeholders}) RETURNING *`,
          params,
        );
        return r.rows[0]!;
      } catch (err) {
        throw translateSqlError(err);
      }
    });
  }

  async update(
    cfg: ConnectionConfig,
    table: string,
    pk: PrimaryKey,
    data: Row,
  ): Promise<Row> {
    return withPool(cfg, async (pool) => {
      try {
        const qIdent = `${quoteIdent(cfg.schema)}.${quoteIdent(table)}`;
        const cols = Object.keys(data);
        if (cols.length === 0) {
          throw new Error('UPDATE sin columnas no es válido.');
        }
        const setParts: string[] = [];
        const params: unknown[] = [];
        for (const c of cols) {
          params.push(data[c]);
          setParts.push(`${quoteIdent(c)} = $${params.length}`);
        }
        const { whereSql, params: pkParams } = buildPkWhere(pk, params.length);
        const r = await pool.query<Row>(
          `UPDATE ${qIdent} SET ${setParts.join(', ')} ${whereSql} RETURNING *`,
          [...params, ...pkParams],
        );
        if (r.rowCount === 0) {
          throw new SqlError(
            'Registro no encontrado para actualizar (puede haber sido eliminado).',
            undefined,
          );
        }
        return r.rows[0]!;
      } catch (err) {
        if (err instanceof SqlError) throw err;
        throw translateSqlError(err);
      }
    });
  }

  async delete(cfg: ConnectionConfig, table: string, pk: PrimaryKey): Promise<void> {
    await withPool(cfg, async (pool) => {
      try {
        const qIdent = `${quoteIdent(cfg.schema)}.${quoteIdent(table)}`;
        const { whereSql, params } = buildPkWhere(pk);
        const r = await pool.query(`DELETE FROM ${qIdent} ${whereSql}`, params);
        if (r.rowCount === 0) {
          throw new SqlError(
            'Registro no encontrado para eliminar (puede haber sido eliminado).',
            undefined,
          );
        }
      } catch (err) {
        if (err instanceof SqlError) throw err;
        throw translateSqlError(err);
      }
    });
  }
}

/** Defensive identifier quoting — schema/table names come from user input. */
function quoteIdent(ident: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident)) {
    throw new Error(`Invalid identifier: ${ident}`);
  }
  return `"${ident}"`;
}

const ALLOWED_OPS = new Set([
  '=', '<>', '<', '<=', '>', '>=',
  'LIKE', 'ILIKE', 'IN', 'IS NULL', 'IS NOT NULL',
]);

/**
 * Construye un WHERE parametrizado a partir de la lista de filtros.
 * - Columnas validadas con `quoteIdent` (whitelist regex)
 * - Operadores validados contra `ALLOWED_OPS`
 * - Valores siempre van como parámetros ($1, $2, ...), nunca interpolados
 */
function buildWhere(filters: Filter[]): { whereSql: string; params: unknown[] } {
  if (!filters || filters.length === 0) return { whereSql: '', params: [] };

  const clauses: string[] = [];
  const params: unknown[] = [];

  for (const f of filters) {
    if (!ALLOWED_OPS.has(f.op)) {
      throw new Error(`Operador no permitido: ${f.op}`);
    }
    const col = quoteIdent(f.column);

    if (f.op === 'IS NULL' || f.op === 'IS NOT NULL') {
      clauses.push(`${col} ${f.op}`);
      continue;
    }

    if (f.op === 'IN') {
      if (!Array.isArray(f.value) || f.value.length === 0) {
        throw new Error(`Operador IN requiere un array no vacío en la columna ${f.column}`);
      }
      const placeholders: string[] = [];
      for (const v of f.value) {
        params.push(v);
        placeholders.push(`$${params.length}`);
      }
      clauses.push(`${col} IN (${placeholders.join(', ')})`);
      continue;
    }

    params.push(f.value);
    clauses.push(`${col} ${f.op} $${params.length}`);
  }

  return { whereSql: `WHERE ${clauses.join(' AND ')}`, params };
}

/**
 * WHERE para PK compuesta. `startIdx` permite encadenar con un SET previo (offset
 * de placeholders ya consumidos en el UPDATE).
 */
function buildPkWhere(pk: PrimaryKey, startIdx = 0): { whereSql: string; params: unknown[] } {
  const cols = Object.keys(pk);
  if (cols.length === 0) {
    throw new Error('PK vacía — no se puede construir WHERE.');
  }
  const params: unknown[] = [];
  const clauses: string[] = [];
  for (const c of cols) {
    params.push(pk[c]);
    clauses.push(`${quoteIdent(c)} = $${startIdx + params.length}`);
  }
  return { whereSql: `WHERE ${clauses.join(' AND ')}`, params };
}
