/**
 * Integration test for /ingestion/preview using a stub DatabaseAdapter — we don't need
 * a live Postgres to verify the wiring, only that the route resolves the saved connection
 * and aggregates warnings correctly from listTables + describeTable.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { LocalStore } from '../src/db/local/store.js';
import { ConnectionsRepository } from '../src/modules/connections/repository.js';
import { ConnectionsService } from '../src/modules/connections/service.js';
import { connectionsRoutes } from '../src/modules/connections/routes.js';
import { IngestionService } from '../src/modules/ingestion/service.js';
import { ingestionRoutes } from '../src/modules/ingestion/routes.js';
import { randomBytes } from 'node:crypto';
import type {
  DatabaseAdapter,
  TableInfo,
  ColumnInfo,
  FkInfo,
  ConnectionConfig,
  TestConnectionResult,
} from '../src/db/adapter.js';

class StubAdapter implements DatabaseAdapter {
  readonly engine = 'postgres' as const;
  async testConnection(_cfg: ConnectionConfig): Promise<TestConnectionResult> {
    return { ok: true };
  }
  async bootstrapMetadata(): Promise<void> {
    /* no-op */
  }
  async listTables(): Promise<TableInfo[]> {
    return [
      { schema: 'public', name: 'customers', columnCount: 5, hasPrimaryKey: true },
      { schema: 'public', name: 'orders', columnCount: 7, hasPrimaryKey: true },
      {
        schema: 'public',
        name: 'logs',
        columnCount: 3,
        hasPrimaryKey: false,
        omittedReason: 'Tabla sin clave primaria — se omite',
      },
    ];
  }
  async describeTable(_cfg: ConnectionConfig, table: string): Promise<ColumnInfo[]> {
    if (table === 'customers') {
      return [
        {
          name: 'id',
          rawType: 'integer',
          dataType: 'integer',
          isPrimaryKey: true,
          isForeignKey: false,
          notNull: true,
          unique: true,
        },
        {
          name: 'name',
          rawType: 'text',
          dataType: 'string',
          isPrimaryKey: false,
          isForeignKey: false,
          notNull: true,
          unique: false,
        },
      ];
    }
    // orders has an unmapped column → preview should produce a warning
    return [
      {
        name: 'id',
        rawType: 'integer',
        dataType: 'integer',
        isPrimaryKey: true,
        isForeignKey: false,
        notNull: true,
        unique: true,
      },
      {
        name: 'tags',
        rawType: 'tsvector',
        dataType: 'unknown',
        isPrimaryKey: false,
        isForeignKey: false,
        notNull: false,
        unique: false,
      },
    ];
  }
  async listForeignKeys(): Promise<FkInfo[]> {
    return [];
  }
  async select(): Promise<never> {
    throw new Error('not used');
  }
  async insert(): Promise<never> {
    throw new Error('not used');
  }
  async update(): Promise<never> {
    throw new Error('not used');
  }
  async delete(): Promise<never> {
    throw new Error('not used');
  }
}

let app: FastifyInstance;
let store: LocalStore;

beforeEach(async () => {
  store = new LocalStore({ path: ':memory:' });
  const adapter = new StubAdapter();
  const connections = new ConnectionsService(
    new ConnectionsRepository(store),
    adapter,
    randomBytes(32).toString('hex'),
  );
  const ingestion = new IngestionService(connections, adapter);

  app = Fastify();
  await app.register(cors);
  await app.register((scope) => connectionsRoutes(scope, { service: connections }));
  await app.register((scope) => ingestionRoutes(scope, { service: ingestion }));
});

afterEach(async () => {
  await app.close();
  store.close();
});

describe('POST /ingestion/preview', () => {
  it('aggregates tables, omits no-PK, and emits unknown-type warnings', async () => {
    const created = (
      await app.inject({
        method: 'POST',
        url: '/connections',
        payload: {
          name: 'demo',
          host: 'h',
          port: 5432,
          database: 'd',
          schema: 'public',
          username: 'u',
          password: 'p',
        },
      })
    ).json();

    const res = await app.inject({
      method: 'POST',
      url: '/ingestion/preview',
      payload: { connectionId: created.id },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.totalTables).toBe(3);
    expect(body.ingestable).toBe(2);
    expect(body.omitted).toBe(1);

    const orders = body.tables.find((t: { name: string }) => t.name === 'orders');
    expect(orders.warnings.some((w: string) => w.includes('tsvector'))).toBe(true);

    const logs = body.tables.find((t: { name: string }) => t.name === 'logs');
    expect(logs.omitted).toBe(true);
    expect(logs.warnings[0]).toMatch(/sin clave primaria/i);
  });

  it('returns 400 when connectionId is missing', async () => {
    const res = await app.inject({ method: 'POST', url: '/ingestion/preview', payload: {} });
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 when connection does not exist', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/ingestion/preview',
      payload: { connectionId: 9999 },
    });
    expect(res.statusCode).toBe(404);
  });
});
