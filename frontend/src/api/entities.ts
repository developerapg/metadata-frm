import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { EntityDetail } from '../types/entity';

export function useEntity(connectionId: number | undefined, entityId: string | undefined) {
  return useQuery({
    queryKey: ['entity', connectionId, entityId],
    queryFn: () =>
      api.get<EntityDetail>(`/entities/${entityId}?connectionId=${connectionId}`),
    enabled: connectionId !== undefined && entityId !== undefined,
    staleTime: 30_000,
  });
}
