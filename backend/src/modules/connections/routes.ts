import type { FastifyInstance, FastifyReply } from 'fastify';
import { ConnectionsService, HttpError, type ConnectionInputDto, type TestInput } from './service.js';

interface Deps {
  service: ConnectionsService;
}

export async function connectionsRoutes(app: FastifyInstance, { service }: Deps) {
  app.get('/connections', async () => service.list());

  app.get<{ Params: { id: string } }>('/connections/:id', async (req, reply) => {
    const dto = service.get(Number(req.params.id));
    if (!dto) return reply.code(404).send({ error: 'Conexión no encontrada' });
    return dto;
  });

  app.post<{ Body: ConnectionInputDto }>('/connections', async (req, reply) => {
    try {
      return reply.code(201).send(service.create(req.body));
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.put<{ Params: { id: string }; Body: ConnectionInputDto }>(
    '/connections/:id',
    async (req, reply) => {
      try {
        return service.update(Number(req.params.id), req.body);
      } catch (err) {
        return sendError(reply, err);
      }
    },
  );

  app.delete<{ Params: { id: string } }>('/connections/:id', async (req, reply) => {
    try {
      service.delete(Number(req.params.id));
      return reply.code(204).send();
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.post<{ Params: { id: string } }>('/connections/:id/activate', async (req, reply) => {
    try {
      return service.setActive(Number(req.params.id));
    } catch (err) {
      return sendError(reply, err);
    }
  });

  /** Test a saved (by id in body) or ad-hoc connection. */
  app.post<{ Body: TestInput }>('/connections/test', async (req, reply) => {
    try {
      return await service.test(req.body);
    } catch (err) {
      return sendError(reply, err);
    }
  });
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
  const message = err instanceof Error ? err.message : 'Error inesperado';
  return reply.code(500).send({ error: message });
}
