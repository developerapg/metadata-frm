/**
 * MetadataStore — lee y escribe artefactos en la tabla METADATA del usuario.
 * Conforme a Framework Conceptual v1.1 §4.1: columnas IdObject, ObjectName, ObjectType,
 * ObjectTypeName, Content (JSONB), parent (UUID, ON DELETE RESTRICT auto-referencial).
 *
 * Especifico de Postgres por definición (JSONB, UUID con gen_random_uuid). Si en el futuro
 * se incorpora otro motor, se añade una implementación paralela.
 */
import { Pool } from 'pg';
import type { ConnectionConfig } from './adapter.js';
import { OBJECT_TYPE, OBJECT_TYPE_NAME, type ObjectTypeCode } from '../schemas/index.js';

export interface ArtifactRow {
  IdObject: string;
  ObjectName: string;
  ObjectType: ObjectTypeCode;
  ObjectTypeName: string;
  Content: unknown;
  parent: string | null;
  created_at: string;
  updated_at: string;
}

export interface InsertArtifactInput {
  /** Si se omite, el motor genera un UUID v4 vía gen_random_uuid(). */
  idObject?: string;
  objectType: ObjectTypeCode;
  /** ObjectName técnico (snake_case para Attribute, PascalCase para Entity, etc.). */
  objectName: string;
  parent?: string;
  content: unknown;
}

export class MetadataStore {
  private pool: Pool;
  private schema: string;

