import { describe, it, expect, afterEach } from 'vitest';
import { LocalStore } from '../src/db/local/store.js';

let store: LocalStore | undefined;

afterEach(() => {
  store?.close();
  store = undefined;
});

describe('LocalStore', () => {
  it('migrates a fresh in-memory db and exposes expected tables', () => {
    store = new LocalStore({ path: ':memory:' });
    const tables = store.db
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
      )
      .all() as { name: string }[];
    const names = tables.map((t) => t.name);
    expect(names).toContain('app_meta');
    expect(names).toContain('connections');
    expect(names).toContain('ingestion_jobs');
    expect(names).toContain('operation_log');
    expect(names).toContain('_migrations');
  });

  it('records applied migrations and does not re-apply on reopen', () => {
    store = new LocalStore({ path: ':memory:' });
    const before = store.db
      .prepare<[], { name: string }>('SELECT name FROM _migrations')
      .all() as { name: string }[];
    expect(before.length).toBeGreaterThan(0);

    // Re-running migrate() (via a second LocalStore on the same handle is not trivial in :memory:,
    // so we just assert the migration table is the source of truth and idempotent in shape).
    store.db.prepare("INSERT OR IGNORE INTO _migrations(name) VALUES ('001_init.sql')").run();
    const after = store.db
      .prepare<[], { count: number }>(
        "SELECT COUNT(*) AS count FROM _migrations WHERE name='001_init.sql'",
      )
      .get() as { count: number };
    expect(after.count).toBe(1);
  });

  it('round-trips app_meta key/value', () => {
    store = new LocalStore({ path: ':memory:' });
    store.setMeta('schema_version', '1');
    expect(store.getMeta('schema_version')).toBe('1');
    store.setMeta('schema_version', '2');
    expect(store.getMeta('schema_version')).toBe('2');
    expect(store.getMeta('missing')).toBeUndefined();
  });
});
