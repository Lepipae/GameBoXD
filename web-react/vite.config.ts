import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode, command }) => {
  // El proxy solo se usa en `npm run dev`. Por defecto apunta al backend local
  // de Spring Boot; se puede cambiar con VITE_DEV_PROXY_TARGET en .env.local.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8080';
  let outDir = resolve(process.cwd(), 'dist');
  // GitHub Pages sirve el proyecto en /GameBoXD/. El build y `vite preview`
  // (modo production) usan esa base; desarrollo y tests usan la raíz.
  const pagesBase = command === 'build' || mode === 'production';

  return {
    base: pagesBase ? '/GameBoXD/' : '/',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'gameboxd-pages-spa-fallback',
        apply: 'build',
        configResolved(config) {
          outDir = resolve(config.root, config.build.outDir);
        },
        closeBundle() {
          // GitHub Pages devuelve 404.html en rutas profundas; copiar la SPA
          // permite que BrowserRouter resuelva /GameBoXD/juego/2 o /miLista.
          copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html'));
        },
      },
    ],
    build: {
      target: 'es2020',
      rollupOptions: {
        output: {
          // React y el router cambian mucho menos que la app: su chunk con hash
          // propio se mantiene en caché entre despliegues.
          manualChunks(id) {
            // El helper de precarga de Vite lo comparten la entrada y las rutas
            // diferidas: debe vivir en el vendor para no arrastrar motion.
            if (id.includes('vite/preload-helper')) return 'vendor';
            if (id.includes('node_modules')) {
              // motion solo lo usa el selector de estado de Mi lista: se separa
              // del vendor para no cargarlo en el resto de rutas.
              if (/[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) {
                return 'motion';
              }
              return 'vendor';
            }
            return undefined;
          },
        },
      },
    },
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
