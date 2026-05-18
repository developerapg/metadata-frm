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
  entitiesPreserved: number;
  attributesCreated: number;
  relationsDetected: number;
  warnings: string[];
}

/** Detalle de una entidad bloqueada por tener forms (FR-SI-14 v2). */
export interface BlockedEntity {
  entityId: string;
  tableName: string;
  formCount: number;
}

/**
 * Re-ingesta bloqueada porque alguna de las entidades a re-ingestar tiene
 * FormDefinitions (FR-SI-14 v2). El detalle permite al cliente listar exactamente
 * qué entidades y cuántos forms borrar antes de reintentar.
 */
export class ReingestionBlockedError extends Error {
  readonly status = 409;
  readonly blocked: BlockedEntity[];
  constructor(message: string, blocked: BlockedEntity[] = []) {
    super(message);
    this.name = 'ReingestionBlockedError';
    this.blocked = blocked;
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
  let entitiesPreserved = 0;
  let attributesCreated = 0;
  let relationsDetected = 0;

  try {
    // ── Step 1: bootstrap ────────────────────────────────────────────────────
    job.log('info', 'Creando tabla METADATA en el schema destino…');
    await adapter.bootstrapMetadata(cfg);
    job.log('info', `✓ Tabla METADATA lista en schema "${cfg.schema}"`);

    // ── Step 2: detectar re-ingesta + bloqueo/wipe SELECTIVO (FR-SI-14 v2) ───
    // A diferencia del MVP, solo se borran las entidades cuya tabla está en
    // selectedTables; las demás se preservan con sus atributos, relaciones y forms.
    const existing = await store.findRootProjectByConnection(cfg.database, cfg.schema);

    // Listado anticipado para poder calcular intersecciones antes del wipe.
    job.log('info', 'Descubriendo tablas…');
    const allTables = await adapter.listTables(cfg);
    const skipped = allTables.filter((t) => !t.hasPrimaryKey);
    const toIngest = allTables.filter(
      (t) => t.hasPrimaryKey && (selectedTables === null || selectedTables.includes(t.name)),
    );

    /**
     * Estructuras para reparar relaciones cruzadas (FR-SI-15 v2):
     *  - preservedEntities: id+source de entidades que NO se re-ingestan.
     *  - oldEntityIdToTable: mapa UUID viejo → nombre de tabla (incluye las que se borrarán).
     *  - oldAttributeIdToColumn: mapa UUID viejo de Attribute → nombre de columna,
     *    para entidades a re-ingestar (se usa para reasignar Relation.relatedAttribute).
     */
    interface PreservedEntity {
      id: string;
      source: string;
      content: unknown;
    }
    let preservedEntities: PreservedEntity[] = [];
    const oldEntityIdToTable = new Map<string, string>();
    const oldAttributeIdToColumn = new Map<string, { table: string; column: string }>();

    if (existing) {
      const existingEntities = await store.findEntitiesByProject(existing.IdObject);
      for (const e of existingEntities) oldEntityIdToTable.set(e.id, e.source);

      const reingestNames = new Set(toIngest.map((t) => t.name));
      const entitiesToWipe = existingEntities.filter((e) => reingestNames.has(e.source));
      preservedEntities = existingEntities.filter((e) => !reingestNames.has(e.source));

      // Bloqueo selectivo: solo importa si las entidades a re-ingestar tienen forms.
      if (entitiesToWipe.length > 0) {
        const formCounts = await store.countFormsByEntities(entitiesToWipe.map((e) => e.id));
        const blocked: BlockedEntity[] = [];
        for (const e of entitiesToWipe) {
          const n = formCounts.get(e.id) ?? 0;
          if (n > 0) blocked.push({ entityId: e.id, tableName: e.source, formCount: n });
        }
        if (blocked.length > 0) {
          const detail = blocked
            .map((b) => `"${b.tableName}" (${b.formCount} form${b.formCount === 1 ? '' : 's'})`)
            .join(', ');
          throw new ReingestionBlockedError(
            `Re-ingesta bloqueada: las siguientes entidades tienen formularios y se incluyen en la selección: ${detail}. ` +
              `Eliminá esos formularios desde el Form Designer antes de re-ingestar.`,
            blocked,
          );
        }
      }

      // Capturar columnas físicas viejas de cada entidad a re-borrar, para reparar
      // Relation.relatedAttribute si una entidad preservada apunta a algún Attribute viejo.
      if (entitiesToWipe.length > 0) {
        for (const e of entitiesToWipe) {
          const attrs = await store.findChildren(e.id);
          for (const a of attrs) {
            if (a.ObjectType === OBJECT_TYPE.attribute) {
              const c = (a.Content ?? {}) as { name?: string; metadata?: { source?: string } };
              const col = c.metadata?.source ?? c.name ?? '';
              if (col) {
                oldAttributeIdToColumn.set(a.IdObject, { table: e.source, column: col });
              }
            }
          }
        }
      }

      if (entitiesToWipe.length > 0) {
        job.log(
          'warn',
          `⚠ rootProject existente (${existing.IdObject}) — re-ingesta selectiva de ${entitiesToWipe.length} entidad(es)`,
        );
        await store.wipeEntities(entitiesToWipe.map((e) => e.id));
        job.log(
          'info',
          `✓ Artefactos previos eliminados (${entitiesToWipe.length} entidad(es) borrada(s), ${preservedEntities.length} preservada(s))`,
        );
      } else {
        job.log(
          'info',
          `↺ rootProject existente — ${preservedEntities.length} entidad(es) preservada(s), nada a re-ingestar todavía`,
        );
      }
    }
    entitiesPreserved = preservedEntities.length;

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
    // El mapa cubre tanto entidades re-ingestadas (pending) como entidades preservadas,
    // para que las relaciones cruzadas se cierren en ambos sentidos (FR-SI-15 v2).
    const entityIdByTable = new Map<string, string>();
    for (const p of pending) entityIdByTable.set(p.tableName, p.row.IdObject);
    for (const e of preservedEntities) entityIdByTable.set(e.source, e.id);

    // Atributos físicos por tabla para entidades re-ingestadas — usado al reparar
    // Relation.relatedAttribute de entidades preservadas que apuntaban a UUIDs viejos.
    const newAttrIdByTableColumn = new Map<string, string>(); // key: `${table}|${column}`
    for (const p of pending) {
      for (const [col, id] of Object.entries(p.attributeIds)) {
        newAttrIdByTableColumn.set(`${p.tableName}|${col}`, id);
      }
    }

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

    // ── Step 7: reparar relaciones de entidades preservadas (FR-SI-15 v2) ────
    // Una entidad preservada puede tener Content.relations[] que apunte a UUIDs
    // de entidades que acaban de re-ingestarse (UUIDs viejos ya inválidos). Re-mapeamos.
    let relationsRepaired = 0;
    for (const pe of preservedEntities) {
      const content = (pe.content ?? {}) as EntityContent & {
        relations?: Relation[];
      };
      const oldRelations = content.relations ?? [];
      if (oldRelations.length === 0) continue;

      const newRelations: Relation[] = [];
      let changed = false;
      for (const rel of oldRelations) {
        // Si el target sigue siendo válido (entidad preservada que no se tocó), conservar.
        const targetStillValid = preservedEntities.some((p) => p.id === rel.relatedEntity);
        if (targetStillValid) {
          newRelations.push(rel);
          continue;
        }
        // Si no es válido, intentar re-mapear vía oldEntityIdToTable.
        const targetTable = oldEntityIdToTable.get(rel.relatedEntity);
        const newTargetId = targetTable ? entityIdByTable.get(targetTable) : undefined;
        if (!newTargetId) {
          const msg = `⚠ Relation "${rel.id}" en entidad preservada "${pe.source}" eliminada — destino huérfano`;
          job.log('warn', msg);
          warnings.push(msg);
          changed = true;
          continue;
        }
        // Re-mapear relatedAttribute si apuntaba a un Attribute viejo de una entidad re-ingestada.
        let newRelatedAttr: string | undefined;
        if (rel.relatedAttribute) {
          const oldAttr = oldAttributeIdToColumn.get(rel.relatedAttribute);
          if (oldAttr) {
            newRelatedAttr = newAttrIdByTableColumn.get(`${oldAttr.table}|${oldAttr.column}`);
          } else {
            // Si no estaba mapeado, asumir que sigue siendo válido (apuntaba a una entidad preservada).
            newRelatedAttr = rel.relatedAttribute;
          }
        }
        const repaired: Relation = {
          id: rel.id,
          relatedEntity: newTargetId,
          cardinality: rel.cardinality,
          ...(newRelatedAttr ? { relatedAttribute: newRelatedAttr } : {}),
        };
        newRelations.push(repaired);
        relationsRepaired++;
        changed = true;
      }
      if (changed) {
        const updatedContent: EntityContent = {
          ...(content as EntityContent),
          ...(newRelations.length > 0 ? { relations: newRelations } : {}),
        };
        if (newRelations.length === 0 && 'relations' in updatedContent) {
          delete (updatedContent as { relations?: Relation[] }).relations;
        }
        validateArtifact('Entity', updatedContent);
        await store.updateContent(pe.id, updatedContent);
      }
    }
    if (relationsRepaired > 0) {
      job.log('info', `✓ ${relationsRepaired} relación(es) cruzada(s) re-mapeada(s) en entidades preservadas`);
    }

    const summary: IngestSummary = {
      entitiesCreated,
      entitiesPreserved,
      attributesCreated,
      relationsDetected,
      warnings,
    };
    job.log(
      'info',
      `✓ Ingesta completada — ${entitiesCreated} entidades creadas, ${entitiesPreserved} preservadas, ${attributesCreated} atributos, ${relationsDetected} relaciones`,
    );
    job.finish(summary);
    return summary;
  } finally {
    await store.close();
  }
}
