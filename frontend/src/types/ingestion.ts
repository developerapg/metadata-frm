export interface PreviewTable {
  schema: string;
  name: string;
  columnCount: number;
  hasPrimaryKey: boolean;
  omittedReason?: string;
  omitted: boolean;
  warnings: string[];
}

export interface PreviewResult {
  schema: string;
  totalTables: number;
  tables: PreviewTable[];
  ingestable: number;
  omitted: number;
}

export interface IngestSummary {
  entitiesCreated: number;
  attributesCreated: number;
  relationsDetected: number;
  warnings: string[];
}

export type LogLevel = 'info' | 'warn' | 'error' | 'done';

export interface LogEntry {
  level: LogLevel;
  message: string;
  ts: string;
}

export interface IngestedEntity {
  id: string;
  name: string;
  source: string;
  attributeCount: number;
  relationCount: number;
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
