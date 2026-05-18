import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from './client';
import type {
  PreviewResult,
  IngestSummary,
  LogEntry,
  IngestionState,
  BlockedEntity,
} from '../types/ingestion';

export function useIngestionState(connectionId: number | undefined) {
  return useQuery({
    queryKey: ['ingestion', 'state', connectionId],
    queryFn: () => api.get<IngestionState>(`/ingestion/state?connectionId=${connectionId}`),
    enabled: connectionId !== undefined,
    staleTime: 0,
  });
}

export function usePreview() {
  return useMutation({
    mutationFn: (connectionId: number) =>
      api.post<PreviewResult>('/ingestion/preview', { connectionId }),
  });
}

export function useStartExecute() {
  return useMutation({
    mutationFn: (args: { connectionId: number; selectedTables: string[] | null }) =>
      api.post<{ jobId: string }>('/ingestion/execute', args),
  });
}

/**
 * Consume an ingestion SSE stream. Calls onLog for each log entry, onDone when complete.
 * Returns a cleanup function.
 */
export function subscribeToJob(
  jobId: string,
  onLog: (entry: LogEntry) => void,
  onDone: (summary: IngestSummary | null) => void,
  onError: (msg: string, blocked?: BlockedEntity[]) => void,
): () => void {
  const es = new EventSource(`/api/ingestion/stream/${jobId}`);

  es.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data) as { type: string } & Record<string, unknown>;
      if (data.type === 'log') {
        onLog({ level: data.level as LogEntry['level'], message: data.message as string, ts: data.ts as string });
      } else if (data.type === 'done') {
        onDone((data.summary as IngestSummary) ?? null);
        es.close();
      } else if (data.type === 'error') {
        onError(data.message as string, data.blocked as BlockedEntity[] | undefined);
        es.close();
      }
    } catch {
      // ignore parse errors
    }
  };

  es.onerror = () => {
    onError('Conexión SSE perdida');
    es.close();
  };

  return () => es.close();
}
