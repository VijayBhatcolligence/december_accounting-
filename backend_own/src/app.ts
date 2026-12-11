// The server: one process, the modules registered in it (a modular monolith). Errors leave in one shape.
import Fastify from 'fastify';
import { db, inCompany, isCompanyDb, MAIN_DB } from './db/pool';
import { registerRoutes } from './modules/routes';
import { registerV1 } from './contexts/routes';
import { BODY_LIMIT } from './config';
import { AppError, fromDatabase } from './shared/errors';

export async function buildApp(opts: { logger?: boolean; demo?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: BODY_LIMIT }); // Q-25: a body above the limit → 413

  app.setErrorHandler((err, _req, reply) => {
    const e = err instanceof AppError ? err : fromDatabase(err);
    if (e) return reply.status(e.status).send({ code: e.code, message: e.message, field: e.field });
    const fe = err as { statusCode?: number; code?: string; message: string };
    if (fe.statusCode && fe.statusCode < 500) return reply.status(fe.statusCode).send({ code: fe.code ?? 'BAD_REQUEST', message: fe.message });
    app.log.error(err);
    return reply.status(500).send({ code: 'SERVER_ERROR', message: (err as Error).message });
  });

  // Which company a request is for (Tally's current company): the header X-Company names its database.
  app.addHook('onRequest', (req, reply, done) => {
    const name = req.headers['x-company'];
    if (typeof name !== 'string' || !name || name === MAIN_DB) return done();
    const refuse = () => reply.status(400).send({ code: 'NO_SUCH_COMPANY', message: `No company "${name}"` });
    if (!isCompanyDb(name)) return refuse();
    db(MAIN_DB).query('SELECT 1 FROM pg_database WHERE datname = $1', [name]).then(
      (r) => (r.rowCount ? inCompany(name, done) : refuse()),
      (e) => done(e as Error),
    );
  });

  app.get('/api/health', async () => {
    const { rows } = await db().query(`SELECT current_database() AS database, (SELECT count(*)::int FROM public.schema_migration) AS migrations`);
    return { ok: true, ...rows[0] };
  });

  await registerRoutes(app, { demo: opts.demo });
  await registerV1(app); // the neutral Backend 1.2 API (Q-12), design/BUILD_EV001.md §3
  return app;
}
