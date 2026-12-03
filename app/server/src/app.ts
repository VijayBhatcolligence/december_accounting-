// The server: one process, the modules registered in it (a modular monolith). Errors leave in one shape.
import Fastify from 'fastify';
import { db } from './db/pool';
import { registerRoutes } from './modules/routes';
import { AppError, fromDatabase } from './shared/errors';

export async function buildApp(opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false });

  app.setErrorHandler((err, _req, reply) => {
    const e = err instanceof AppError ? err : fromDatabase(err);
    if (e) return reply.status(e.status).send({ code: e.code, message: e.message, field: e.field });
    app.log.error(err);
    return reply.status(500).send({ code: 'SERVER_ERROR', message: (err as Error).message });
  });

  app.get('/api/health', async () => {
    const { rows } = await db().query(`SELECT current_database() AS database, (SELECT count(*)::int FROM public.schema_migration) AS migrations`);
    return { ok: true, ...rows[0] };
  });

  await registerRoutes(app);
  return app;
}
