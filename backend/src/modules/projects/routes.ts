import type { FastifyInstance, FastifyReply } from 'fastify';
import { IngestionService } from '../ingestion/service.js';
import { HttpError } from '../connections/service.js';

interface Deps { ingestion: IngestionService; }

export async function projectsRoutes(app: FastifyInstance, { ingestion }: Deps) {
  app.get<{ Params: { connectionId: string } }>(
    '/projects/by-connection/:connectionId/entities',
    async (req, reply) => {
      try {
        const id = Number(req.params.connectionId);
        if (!id || Number.isNaN(id)) {
          return reply.code(400).send({ error: 'connectionId inválido' });
        }
        return await ingestion.listProjectEntities(id);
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
