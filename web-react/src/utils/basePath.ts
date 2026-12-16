/**
 * Utilidades para que la SPA funcione tanto en la raíz (desarrollo/tests)
 * como bajo una ruta base (GitHub Pages: /GameBoXD/).
 */

const BASE_URL = import.meta.env.BASE_URL ?? '/';

function normalizeBase(baseUrl: string): string {
  return (baseUrl || '/').replace(/\/+$/, '');
}

/** Ruta base para BrowserRouter, sin barra final (o '/' si se sirve en la raíz). */
export function routerBasename(baseUrl: string = BASE_URL): string {
  return normalizeBase(baseUrl) || '/';
}

/** Quita la ruta base de una ruta del navegador para obtener la ruta interna de la SPA. */
export function stripBasePath(path: string, baseUrl: string = BASE_URL): string {
  const base = normalizeBase(baseUrl);
  if (!base) return path || '/';
  if (path === base) return '/';
  if (path.startsWith(`${base}/`)) return path.slice(base.length) || '/';
  return path;
}

/** Construye la URL pública de un asset de public/ respetando la ruta base de Vite. */
export function assetUrl(path: string, baseUrl: string = BASE_URL): string {
  const base = normalizeBase(baseUrl);
  const cleanPath = path.replace(/^\/+/, '');
  return `${base}/${cleanPath}`;
}
