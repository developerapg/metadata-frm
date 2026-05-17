/**
 * Tests del executor de ingesta usando un adapter stub.
 * MetadataStore se mockea con un colector en memoria (no requiere Postgres real).
 * Alineado a Framework Conceptual v1.1 §4.2 (ObjectType 1/5/6) y §5 (firmas JSON).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { IngestionJob, runIngestion } from '../src/modules/ingestion/executor.js';
import type {
  DatabaseAdapter,
  ConnectionConfig,
  TableInfo,
  ColumnInfo,
  FkInfo,
  TestConnectionResult,
  PageResult,
  Row,
} from '../src/db/adapter.js';

// ── Stub adapter ──────────────────────────────────────────────────────────────

class StubAdapter implements DatabaseAdapter {
  readonly engine = 'postgres' as const;
  bootstrapped = false;
  tables: TableInfo[] = [
    { schema: 'public', name: 'customers', columnCount: 2, hasPrimaryKey: true },
    { schema: 'public', name: 'orders', columnCount: 3, hasPrimaryKey: true },
    { schema: 'public', name: 'logs', columnCount: 2, hasPrimaryKey: false, omittedReason: 'Sin PK' },
  ];
  columns: Record<string, ColumnInfo[]> = {
    customers: [
      { name: 'id', rawType: 'integer', dataType: 'integer', isPrimaryKey: true, isForeignKey: false, notNull: true, unique: true },
      { name: 'email', rawType: 'text', dataType: 'string', isPrimaryKey: false, isForeignKey: false, notNull: true, unique: true },
    ],
    orders: [
      { name: 'id', rawType: 'integer', dataType: 'integer', isPrimaryKey: true, isForeignKey: false, notNull: true, unique: true },
      { name: 'customer_id', rawType: 'integer', dataType: 'integer', isPrimaryKey: false, isForeignKey: true, notNull: true, unique: false },
      { name: 'tags', rawType: 'tsvector', dataType: 'unknown', isPrimaryKey: false, isForeignKey: false, notNull: false, unique: false },
    ],
  };
  fks: FkInfo[] = [
    { constraintName: 'fk_orders_customer', fromSchema: 'public', fromTable: 'orders', fromColumns: ['customer_id'], toSchema: 'public', toTable: 'customers', toColumns: ['id'] },
  ];

  async testConnection(_cfg: ConnectionConfig): Promise<TestConnectionResult> { return { ok: true }; }
  async bootstrapMetadata(): Promise<void> { this.bootstrapped = true; }
  async listTables(): Promise<TableInfo[]> { return this.tables; }
  async describeTable(_cfg: ConnectionConfig, table: string): Promise<ColumnInfo[]> { return this.columns[table] ?? []; }
  async listForeignKeys(): Promise<FkInfo[]> { return this.fks; }
  async select(): Promise<PageResult<Row>> { throw new Error('N/A'); }
  async insert(): Promise<Row> { throw new Error('N/A'); }
  async update(): Promise<Row> { throw new Error('N/A'); }
  async delete(): Promise<void> { throw new Error('N/A'); }
}

// ── Stub MetadataStore (mock antes de importar ejecutor implícito) ────────────

interface InsertedArtifact {
  idObject: string;
  objectType: number;
  objectName: string;
  parent?: string;
  content: unknown;
}

const insertedArtifacts: InsertedArtifact[] = [];

vi.mock('../src/db/metadata-store.js', () => {
  const OBJECT_TYPE = { rootProject: 1, Entity: 5, attribute: 6, FormDefinition: 10, FormField: 11 };
  class MetadataStore {
    constructor() {}
    async insertArtifact(input: { objectType: number; objectName: string; parent?: string; content: unknown; idObject?: string }) {
      const idObject = input.idObject ?? randomUUID();
      const stored: InsertedArtifact = {
        idObject,
        objectType: input.objectType,
        objectName: input.objectName,
        ...(input.parent !== undefined ? { parent: input.parent } : {}),
        content: input.content,
      };
      insertedArtifacts.push(stored);
      return {
        IdObject: idObject,
        ObjectName: input.objectName,
        ObjectType: input.objectType,
        ObjectTypeName: '',
        Content: input.content,
        parent: input.parent ?? null,
        created_at: '',
        updated_at: '',
      };
    }
    async updateContent(idObject: string, content: unknown) {
      const found = insertedArtifacts.find((a) => a.idObject === idObject);
      if (found) found.content = content;
    }
    async findRootProjectByConnection() { return null; }
    async wipeProjectArtifacts() {}
    async findChildren() { return []; }
    async findByType() { return []; }
    async close() {}
  }
  function rootProjectObjectName(database: string, schema: string) {
    return `${database}__${schema}`;
  }
  return { MetadataStore, OBJECT_TYPE, rootProjectObjectName };
});

// ── Tests ─────────────────────────────────────────────────────────────────────

const cfg: ConnectionConfig = { host: 'h', port: 5432, database: 'd', user: 'u', password: 'p', schema: 'public' };

beforeEach(() => { insertedArtifacts.length = 0; });

describe('runIngestion executor', () => {
  it('bootstrapea, inserta rootProject + entities + attributes (catálogo §4.2)', async () => {
    const adapter = new StubAdapter();
    const job = new IngestionJob('test-1');
    const summary = await runIngestion(job, cfg, null, adapter);

    expect(adapter.bootstrapped).toBe(true);
    expect(summary.entitiesCreated).toBe(2); // customers + orders (logs sin PK omitida)
    // tsvector en orders se OMITE (FR-SI-07) → 2 attrs en customers + 2 attrs útiles en orders = 4
    expect(summary.attributesCreated).toBe(4);
    expect(summary.relationsDetected).toBe(1);
    expect(insertedArtifacts[0].objectType).toBe(1); // rootProject
    expect(insertedArtifacts.filter((a) => a.objectType === 5).length).toBe(2); // Entities (código 5)
    expect(insertedArtifacts.filter((a) => a.objectType === 6).length).toBe(4); // Attributes (código 6)
  });

  it('rootProject Content respeta firma §5.1: {description, version, tags?}', async () => {
    await runIngestion(new IngestionJob('test-rp'), cfg, null, new StubAdapter());
    const rp = insertedArtifacts.find((a) => a.objectType === 1)!;
    const content = rp.content as { description?: string; version: number };
    expect(content.version).toBe(1);
    expect(typeof content.description).toBe('string');
  });

  it('Entity Content lleva name (PascalCase) y source (snake_case)', async () => {
    await runIngestion(new IngestionJob('test-ent'), cfg, null, new StubAdapter());
    const customers = insertedArtifacts.find((a) => a.objectType === 5 && a.objectName === 'Customers');
    expect(customers).toBeDefined();
    const c = customers!.content as { name: string; source: string; attributes?: string[] };
    expect(c.name).toBe('Customers');
    expect(c.source).toBe('customers');
    expect(c.attributes?.length).toBe(2); // id + email
  });

  it('Attribute Content tiene separación negocio/metadata (§5.3)', async () => {
    await runIngestion(new IngestionJob('test-attr'), cfg, null, new StubAdapter());
    const fk = insertedArtifacts.find(
      (a) => a.objectType === 6 && a.objectName === 'customer_id',
    );
    expect(fk).toBeDefined();
    const c = fk!.content as {
      name: string;
      dataType: string;
      metadata: { source: string; isForeignKey: boolean; foreignKeyRef?: string };
    };
    expect(c.dataType).toBe('integer');
    expect(c.metadata.source).toBe('customer_id');
    expect(c.metadata.isForeignKey).toBe(true);
    expect(c.metadata.foreignKeyRef).toMatch(/^rel_/);
  });

  it('emite warn por tablas sin PK', async () => {
    const job = new IngestionJob('test-warn');
    const warns: string[] = [];
    job.on('log', (e: { level: string; message: string }) => { if (e.level === 'warn') warns.push(e.message); });
    await runIngestion(job, cfg, null, new StubAdapter());
    expect(warns.some((w) => w.includes('logs'))).toBe(true);
  });

  it('omite columnas con tipo no mapeado (FR-SI-07): tsvector en orders', async () => {
    const job = new IngestionJob('test-unknown');
    const warns: string[] = [];
    job.on('log', (e: { level: string; message: string }) => { if (e.level === 'warn') warns.push(e.message); });
    await runIngestion(job, cfg, null, new StubAdapter());
    expect(warns.some((w) => w.includes('tsvector'))).toBe(true);
    const tagsAttr = insertedArtifacts.find((a) => a.objectType === 6 && a.objectName === 'tags');
    expect(tagsAttr).toBeUndefined();
  });

  it('respeta filtro selectedTables', async () => {
    const summary = await runIngestion(
      new IngestionJob('test-sel'),
      cfg,
      ['customers'],
      new StubAdapter(),
    );
    expect(summary.entitiesCreated).toBe(1);
    expect(summary.attributesCreated).toBe(2);
  });

  it('emite evento done con summary', async () => {
    const job = new IngestionJob('test-done');
    let doneSummary: unknown;
    job.on('done', (s: unknown) => { doneSummary = s; });
    await runIngestion(job, cfg, null, new StubAdapter());
    expect((doneSummary as { entitiesCreated: number }).entitiesCreated).toBe(2);
  });
});
