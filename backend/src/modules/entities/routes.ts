import type { FastifyInstance, FastifyReply } from 'fastify';
import { EntitiesService } from './service.js';
import { HttpError } from '../connections/service.js';

interface Deps { service: EntitiesService; }

export async function entitiesRoutes(app: FastifyInstance, { service }: Deps) {
  app.get<{ Params: { id: string }; Querystring: { connectionId: string } }>(
    '/entities/:id',
    async (req, reply) => {
      try {
        const connectionId = Number(req.query.connectionId);
        if (!connectionId || Number.isNaN(connectionId)) {
          return reply.code(400).send({ error: 'connectionId requerido' });
        }
        return await service.getEntity(connectionId, req.params.id);
      } catch (err) {
        return sendError(reply, err);
      }
    },
  );
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
  return reply.code(500).send({ error: err instanceof Error ? err.message : 'Error inesperado' });
}
