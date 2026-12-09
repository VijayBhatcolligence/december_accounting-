// Starts the TEST DOUBLE of Aryan's engine on port 8000, to show our app on it before the real engine runs.
// npx tsx test/fake_engine_server.ts   (then start our server with ENGINE_URL=http://127.0.0.1:8000)
import { startFakeEngine } from './fake_engine';
const f = await startFakeEngine(Number(process.env.FAKE_ENGINE_PORT ?? 8000));
console.log(`engine test double at ${f.url} (not the real engine)`);
