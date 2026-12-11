// The thin server: one Fastify process, no database. Errors leave in one shape: { code, message, field?, side? }.
// An unexpected error gives the browser a fixed text; its detail goes to the server log only (S-07).
import Fastify from 'fastify';
import { BODY_LIMIT } from './config';
import { registerRoutes } from './routes';
import { AppError } from './shared/errors';
import { activeBackend, backendState, checkGeneration } from './adapters/switch';

// Routes the generation check does not apply to: the switch itself and what the screens read to learn the generation.
const FREE = ['/api/mode', '/api/health', '/api/backend'];

export async function buildApp(opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: BODY_LIMIT });
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) return reply.status(err.status).send({ code: err.code, message: err.message, field: err.field, side: err.side });
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) return reply.status(status).send({ code: (err as { code?: string }).code ?? 'BAD_REQUEST', message: (err as Error).message, side: 'app' });
    req.log.error(err);
    return reply.status(500).send({ code: 'SERVER_ERROR', message: 'The server met an unexpected error; the detail is in its log.', side: 'app' });
  });
  // Q-11: a screen opened before a switch never reaches the other backend (409 BACKEND_CHANGED)
  app.addHook('preHandler', async (req) => {
    const path = req.url.split('?')[0];
    if (!path.startsWith('/api/') || FREE.some((f) => path === f || path.startsWith(`${f}/`))) return;
    const sent = req.headers['x-backend-gen'];
    checkGeneration(req.method, typeof sent === 'string' && sent ? sent : undefined);
  });
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.url.startsWith('/api/')) {
      const st = backendState();
      reply.header('x-backend', st.backend);
      reply.header('x-backend-gen', st.generation);
    }
    return payload;
  });
  app.get('/api/health', async () => {
    const st = backendState();
    return { ok: true, database: 'none', backend: st.backend, generation: st.generation, ...(await activeBackend().health() as object) };
  });
  await registerRoutes(app);
  return app;
}
