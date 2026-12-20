import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('../..', import.meta.url)), '');
  const target = process.env.API_PROXY_TARGET ?? env.API_PROXY_TARGET ?? 'http://127.0.0.1:3001';
  return {
    plugins: [react()],
    server: {
      host: process.env.HOST ?? env.HOST ?? '0.0.0.0',
      port: Number(process.env.WEB_PORT ?? env.WEB_PORT ?? 5173),
      strictPort: true,
      ...(mode === 'vercel' ? {} : { proxy: { '/api': { target }, '/socket.io': { target, ws: true } } }),
    },
  };
});
