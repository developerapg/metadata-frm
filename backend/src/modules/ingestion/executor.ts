/**
 * Ingestion executor — pipeline alineado con Framework Conceptual v1.1 y SRS §2.1.
 *
 *   1. bootstrapMetadata (CREATE TABLE IF NOT EXISTS metadata + índices)
 *   2. Detectar rootProject existente para (database, schema). Si existe → wipe & reload
 *      (FR-SI-14), preservando FormDefinitions/FormFields para Fase 6+.
 *   3. listTables → omitir tablas sin PK (FR-SI-08).
 *   4. Crear/actualizar rootProject (Content: {description, version, tags} — Framework §5.1).
 *   5. Por tabla: crear Entity (UUID), describir columnas, omitir tipos no mapeados (FR-SI-07).
 *   6. Crear Attributes (con metadata.foreignKeyRef apuntando al id libre de la Relation).
 *   7. Segunda pasada: completar Entity.Content.attributes[] (UUIDs) y resolver
 *      Relations[].relatedEntity/relatedAttribute a UUIDs.
 *
 * Progreso vía EventEmitter para que la ruta SSE lo reenvíe en vivo.
 */
import { EventEmitter } from 'node:events';
import type { DatabaseAdapter, ConnectionConfig, ColumnInfo, FkInfo } from '../../db/adapter.js';
import {
  MetadataStore,
  rootProjectObjectName,
  type ArtifactRow,
} from '../../db/metadata-store.js';
import {
  OBJECT_TYPE,
  validateArtifact,
  type RootProjectContent,
  type EntityContent,
  type AttributeContent,
  type AttributeConstraints,
  type Relation,
  type Cardinality,
  type LogicalDataType,
} from '../../schemas/index.js';

export type LogLevel = 'info' | 'warn' | 'error' | 'done';

export interface LogEntry {
  level: LogLevel;
  message: string;
  ts: string;
}

export interface IngestSummary {
  entitiesCreated: number;
  attributesCreated: number;
  relationsDetected: number;
  warnings: string[];
}

/** Re-ingesta bloqueada porque hay FormDefinitions colgando (FR-SI-14, política conservadora). */
export class ReingestionBlockedError extends Error {
  readonly status = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ReingestionBlockedError';
  }
}

export class IngestionJob extends EventEmitter {
  readonly id: string;
  private _done = false;

  constructor(id: string) {
    super();
    this.id = id;
  }

  get done() {
    return this._done;
  }

  log(level: LogLevel, message: string) {
    const entry: LogEntry = { level, message, ts: new Date().toISOString() };
    this.emit('log', entry);
  }

  finish(summary: IngestSummary) {
    this._done = true;
    this.emit('done', summary);
  }

  fail(err: Error) {
    this._done = true;
    this.emit('error', err);
  }
}

