import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { RuntimeService, type RuntimeListInput } from './service.js';
import { HttpError } from '../connections/service.js';
import type { Row } from '../../db/adapter.js';

interface Deps { service: RuntimeService; }

export async function runtimeRoutes(app: FastifyInstance, { service }: Deps) {
  // ── List/Search ────────────────────────────────────────────────────────────
  app.post<{
    Params: { formId: string };
    Body: { connectionId: number } & RuntimeListInput;
  }>('/runtime/:formId/list', async (req, reply) => {
    try {
      const { connectionId, ...rest } = req.body ?? ({} as { connectionId: number } & RuntimeListInput);
      if (!connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
      return await service.list(connectionId, req.params.formId, rest);
    } catch (err) { return sendError(reply, err); }
  });

  // ── Form descriptor (para edit/new) ────────────────────────────────────────
  app.get<{
    Params: { formId: string };
    Querystring: { connectionId: string };
  }>('/runtime/:formId/descriptor', async (req, reply) => {
    try {
      const connectionId = Number(req.query.connectionId);
      if (!connectionId || Number.isNaN(connectionId)) {
        return reply.code(400).send({ error: 'connectionId requerido' });
      }
      return await service.getFormDescriptor(connectionId, req.params.formId);
    } catch (err) { return sendError(reply, err); }
  });

  // ── Read single ────────────────────────────────────────────────────────────
  app.get<{
    Params: { formId: string };
    Querystring: { connectionId: string; [k: string]: string };
  }>('/runtime/:formId/record', async (req, reply) => {
    try {
      const connectionId = Number(req.query.connectionId);
      if (!connectionId || Number.isNaN(connectionId)) {
        return reply.code(400).send({ error: 'connectionId requerido' });
      }
      const pkValues = pkValuesFromQuery(req);
      return await service.getRecord(connectionId, req.params.formId, pkValues);
    } catch (err) { return sendError(reply, err); }
  });

  // ── Create ─────────────────────────────────────────────────────────────────
  app.post<{
    Params: { formId: string };
    Body: { connectionId: number; data: Row };
  }>('/runtime/:formId/records', async (req, reply) => {
    try {
      const { connectionId, data } = req.body ?? ({} as { connectionId: number; data: Row });
      if (!connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
      if (!data || typeof data !== 'object') {
        return reply.code(400).send({ error: 'data requerido' });
      }
      const created = await service.create(connectionId, req.params.formId, data);
      return reply.code(201).send(created);
    } catch (err) { return sendError(reply, err); }
  });

  // ── Update ─────────────────────────────────────────────────────────────────
  app.put<{
    Params: { formId: string };
    Body: { connectionId: number; pk: Record<string, string>; data: Row };
  }>('/runtime/:formId/records', async (req, reply) => {
    try {
      const { connectionId, pk, data } = req.body ?? ({} as {
        connectionId: number; pk: Record<string, string>; data: Row;
      });
      if (!connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
      if (!pk) return reply.code(400).send({ error: 'pk requerido' });
      if (!data) return reply.code(400).send({ error: 'data requerido' });
      return await service.update(connectionId, req.params.formId, pk, data);
    } catch (err) { return sendError(reply, err); }
  });

  // ── Delete ─────────────────────────────────────────────────────────────────
  app.delete<{
    Params: { formId: string };
    Querystring: { connectionId: string; [k: string]: string };
  }>('/runtime/:formId/records', async (req, reply) => {
    try {
      const connectionId = Number(req.query.connectionId);
      if (!connectionId || Number.isNaN(connectionId)) {
        return reply.code(400).send({ error: 'connectionId requerido' });
      }
      const pkValues = pkValuesFromQuery(req);
      await service.delete(connectionId, req.params.formId, pkValues);
      return reply.code(204).send();
    } catch (err) { return sendError(reply, err); }
  });

  // ── FK options ─────────────────────────────────────────────────────────────
  app.get<{
    Params: { formId: string; attributeId: string };
    Querystring: { connectionId: string; q?: string };
  }>('/runtime/:formId/fk-options/:attributeId', async (req, reply) => {
    try {
      const connectionId = Number(req.query.connectionId);
      if (!connectionId || Number.isNaN(connectionId)) {
        return reply.code(400).send({ error: 'connectionId requerido' });
      }
      return await service.fkOptions(connectionId, req.params.formId, req.params.attributeId, req.query.q);
    } catch (err) { return sendError(reply, err); }
  });
}

function pkValuesFromQuery(req: FastifyRequest): Record<string, string> {
  const q = req.query as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(q)) {
    if (k === 'connectionId') continue;
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
  return reply.code(500).send({ error: err instanceof Error ? err.message : 'Error inesperado' });
}
