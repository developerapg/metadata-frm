import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from './client';
import type {
  FkOption,
  RuntimeFormDescriptor,
  RuntimeListInput,
  RuntimeListResult,
  RuntimeRow,
} from '../types/runtime';

export function useRuntimeList() {
  return useMutation({
    mutationFn: ({
      connectionId,
      formId,
      ...input
    }: { connectionId: number; formId: string } & RuntimeListInput) =>
      api.post<RuntimeListResult>(`/runtime/${formId}/list`, { connectionId, ...input }),
  });
}

export function useRuntimeDescriptor(
  connectionId: number | undefined,
  formId: string | undefined,
) {
  return useQuery({
    queryKey: ['runtime', 'descriptor', connectionId, formId],
    queryFn: () =>
      api.get<RuntimeFormDescriptor>(
        `/runtime/${formId}/descriptor?connectionId=${connectionId}`,
      ),
    enabled: connectionId !== undefined && formId !== undefined,
    staleTime: 30_000,
  });
}

function pkQuery(pk: Record<string, unknown>): string {
  return Object.entries(pk)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

export function useRuntimeRecord(
  connectionId: number | undefined,
  formId: string | undefined,
  pk: Record<string, unknown> | undefined,
) {
  const ready = connectionId !== undefined && formId !== undefined && pk !== undefined;
  return useQuery({
    queryKey: ['runtime', 'record', connectionId, formId, pk],
    queryFn: () =>
      api.get<{ descriptor: RuntimeFormDescriptor; row: RuntimeRow }>(
        `/runtime/${formId}/record?connectionId=${connectionId}&${pkQuery(pk!)}`,
      ),
    enabled: ready,
    staleTime: 0,
  });
}

export function useRuntimeCreate() {
  return useMutation({
    mutationFn: ({
      connectionId,
      formId,
      data,
    }: { connectionId: number; formId: string; data: RuntimeRow }) =>
      api.post<RuntimeRow>(`/runtime/${formId}/records`, { connectionId, data }),
  });
}

export function useRuntimeUpdate() {
  return useMutation({
    mutationFn: ({
      connectionId,
      formId,
      pk,
      data,
    }: {
      connectionId: number;
      formId: string;
      pk: Record<string, unknown>;
      data: RuntimeRow;
    }) => api.put<RuntimeRow>(`/runtime/${formId}/records`, { connectionId, pk, data }),
  });
}

export function useRuntimeDelete() {
  return useMutation({
    mutationFn: ({
      connectionId,
      formId,
      pk,
    }: {
      connectionId: number;
      formId: string;
      pk: Record<string, unknown>;
    }) =>
      api.delete(
        `/runtime/${formId}/records?connectionId=${connectionId}&${pkQuery(pk)}`,
      ),
  });
}

export function useFkOptions(
  connectionId: number | undefined,
  formId: string | undefined,
  attributeId: string | undefined,
  search?: string,
) {
  const ready =
    connectionId !== undefined && formId !== undefined && attributeId !== undefined;
  return useQuery({
    queryKey: ['runtime', 'fk', connectionId, formId, attributeId, search],
    queryFn: () =>
      api.get<FkOption[]>(
        `/runtime/${formId}/fk-options/${attributeId}?connectionId=${connectionId}${
          search ? `&q=${encodeURIComponent(search)}` : ''
        }`,
      ),
    enabled: ready,
    staleTime: 10_000,
  });
}
