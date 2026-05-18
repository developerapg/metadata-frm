import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { IngestionService } from './service.js';
import { HttpError } from '../connections/service.js';
import { ReingestionBlockedError } from './executor.js';

interface Deps { service: IngestionService; }

export async function ingestionRoutes(app: FastifyInstance, { service }: Deps) {

  app.get<{ Querystring: { connectionId: string } }>(
    '/ingestion/state',
    async (req, reply) => {
      try {
        const id = Number(req.query.connectionId);
        if (!id || Number.isNaN(id)) {
          return reply.code(400).send({ error: 'connectionId requerido' });
        }
        return await service.getState(id);
      } catch (err) {
        return sendError(reply, err);
      }
    },
  );

  app.post<{ Body: { connectionId: number } }>(
    '/ingestion/preview',
    async (req, reply) => {
      try {
        if (!req.body?.connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
        return await service.preview({ connectionId: req.body.connectionId });
      } catch (err) { return sendError(reply, err); }
    },
  );

  /** Start an async ingestion job — returns {jobId} immediately. */
  app.post<{ Body: { connectionId: number; selectedTables?: string[] | null } }>(
    '/ingestion/execute',
    async (req, reply) => {
      try {
        if (!req.body?.connectionId) return reply.code(400).send({ error: 'connectionId requerido' });
        const jobId = service.startExecute({
          connectionId: req.body.connectionId,
          selectedTables: req.body.selectedTables ?? null,
        });
        return reply.code(202).send({ jobId });
      } catch (err) { return sendError(reply, err); }
    },
  );

  /**
   * SSE stream — client subscribes immediately after /execute returns a jobId.
   * Events: data: {type:"log", level, message, ts}
   *         data: {type:"done", summary}
   *         data: {type:"error", message}
   */
  app.get<{ Params: { jobId: string } }>(
    '/ingestion/stream/:jobId',
    async (req: FastifyRequest<{ Params: { jobId: string } }>, reply: FastifyReply) => {
      const job = service.getJob(req.params.jobId);
      if (!job) return reply.code(404).send({ error: 'Job no encontrado' });

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      const send = (obj: unknown) => {
        if (reply.raw.writable) {
          reply.raw.write(`data: ${JSON.stringify(obj)}\n\n`);
        }
      };

      const onLog = (entry: { level: string; message: string; ts: string }) =>
        send({ type: 'log', ...entry });

      const onDone = (summary: unknown) => {
        send({ type: 'done', summary });
        cleanup();
        reply.raw.end();
      };

      const onError = (err: Error) => {
        const payload: { type: 'error'; message: string; blocked?: unknown } = {
          type: 'error',
          message: err.message,
        };
        if (err instanceof ReingestionBlockedError) {
          payload.blocked = err.blocked;
        }
        send(payload);
        cleanup();
        reply.raw.end();
      };

      const cleanup = () => {
        job.off('log', onLog);
        job.off('done', onDone);
        job.off('error', onError);
      };

      req.raw.on('close', cleanup);

      // If job finished before client subscribed, send final state immediately
      if (job.done) {
        send({ type: 'done', summary: null });
        reply.raw.end();
        return;
      }

      job.on('log', onLog);
      job.on('done', onDone);
      job.on('error', onError);

      // Keep connection alive with a comment every 25s
      const heartbeat = setInterval(() => {
        if (reply.raw.writable) reply.raw.write(': heartbeat\n\n');
        else { clearInterval(heartbeat); cleanup(); }
      }, 25_000);

      job.once('done', () => clearInterval(heartbeat));
      job.once('error', () => clearInterval(heartbeat));
    },
  );
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
  return reply.code(500).send({ error: err instanceof Error ? err.message : 'Error inesperado' });
}