  constructor(cfg: ConnectionConfig) {
    this.schema = cfg.schema;
    this.pool = new Pool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
      max: 4,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
    });
  }

  async insertArtifact(input: InsertArtifactInput): Promise<ArtifactRow> {
    const typeName = OBJECT_TYPE_NAME[input.objectType];
    const res = await this.pool.query<ArtifactRow>(
      `INSERT INTO ${this.q('metadata')}
         ("IdObject", "ObjectName", "ObjectType", "ObjectTypeName", "Content", "parent")
       VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5::jsonb, $6)
       RETURNING *`,
      [
        input.idObject ?? null,
        input.objectName,
        input.objectType,
        typeName,
        JSON.stringify(input.content),
        input.parent ?? null,
      ],
    );
    return res.rows[0]!;
  }

  /** Actualiza solo el Content de un artefacto existente. Usado para wire-up post-creación. */
  async updateContent(idObject: string, content: unknown): Promise<void> {
    await this.pool.query(
      `UPDATE ${this.q('metadata')}
          SET "Content" = $2::jsonb, "updated_at" = now()
        WHERE "IdObject" = $1`,
      [idObject, JSON.stringify(content)],
    );
  }

  /** Actualiza Content y ObjectName en un mismo UPDATE. */
  async updateNameAndContent(
    idObject: string,
    objectName: string,
    content: unknown,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE ${this.q('metadata')}
          SET "ObjectName" = $2, "Content" = $3::jsonb, "updated_at" = now()
        WHERE "IdObject" = $1`,
      [idObject, objectName, JSON.stringify(content)],
    );
  }

  async findById(idObject: string): Promise<ArtifactRow | null> {
    const res = await this.pool.query<ArtifactRow>(
      `SELECT * FROM ${this.q('metadata')} WHERE "IdObject" = $1`,
      [idObject],
    );
    return res.rows[0] ?? null;
  }

  async deleteById(idObject: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')} WHERE "IdObject" = $1`,
      [idObject],
    );
  }

  async findByType(objectType: ObjectTypeCode): Promise<ArtifactRow[]> {
    const res = await this.pool.query<ArtifactRow>(
      `SELECT * FROM ${this.q('metadata')} WHERE "ObjectType" = $1 ORDER BY "ObjectName"`,
      [objectType],
    );
    return res.rows;
  }

  /**
   * Cuenta hijos por ObjectType, agrupado por parent. Útil para hidratar resúmenes
   * (ej. cuántos FormDefinitions tiene cada Entity) sin traer todo el árbol.
   */
  async countChildrenByTypeForParents(
    parents: string[],
    objectType: ObjectTypeCode,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (parents.length === 0) return counts;
    const res = await this.pool.query<{ parent: string; n: string }>(
      `SELECT "parent", COUNT(*)::text AS n
         FROM ${this.q('metadata')}
        WHERE "ObjectType" = $1 AND "parent" = ANY($2::uuid[])
        GROUP BY "parent"`,
      [objectType, parents],
    );
    for (const row of res.rows) {
      counts.set(row.parent, Number(row.n));
    }
    return counts;
  }

  async findChildren(parent: string): Promise<ArtifactRow[]> {
    const res = await this.pool.query<ArtifactRow>(
      `SELECT * FROM ${this.q('metadata')} WHERE "parent" = $1 ORDER BY "ObjectName"`,
      [parent],
    );
    return res.rows;
  }

  /**
   * Localiza el rootProject que corresponde a una conexión, buscando por la combinación
   * host+database+schema dentro de Content. Permite detectar re-ingestas.
   *
   * Nota: las propiedades de conexión NO son parte de la firma rootProject normativa
   * (Framework §5.1 define {description, version, tags}). Se buscan en `Content.source`
   * que es una extensión propia de la tool — fuera de la firma pero válida por
   * additionalProperties; queda en el Content para correlación operativa.
   *
   * Implementación: el rootProject se identifica por su ObjectName, que tiene la
   * convención `<database>__<schema>` (único en la BD del usuario por construcción).
   */
  async findRootProjectByConnection(database: string, schema: string): Promise<ArtifactRow | null> {
    const objectName = rootProjectObjectName(database, schema);
    const res = await this.pool.query<ArtifactRow>(
      `SELECT * FROM ${this.q('metadata')}
        WHERE "ObjectType" = $1 AND "ObjectName" = $2
        LIMIT 1`,
      [OBJECT_TYPE.rootProject, objectName],
    );
    return res.rows[0] ?? null;
  }

  /**
   * Cuenta FormDefinitions colgando de las Entities de un rootProject. Bloqueante
   * para wipe & reload: si > 0, la re-ingesta se rechaza con 409 (FR-SI-14).
   */
  async countFormsUnderProject(rootProjectId: string): Promise<number> {
    const res = await this.pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n
         FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.FormDefinition}
          AND "parent" IN (
            SELECT "IdObject" FROM ${this.q('metadata')}
             WHERE "ObjectType" = ${OBJECT_TYPE.Entity} AND "parent" = $1
          )`,
      [rootProjectId],
    );
    return Number(res.rows[0]?.n ?? 0);
  }

  /**
   * Wipe & reload (FR-SI-14): elimina Entities/Attributes bajo un rootProject.
   * Política actual: bloquea si hay FormDefinitions colgando — el caller debe verificar
   * primero con countFormsUnderProject() y devolver 409 al cliente. La razón es que
   * tras recrear Entities con nuevos UUIDs, los FormDefinitions huérfanos quedarían
   * apuntando a IDs viejos y violarían referentialIntegrity de Attribute.
   */
  async wipeProjectArtifacts(rootProjectId: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.attribute}
          AND "parent" IN (
            SELECT "IdObject" FROM ${this.q('metadata')}
             WHERE "ObjectType" = ${OBJECT_TYPE.Entity} AND "parent" = $1
          )`,
      [rootProjectId],
    );
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.Entity} AND "parent" = $1`,
      [rootProjectId],
    );
  }

  /**
   * Lista las Entities hijas de un rootProject devolviendo {id, source}, donde
   * source es Content.source (nombre de la tabla física). Habilita el mapeo
   * tableName → entityId necesario para re-ingesta selectiva (FR-SI-14 v2).
   */
  async findEntitiesByProject(
    rootProjectId: string,
  ): Promise<Array<{ id: string; source: string; content: unknown }>> {
    const res = await this.pool.query<{ IdObject: string; Content: unknown }>(
      `SELECT "IdObject", "Content"
         FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.Entity} AND "parent" = $1`,
      [rootProjectId],
    );
    return res.rows.map((r) => {
      const c = (r.Content ?? {}) as { source?: string };
      return { id: r.IdObject, source: c.source ?? '', content: r.Content };
    });
  }

  /**
   * Cuenta FormDefinitions agrupados por Entity padre. Bloqueante selectivo
   * para re-ingesta de entidades específicas (FR-SI-14 v2): si alguna entidad
   * a re-ingestar tiene forms > 0, el caller debe rechazar con 409.
   */
  async countFormsByEntities(entityIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (entityIds.length === 0) return counts;
    const res = await this.pool.query<{ parent: string; n: string }>(
      `SELECT "parent", COUNT(*)::text AS n
         FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.FormDefinition}
          AND "parent" = ANY($1::uuid[])
        GROUP BY "parent"`,
      [entityIds],
    );
    for (const row of res.rows) counts.set(row.parent, Number(row.n));
    return counts;
  }

  /**
   * Borra un subconjunto de Entities (y sus Attributes hijos). Generaliza
   * wipeProjectArtifacts para re-ingesta selectiva: el caller verifica antes
   * que ninguna entidad de la lista tenga FormDefinitions.
   */
  async wipeEntities(entityIds: string[]): Promise<void> {
    if (entityIds.length === 0) return;
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.attribute}
          AND "parent" = ANY($1::uuid[])`,
      [entityIds],
    );
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')}
        WHERE "ObjectType" = ${OBJECT_TYPE.Entity}
          AND "IdObject" = ANY($1::uuid[])`,
      [entityIds],
    );
  }

  /** Borra el rootProject entero. Solo válido si no hay FormDefinitions colgando. */
  async deleteRootProject(rootProjectId: string): Promise<void> {
    await this.wipeProjectArtifacts(rootProjectId);
    await this.pool.query(
      `DELETE FROM ${this.q('metadata')} WHERE "IdObject" = $1`,
      [rootProjectId],
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private q(name: string): string {
    return `"${this.schema}"."${name}"`;
  }
}

/** Convención de nombre canónico para rootProject — único por (database, schema). */
export function rootProjectObjectName(database: string, schema: string): string {
  return `${database}__${schema}`;
}

export { OBJECT_TYPE };
