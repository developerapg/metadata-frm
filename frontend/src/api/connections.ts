import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  ConnectionDto,
  ConnectionInputDto,
  TestConnectionResult,
} from '../types/connection';

const KEY = ['connections'] as const;

export function useConnections() {
  return useQuery({ queryKey: KEY, queryFn: () => api.get<ConnectionDto[]>('/connections') });
}

export function useCreateConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectionInputDto) => api.post<ConnectionDto>('/connections', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; input: ConnectionInputDto }) =>
      api.put<ConnectionDto>(`/connections/${args.id}`, args.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/connections/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useActivateConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.post<ConnectionDto>(`/connections/${id}/activate`),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useTestConnection() {
  return useMutation({
    mutationFn: (payload: ConnectionInputDto | { id: number }) =>
      api.post<TestConnectionResult>('/connections/test', payload),
  });
}
