/**
 * Local SQLite store for app-internal state (saved connections, ingestion jobs, audit log).
 * The user-facing METADATA table lives in the user's target database via DatabaseAdapter — NOT here.
 *
 * Migrations are forward-only, identified by filename, applied once and tracked in `app_meta`.
 */
import Database, { type Database as Db } from 'better-sqlite3';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, './migrations');

export interface LocalStoreOptions {
  /** Absolute path to the SQLite file. Use ':memory:' for tests. */
  path: string;
}

export class LocalStore {
  readonly db: Db;

  constructor(opts: LocalStoreOptions) {
    if (opts.path !== ':memory:') {
      mkdirSync(dirname(opts.path), { recursive: true });
    }
    this.db = new Database(opts.path);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    const applied = new Set(
      (this.db.prepare<[], { name: string }>('SELECT name FROM _migrations').all() as { name: string }[]).map(
        (r) => r.name,
      ),
    );

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
      const insert = this.db.prepare('INSERT INTO _migrations(name) VALUES (?)');
      this.db.transaction(() => {
        this.db.exec(sql);
        insert.run(file);
      })();
    }
  }

  getMeta(key: string): string | undefined {
    const row = this.db
      .prepare<[string], { value: string }>('SELECT value FROM app_meta WHERE key = ?')
      .get(key);
    return row?.value;
  }

  setMeta(key: string, value: string): void {
    this.db
      .prepare(
        'INSERT INTO app_meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run(key, value);
  }

  close(): void {
    this.db.close();
  }
}

export const DEFAULT_DB_PATH = resolve(process.cwd(), 'data/mft.sqlite');
