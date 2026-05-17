import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './config/env.js';
import { LocalStore } from './db/local/store.js';
import { PgAdapter } from './db/pg/PgAdapter.js';
import { ConnectionsRepository } from './modules/connections/repository.js';
import { ConnectionsService } from './modules/connections/service.js';
import { connectionsRoutes } from './modules/connections/routes.js';
import { IngestionService } from './modules/ingestion/service.js';
import { ingestionRoutes } from './modules/ingestion/routes.js';
import { projectsRoutes } from './modules/projects/routes.js';
import { EntitiesService } from './modules/entities/service.js';
import { entitiesRoutes } from './modules/entities/routes.js';
import { FormsService } from './modules/forms/service.js';
import { formsRoutes } from './modules/forms/routes.js';
import { RuntimeService } from './modules/runtime/service.js';
import { runtimeRoutes } from './modules/runtime/routes.js';
import { AuditRepository } from './modules/runtime/auditRepository.js';

export interface BuildOptions {
  sqlitePath?: string;
}

export async function buildServer(opts: BuildOptions = {}) {
  const app = Fastify({
    logger: {
      transport: {
        target: 'pino-pretty',
        options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    },
  });

  await app.register(cors, { origin: true });

  const store = new LocalStore({ path: opts.sqlitePath ?? env.sqlitePath });
  const adapter = new PgAdapter();
  const connections = new ConnectionsService(
    new ConnectionsRepository(store),
    adapter,
    env.connectionSecretKey,
  );
  const ingestion = new IngestionService(connections, adapter);
  const entities = new EntitiesService(connections);
  const forms = new FormsService(connections);
  const audit = new AuditRepository(store);
  const runtime = new RuntimeService(connections, adapter, audit);

  app.addHook('onClose', async () => store.close());

  app.get('/health', async () => ({ ok: true, service: 'mft-backend' }));

  await app.register((scope) => connectionsRoutes(scope, { service: connections }));
  await app.register((scope) => ingestionRoutes(scope, { service: ingestion }));
  await app.register((scope) => projectsRoutes(scope, { ingestion }));
  await app.register((scope) => entitiesRoutes(scope, { service: entities }));
  await app.register((scope) => formsRoutes(scope, { service: forms }));
  await app.register((scope) => runtimeRoutes(scope, { service: runtime }));

  return app;
}

if (process.env.VITEST !== 'true') {
  const app = await buildServer();
  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