/** PascalCase con la primera letra mayúscula — Framework §5.2 (Entity.name). */
function toPascalCase(snake: string): string {
  return snake
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

/** Build constraints object compatible with the dataType (Framework §5.3.2). */
function buildConstraints(col: ColumnInfo): AttributeConstraints {
  const c: AttributeConstraints = {};
  switch (col.dataType) {
    case 'string':
      if (col.maxLength !== undefined) c.maxLength = col.maxLength;
      break;
    case 'integer':
    case 'decimal':
      if (col.precision !== undefined) c.precision = col.precision;
      break;
    default:
      break;
  }
  return c;
}

export async function runIngestion(
  job: IngestionJob,
  cfg: ConnectionConfig,
  selectedTables: string[] | null, // null = todas las ingestables
  adapter: DatabaseAdapter,
): Promise<IngestSummary> {
  const store = new MetadataStore(cfg);
  const warnings: string[] = [];
  let entitiesCreated = 0;
  let attributesCreated = 0;
  let relationsDetected = 0;

  try {
    // ── Step 1: bootstrap ────────────────────────────────────────────────────
    job.log('info', 'Creando tabla METADATA en el schema destino…');
    await adapter.bootstrapMetadata(cfg);
    job.log('info', `✓ Tabla METADATA lista en schema "${cfg.schema}"`);

    // ── Step 2: detectar re-ingesta y aplicar wipe & reload (FR-SI-14) ───────
    const existing = await store.findRootProjectByConnection(cfg.database, cfg.schema);
    if (existing) {
      const formCount = await store.countFormsUnderProject(existing.IdObject);
      if (formCount > 0) {
        throw new ReingestionBlockedError(
          `Re-ingesta bloqueada: hay ${formCount} formulario(s) diseñado(s) sobre las entidades de este proyecto. ` +
          `Eliminá los formularios desde el Form Designer antes de re-ingestar, o exportalos si querés conservarlos.`,
        );
      }
      job.log('warn', `⚠ rootProject existente detectado (${existing.IdObject}) — wipe & reload`);
      await store.wipeProjectArtifacts(existing.IdObject);
      job.log('info', '✓ Artefactos previos (Entities/Attributes) eliminados');
    }

    // ── Step 3: listar tablas ────────────────────────────────────────────────
    job.log('info', 'Descubriendo tablas…');
    const allTables = await adapter.listTables(cfg);
    const skipped = allTables.filter((t) => !t.hasPrimaryKey);
    const toIngest = allTables.filter(
      (t) => t.hasPrimaryKey && (selectedTables === null || selectedTables.includes(t.name)),
    );

    for (const t of skipped) {
      const msg = `⚠ Tabla "${t.name}" omitida — sin clave primaria (FR-SI-08)`;
      job.log('warn', msg);
      warnings.push(msg);
    }
    job.log('info', `${toIngest.length} tabla(s) para ingestar, ${skipped.length} omitida(s)`);

    // ── Step 4: rootProject (Framework §5.1 — firma exacta {description,version,tags}) ──
    const projectName = rootProjectObjectName(cfg.database, cfg.schema);
    const rootContent: RootProjectContent = {
      description: `Proyecto ingestado desde ${cfg.database}/${cfg.schema}`,
      version: 1,
    };
    validateArtifact('rootProject', rootContent);
    let rootProjectRow: ArtifactRow;
    if (existing) {
      await store.updateContent(existing.IdObject, rootContent);
      rootProjectRow = { ...existing, Content: rootContent };
      job.log('info', `✓ rootProject "${projectName}" reutilizado (id=${existing.IdObject})`);
    } else {
      rootProjectRow = await store.insertArtifact({
        objectType: OBJECT_TYPE.rootProject,
        objectName: projectName,
        content: rootContent,
      });
      job.log('info', `✓ rootProject "${projectName}" creado (id=${rootProjectRow.IdObject})`);
    }

    // ── Step 5a: FKs globales agrupadas por tabla origen ─────────────────────
    const allFks = await adapter.listForeignKeys(cfg);
    const fksByTable = new Map<string, FkInfo[]>();
    for (const fk of allFks) {
      const arr = fksByTable.get(fk.fromTable) ?? [];
      arr.push(fk);
      fksByTable.set(fk.fromTable, arr);
    }

    // ── Step 5b: por tabla → Entity + Attributes (primera pasada) ────────────
    interface PendingEntity {
      row: ArtifactRow;
      tableName: string;
      cols: ColumnInfo[];
      attributeIds: Record<string, string>; // physicalColumn → IdObject
      fks: FkInfo[];
      relationDrafts: Array<{ id: string; toTable: string; cardinality: Cardinality }>;
    }
    const pending: PendingEntity[] = [];

    for (const table of toIngest) {
      try {
        const cols = await adapter.describeTable(cfg, table.name);
        const usableCols = cols.filter((c) => {
          if (c.dataType === 'unknown') {
            const msg = `⚠ Columna "${table.name}.${c.name}" omitida — tipo "${c.rawType}" no mapeado (FR-SI-07)`;
            job.log('warn', msg);
            warnings.push(msg);
            return false;
          }
          return true;
        });

        if (usableCols.filter((c) => c.isPrimaryKey).length === 0) {
          const msg = `⚠ Tabla "${table.name}" omitida — su(s) columna(s) PK tienen tipo no mapeado`;
          job.log('warn', msg);
          warnings.push(msg);
          continue;
        }

        const tableFks = fksByTable.get(table.name) ?? [];
        const relationDrafts = tableFks.map((fk, idx) => {
          // Cardinalidad: 1:1 si la FK simple apunta a una columna UNIQUE en origen.
          const single = fk.fromColumns.length === 1;
          const col = single ? usableCols.find((c) => c.name === fk.fromColumns[0]) : undefined;
          const card: Cardinality = single && col?.unique ? '1:1' : 'N:1';
          return { id: `rel_${String(idx + 1).padStart(3, '0')}_${fk.toTable}`, toTable: fk.toTable, cardinality: card };
        });

        // Entity con Content inicial (sin attributes[] ni relations resueltas todavía).
        const entityContent: EntityContent = {
          name: toPascalCase(table.name),
          source: table.name,
          description: `Entidad descubierta de la tabla ${cfg.schema}.${table.name}`,
        };
        validateArtifact('Entity', entityContent);
        const entityRow = await store.insertArtifact({
          objectType: OBJECT_TYPE.Entity,
          objectName: toPascalCase(table.name),
          parent: rootProjectRow.IdObject,
          content: entityContent,
        });
        entitiesCreated++;

        // Attributes: foreignKeyRef apunta al id libre de la Relation (no UUID — §5.3).
        const attributeIds: Record<string, string> = {};
        for (const col of usableCols) {
          const fkForCol = relationDrafts.find((_, i) =>
            tableFks[i]!.fromColumns.includes(col.name),
          );
          const attrContent: AttributeContent = {
            name: col.name,
            description: `Columna física ${col.name}`,
            dataType: col.dataType as LogicalDataType,
            required: col.notNull,
            unique: col.unique,
            isBusinessKey: false,
            ...(col.defaultExpression !== undefined ? { defaultValue: col.defaultExpression } : {}),
            metadata: {
              source: col.name,
              isPrimaryKey: col.isPrimaryKey,
              isForeignKey: col.isForeignKey,
              ...(fkForCol ? { foreignKeyRef: fkForCol.id } : {}),
              constraints: buildConstraints(col),
            },
          };
          validateArtifact('Attribute', attrContent);
          const attrRow = await store.insertArtifact({
            objectType: OBJECT_TYPE.attribute,
            objectName: col.name,
            parent: entityRow.IdObject,
            content: attrContent,
          });
          attributeIds[col.name] = attrRow.IdObject;
          attributesCreated++;
        }

        pending.push({
          row: entityRow,
          tableName: table.name,
          cols: usableCols,
          attributeIds,
          fks: tableFks,
          relationDrafts,
        });

        job.log(
          'info',
          `✓ "${table.name}" — Entity ${entityRow.IdObject} con ${usableCols.length} atributo(s)`,
        );
      } catch (err) {
        const msg = `⚠ Error al ingestar "${table.name}": ${err instanceof Error ? err.message : String(err)}`;
        job.log('warn', msg);
        warnings.push(msg);
      }
    }

    // ── Step 6: segunda pasada — resolver UUIDs en attributes[] y relations[] ──
    const entityIdByTable = new Map<string, string>();
    for (const p of pending) entityIdByTable.set(p.tableName, p.row.IdObject);

    for (const p of pending) {
      const relations: Relation[] = [];
      for (let i = 0; i < p.fks.length; i++) {
        const fk = p.fks[i]!;
        const draft = p.relationDrafts[i]!;
        const relatedEntityId = entityIdByTable.get(fk.toTable);
        if (!relatedEntityId) {
          const msg = `⚠ Relation "${draft.id}" en "${p.tableName}" omitida — entidad destino "${fk.toTable}" no ingestada`;
          job.log('warn', msg);
          warnings.push(msg);
          continue;
        }
        // relatedAttribute: el primer Attribute FK que implementa este vínculo (UUID).
        const relatedAttributeId = p.attributeIds[fk.fromColumns[0]!];
        relations.push({
          id: draft.id,
          relatedEntity: relatedEntityId,
          cardinality: draft.cardinality,
          ...(relatedAttributeId ? { relatedAttribute: relatedAttributeId } : {}),
        });
        relationsDetected++;
      }

      const finalEntityContent: EntityContent = {
        name: toPascalCase(p.tableName),
        source: p.tableName,
        description: `Entidad descubierta de la tabla ${cfg.schema}.${p.tableName}`,
        attributes: p.cols.map((c) => p.attributeIds[c.name]!).filter(Boolean),
        ...(relations.length > 0 ? { relations } : {}),
      };
      validateArtifact('Entity', finalEntityContent);
      await store.updateContent(p.row.IdObject, finalEntityContent);
    }

    const summary: IngestSummary = { entitiesCreated, attributesCreated, relationsDetected, warnings };
    job.log(
      'info',
      `✓ Ingesta completada — ${entitiesCreated} entidades, ${attributesCreated} atributos, ${relationsDetected} relaciones`,
    );
    job.finish(summary);
    return summary;
  } finally {
    await store.close();
  }
}
