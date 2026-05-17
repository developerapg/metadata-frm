import type { FastifyInstance, FastifyReply } from 'fastify';
import { FormsService, type SaveFormInput } from './service.js';
import { HttpError } from '../connections/service.js';

interface Deps { service: FormsService; }

export async function formsRoutes(app: FastifyInstance, { service }: Deps) {
  // Listado por entidad: GET /entities/:entityId/forms?connectionId=N
  app.get<{ Params: { entityId: string }; Querystring: { connectionId: string } }>(
    '/entities/:entityId/forms',
    async (req, reply) => {
      try {
        const connectionId = Number(req.query.connectionId);
        if (!connectionId || Number.isNaN(connectionId)) {
          return reply.code(400).send({ error: 'connectionId requerido' });
        }
        return await service.listByEntity(connectionId, req.params.entityId);
      } catch (err) { return sendError(reply, err); }
    },
  );

  app.get<{ Params: { id: string }; Querystring: { connectionId: string } }>(
    '/forms/:id',
    async (req, reply) => {
      try {
        const connectionId = Number(req.query.connectionId);
        if (!connectionId || Number.isNaN(connectionId)) {
          return reply.code(400).send({ error: 'connectionId requerido' });
        }
        return await service.get(connectionId, req.params.id);
      } catch (err) { return sendError(reply, err); }
    },
  );

  app.post<{ Body: { connectionId: number } & SaveFormInput }>(
    '/forms',
    async (req, reply) => {
      try {
        const { connectionId, ...input } = req.body;
        if (!connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
        const created = await service.create(connectionId, input);
        return reply.code(201).send(created);
      } catch (err) { return sendError(reply, err); }
    },
  );

  app.put<{ Params: { id: string }; Body: { connectionId: number } & SaveFormInput }>(
    '/forms/:id',
    async (req, reply) => {
      try {
        const { connectionId, ...input } = req.body;
        if (!connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
        return await service.update(connectionId, req.params.id, input);
      } catch (err) { return sendError(reply, err); }
    },
  );

  app.delete<{ Params: { id: string }; Querystring: { connectionId: string } }>(
    '/forms/:id',
    async (req, reply) => {
      try {
        const connectionId = Number(req.query.connectionId);
        if (!connectionId || Number.isNaN(connectionId)) {
          return reply.code(400).send({ error: 'connectionId requerido' });
        }
        await service.delete(connectionId, req.params.id);
        return reply.code(204).send();
      } catch (err) { return sendError(reply, err); }
    },
  );
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
  return reply.code(500).send({ error: err instanceof Error ? err.message : 'Error inesperado' });
}
