import { buildApp } from './app';
import { ENGINE_STANDIN, ENGINE_STANDIN_PORT, ENGINE_URL, HOST, PNC_SOURCE, PNC_URL, PORT, START_BACKEND } from './config';

if (PNC_SOURCE === 'double' && !ENGINE_STANDIN) {
  // Q-21: on Backend 1.1 party data comes only from Shivaprasad's APIs; the P&C test double never stands in for them
  console.error('PNC_SOURCE=double is allowed only with ENGINE_STANDIN=on (the test double). Remove it to use the hosted P&C.');
  process.exit(1);
}
if (ENGINE_STANDIN) {
  // The engine's TEST DOUBLE (not Aryan's engine): started here so the screens can be shown before the real one runs.
  const { startFakeEngine } = await import('../test/fake_engine');
  const f = await startFakeEngine(ENGINE_STANDIN_PORT);
  console.log(`ENGINE_STANDIN: the engine's test double runs at ${f.url} (NOT the real engine)`);
}

const app = await buildApp({ logger: true });
await app.listen({ port: PORT, host: HOST }); // 127.0.0.1 unless HOST is set for a deliberate LAN demo (Q-23)
app.log.info(`Tally maker server on http://${HOST}:${PORT} · no database · starts on BACKEND=${START_BACKEND} · engine ${ENGINE_URL || '(not set)'} · P&C ${PNC_SOURCE === 'double' ? 'TEST DOUBLE' : PNC_URL || '(not set)'}`);
if (HOST !== '127.0.0.1' && HOST !== 'localhost' && HOST !== '::1') app.log.warn(`HOST=${HOST}: the server answers other machines. Nothing asks who you are (no sign-in yet, Q-24).`);
