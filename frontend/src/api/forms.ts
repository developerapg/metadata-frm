import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { FormDetail, FormSummary, SaveFormInput } from '../types/form';

export function useFormsByEntity(
  connectionId: number | undefined,
  entityId: string | undefined,
) {
  return useQuery({
    queryKey: ['forms', 'byEntity', connectionId, entityId],
    queryFn: () =>
      api.get<FormSummary[]>(
        `/entities/${entityId}/forms?connectionId=${connectionId}`,
      ),
    enabled: connectionId !== undefined && entityId !== undefined,
    staleTime: 0,
  });
}

export function useForm(connectionId: number | undefined, formId: string | undefined) {
  return useQuery({
    queryKey: ['forms', 'detail', connectionId, formId],
    queryFn: () =>
      api.get<FormDetail>(`/forms/${formId}?connectionId=${connectionId}`),
    enabled: connectionId !== undefined && formId !== undefined,
    staleTime: 0,
  });
}

export function useCreateForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ connectionId, ...input }: { connectionId: number } & SaveFormInput) =>
      api.post<FormDetail>('/forms', { connectionId, ...input }),
    onSuccess: (created, vars) => {
      qc.invalidateQueries({ queryKey: ['forms', 'byEntity', vars.connectionId, created.entityId] });
      qc.invalidateQueries({ queryKey: ['projects', 'entities', vars.connectionId] });
    },
  });
}

export function useUpdateForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      connectionId,
      formId,
      ...input
    }: { connectionId: number; formId: string } & SaveFormInput) =>
      api.put<FormDetail>(`/forms/${formId}`, { connectionId, ...input }),
    onSuccess: (updated, vars) => {
      qc.invalidateQueries({ queryKey: ['forms', 'byEntity', vars.connectionId, updated.entityId] });
      qc.invalidateQueries({ queryKey: ['forms', 'detail', vars.connectionId, vars.formId] });
    },
  });
}

export function useDeleteForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ connectionId, formId }: { connectionId: number; formId: string }) =>
      api.delete(`/forms/${formId}?connectionId=${connectionId}`),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['forms', 'byEntity', vars.connectionId] });
      qc.invalidateQueries({ queryKey: ['projects', 'entities', vars.connectionId] });
    },
  });
}
