import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { ProjectEntitiesResult } from '../types/project';

export function useProjectEntities(connectionId: number | undefined) {
  return useQuery({
    queryKey: ['projects', 'entities', connectionId],
    queryFn: () =>
      api.get<ProjectEntitiesResult>(`/projects/by-connection/${connectionId}/entities`),
    enabled: connectionId !== undefined,
    staleTime: 0,
  });
}
