import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The screens call /api/...; in development Vite forwards them to the server (npm run dev in app/server, port 4100).
export default defineConfig({
  plugins: [react()],
  server: { port: 5180, proxy: { '/api': `http://localhost:${process.env.SERVER_PORT ?? 4100}` } },
});
