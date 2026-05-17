import type { LocalStore } from '../../db/local/store.js';

export interface ConnectionRow {
  id: number;
  name: string;
  engine: 'postgres';
  host: string;
  port: number;
  database: string;
  schema_name: string;
  username: string;
  password_cipher: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface NewConnectionInput {
  name: string;
  host: string;
  port: number;
  database: string;
  schema_name: string;
  username: string;
  password_cipher: string;
}

export class ConnectionsRepository {
  constructor(private readonly store: LocalStore) {}

  list(): ConnectionRow[] {
    return this.store.db
      .prepare<[], ConnectionRow>('SELECT * FROM connections ORDER BY name')
      .all() as ConnectionRow[];
  }

  findById(id: number): ConnectionRow | undefined {
    return this.store.db
      .prepare<[number], ConnectionRow>('SELECT * FROM connections WHERE id = ?')
      .get(id) as ConnectionRow | undefined;
  }

  findByName(name: string): ConnectionRow | undefined {
    return this.store.db
      .prepare<[string], ConnectionRow>('SELECT * FROM connections WHERE name = ?')
      .get(name) as ConnectionRow | undefined;
  }

  create(input: NewConnectionInput): ConnectionRow {
    const info = this.store.db
      .prepare(
        `INSERT INTO connections (name, engine, host, port, database, schema_name, username, password_cipher)
         VALUES (?, 'postgres', ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.name,
        input.host,
        input.port,
        input.database,
        input.schema_name,
        input.username,
        input.password_cipher,
      );
    return this.findById(Number(info.lastInsertRowid))!;
  }

  update(id: number, input: Partial<NewConnectionInput>): ConnectionRow {
    const existing = this.findById(id);
    if (!existing) throw new Error(`Connection ${id} not found`);
    const merged = { ...existing, ...input };
    this.store.db
      .prepare(
        `UPDATE connections
           SET name = ?, host = ?, port = ?, database = ?, schema_name = ?, username = ?,
               password_cipher = ?, updated_at = datetime('now')
         WHERE id = ?`,
      )
      .run(
        merged.name,
        merged.host,
        merged.port,
        merged.database,
        merged.schema_name,
        merged.username,
        merged.password_cipher,
        id,
      );
    return this.findById(id)!;
  }

  delete(id: number): void {
    this.store.db.prepare('DELETE FROM connections WHERE id = ?').run(id);
  }

  setActive(id: number): void {
    this.store.db.transaction(() => {
      this.store.db.prepare('UPDATE connections SET is_active = 0').run();
      this.store.db.prepare('UPDATE connections SET is_active = 1 WHERE id = ?').run(id);
    })();
  }
}
