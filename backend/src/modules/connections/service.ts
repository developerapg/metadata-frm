import type { DatabaseAdapter, ConnectionConfig, TestConnectionResult } from '../../db/adapter.js';
import { encryptPassword, decryptPassword } from './crypto.js';
import { ConnectionsRepository, type ConnectionRow } from './repository.js';

/** What the UI sees — passwords are NEVER returned. */
export interface ConnectionDto {
  id: number;
  name: string;
  engine: 'postgres';
  host: string;
  port: number;
  database: string;
  schema: string;
  username: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionInputDto {
  name: string;
  host: string;
  port: number;
  database: string;
  schema: string;
  username: string;
  /** Plain password. Required on create; optional on update (omit to keep existing). */
  password?: string;
}

export class ConnectionsService {
  constructor(
    private readonly repo: ConnectionsRepository,
    private readonly adapter: DatabaseAdapter,
    private readonly secretKey: string,
  ) {}

  list(): ConnectionDto[] {
    return this.repo.list().map(toDto);
  }

  get(id: number): ConnectionDto | undefined {
    const row = this.repo.findById(id);
    return row ? toDto(row) : undefined;
  }

  create(input: ConnectionInputDto): ConnectionDto {
    if (!input.password) throw new HttpError(400, 'password requerido al crear');
    if (this.repo.findByName(input.name)) {
      throw new HttpError(409, `Ya existe una conexión con el nombre "${input.name}"`);
    }
    const row = this.repo.create({
      name: input.name,
      host: input.host,
      port: input.port,
      database: input.database,
      schema_name: input.schema,
      username: input.username,
      password_cipher: encryptPassword(input.password, this.secretKey),
    });
    return toDto(row);
  }

  update(id: number, input: ConnectionInputDto): ConnectionDto {
    const existing = this.repo.findById(id);
    if (!existing) throw new HttpError(404, 'Conexión no encontrada');
    if (input.name !== existing.name && this.repo.findByName(input.name)) {
      throw new HttpError(409, `Ya existe una conexión con el nombre "${input.name}"`);
    }
    const row = this.repo.update(id, {
      name: input.name,
      host: input.host,
      port: input.port,
      database: input.database,
      schema_name: input.schema,
      username: input.username,
      password_cipher: input.password
        ? encryptPassword(input.password, this.secretKey)
        : existing.password_cipher,
    });
    return toDto(row);
  }

  delete(id: number): void {
    const existing = this.repo.findById(id);
    if (!existing) throw new HttpError(404, 'Conexión no encontrada');
    this.repo.delete(id);
  }

  setActive(id: number): ConnectionDto {
    const existing = this.repo.findById(id);
    if (!existing) throw new HttpError(404, 'Conexión no encontrada');
    this.repo.setActive(id);
    return toDto(this.repo.findById(id)!);
  }

  /** Test a saved connection (id provided) or an ad-hoc one (full payload). */
  async test(input: TestInput): Promise<TestConnectionResult> {
    const cfg = await this.resolveConfig(input);
    return this.adapter.testConnection(cfg);
  }

  /** Resolve a ConnectionConfig from either a saved id or an ad-hoc payload. */
  async resolveConfig(input: TestInput): Promise<ConnectionConfig> {
    if ('id' in input) {
      const row = this.repo.findById(input.id);
      if (!row) throw new HttpError(404, 'Conexión no encontrada');
      return {
        host: row.host,
        port: row.port,
        database: row.database,
        schema: row.schema_name,
        user: row.username,
        password: decryptPassword(row.password_cipher, this.secretKey),
      };
    }
    return {
      host: input.host,
      port: input.port,
      database: input.database,
      schema: input.schema,
      user: input.username,
      password: input.password,
    };
  }
}

export type TestInput =
  | { id: number }
  | {
      host: string;
      port: number;
      database: string;
      schema: string;
      username: string;
      password: string;
    };

function toDto(row: ConnectionRow): ConnectionDto {
  return {
    id: row.id,
    name: row.name,
    engine: row.engine,
    host: row.host,
    port: row.port,
    database: row.database,
    schema: row.schema_name,
    username: row.username,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}
