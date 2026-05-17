import { randomUUID } from 'node:crypto';
import type { DatabaseAdapter, TableInfo } from '../../db/adapter.js';
import { ConnectionsService, HttpError } from '../connections/service.js';
import { IngestionJob, runIngestion, type IngestSummary } from './executor.js';
import { MetadataStore } from '../../db/metadata-store.js';
import { OBJECT_TYPE } from '../../schemas/index.js';
import type { EntityContent } from '../../schemas/index.js';

export interface PreviewTable extends TableInfo {
  warnings: string[];
  omitted: boolean;
}

export interface PreviewResult {
  schema: string;
  totalTables: number;
  tables: PreviewTable[];
  ingestable: number;
  omitted: number;
}

export interface ExecuteInput {
  connectionId: number;
  /** null = ingest all tables with a PK */
  selectedTables: string[] | null;
}

export interface IngestedEntity {
  id: string;
  name: string;
  source: string;
  attributeCount: number;
  relationCount: number;
}

/** Proyección para Home (Fase 5). formCount=0 hasta que FormDefinition exista (Fase 7). */
export interface ProjectEntity {
  id: string;
  name: string;
  physicalTable: string;
  attributeCount: number;
  formCount: number;
}

export interface ProjectEntitiesResult {
  ingested: boolean;
  rootProjectId?: string;
  rootProjectName?: string;
  ingestedAt?: string;
  entities: ProjectEntity[];
}

export type IngestionState =
  | { ingested: false }
  | {
      ingested: true;
      rootProjectId: string;
      rootProjectName: string;
      ingestedAt: string;
      entities: IngestedEntity[];
    };

/** In-memory job registry for SSE polling. Jobs are GC'd after 10 minutes. */
const jobs = new Map<string, IngestionJob>();

export class IngestionService {
  constructor(
    private readonly connections: ConnectionsService,
    private readonly adapter: DatabaseAdapter,
  ) {}

  async preview(input: { connectionId: number }): Promise<PreviewResult> {
    const cfg = await this.connections.resolveConfig({ id: input.connectionId });

    let tables: TableInfo[];
    try {
      tables = await this.adapter.listTables(cfg);
    } catch (err) {
      throw new HttpError(
        502,
        `No se pudo introspectar el schema "${cfg.schema}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const hydrated = await Promise.all(
      tables.map(async (t): Promise<PreviewTable> => {
        const warnings: string[] = [];
        if (t.omittedReason) warnings.push(t.omittedReason);

        if (t.hasPrimaryKey) {
          try {
            const cols = await this.adapter.describeTable(cfg, t.name);
            for (const c of cols.filter(c => (c.dataType as string) === 'unknown')) {
              warnings.push(`Columna "${c.name}" usa tipo "${c.rawType}" no mapeado — será omitida (FR-SI-07)`);
            }
          } catch (err) {
            warnings.push(`No se pudieron describir las columnas: ${err instanceof Error ? err.message : String(err)}`);
          }
        }

        return { ...t, warnings, omitted: !t.hasPrimaryKey };
      }),
    );

    return {
      schema: cfg.schema,
      totalTables: hydrated.length,
      tables: hydrated,
      ingestable: hydrated.filter(t => !t.omitted).length,
      omitted: hydrated.filter(t => t.omitted).length,
    };
  }

  /**
   * Starts an async ingestion job. Returns the jobId immediately so the client can
   * subscribe to the SSE stream before the first log line is emitted.
   */
  startExecute(input: ExecuteInput): string {
    const jobId = randomUUID();
    const job = new IngestionJob(jobId);
    jobs.set(jobId, job);

    // Fire-and-forget — SSE stream reads from the job emitter
    this.connections.resolveConfig({ id: input.connectionId })
      .then(cfg => runIngestion(job, cfg, input.selectedTables, this.adapter))
      .catch(err => {
        if (!job.done) job.fail(err instanceof Error ? err : new Error(String(err)));
      });

    // Auto-cleanup after 10 min
    setTimeout(() => jobs.delete(jobId), 10 * 60 * 1000);

    return jobId;
  }

  getJob(jobId: string): IngestionJob | undefined {
    return jobs.get(jobId);
  }

  /**
   * Estado de ingesta para una conexión: si ya existe rootProject en la BD del usuario,
   * devuelve sus entidades. Permite que la UI reconstruya la vista al volver al módulo
   * sin re-descubrir el schema (motivado por US-06/US-07 del SRS, formalizado en §2.1).
   */
  async getState(connectionId: number): Promise<IngestionState> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const root = await store.findRootProjectByConnection(cfg.database, cfg.schema);
      if (!root) return { ingested: false };

      const entityRows = await store.findChildren(root.IdObject);
      const entities = entityRows
        .filter((r) => r.ObjectType === OBJECT_TYPE.Entity)
        .map((r) => {
          const c = r.Content as EntityContent;
          return {
            id: r.IdObject,
            name: c.name,
            source: c.source,
            attributeCount: c.attributes?.length ?? 0,
            relationCount: c.relations?.length ?? 0,
          };
        });

      return {
        ingested: true,
        rootProjectId: root.IdObject,
        rootProjectName: root.ObjectName,
        ingestedAt: root.updated_at,
        entities,
      };
    } finally {
      await store.close();
    }
  }

  /**
   * Listado de entidades del proyecto activo asociado a una conexión (Fase 5 — Home).
   * formCount: agregado por consulta a FormDefinitions (ObjectType=10) hijos de cada Entity.
   */
  async listProjectEntities(connectionId: number): Promise<ProjectEntitiesResult> {
    const cfg = await this.connections.resolveConfig({ id: connectionId });
    const store = new MetadataStore(cfg);
    try {
      const root = await store.findRootProjectByConnection(cfg.database, cfg.schema);
      if (!root) return { ingested: false, entities: [] };

      const entityRows = (await store.findChildren(root.IdObject)).filter(
        (r) => r.ObjectType === OBJECT_TYPE.Entity,
      );
      const formCounts = await store.countChildrenByTypeForParents(
        entityRows.map((r) => r.IdObject),
        OBJECT_TYPE.FormDefinition,
      );

      return {
        ingested: true,
        rootProjectId: root.IdObject,
        rootProjectName: root.ObjectName,
        ingestedAt: root.updated_at,
        entities: entityRows.map((r) => {
          const c = r.Content as EntityContent;
          return {
            id: r.IdObject,
            name: c.name,
            physicalTable: c.source,
            attributeCount: c.attributes?.length ?? 0,
            formCount: formCounts.get(r.IdObject) ?? 0,
          };
        }),
      };
    } finally {
      await store.close();
    }
  }

  /** Blocking execute for tests — awaits completion and returns summary. */
  async executeSync(input: ExecuteInput): Promise<IngestSummary> {
    const cfg = await this.connections.resolveConfig({ id: input.connectionId });
    const job = new IngestionJob('test-' + randomUUID());
    return runIngestion(job, cfg, input.selectedTables, this.adapter);
  }
}
