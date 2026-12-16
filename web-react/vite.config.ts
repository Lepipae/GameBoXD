import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // El proxy solo se usa en `npm run dev`. Por defecto apunta al backend local
  // de Spring Boot; se puede cambiar con VITE_DEV_PROXY_TARGET en .env.local.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8080';

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: {
        // Las peticiones a /api salen del mismo origen que la app y Vite las
        // reenvía al backend local. Se quita la cabecera Origin para que Spring
        // Security no aplique su whitelist de CORS a una petición ya proxeada
        // (sin esto, los POST/DELETE del navegador devuelven 403).
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.removeHeader('origin');
            });
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      css: false,
    },
  };
});
