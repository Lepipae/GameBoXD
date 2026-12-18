import { assetUrl } from './basePath';

/**
 * Construye la URL pública absoluta de una ruta interna de la SPA.
 * Respeta la ruta base de GitHub Pages (/GameBoXD/) en producción y la raíz
 * en desarrollo/tests.
 */
export function urlPublicaRuta(
  ruta: string,
  origen: string = typeof window !== 'undefined'
    ? window.location.origin
    : 'https://lepipae.github.io',
): string {
  const limpia = String(ruta ?? '').replace(/^\/+/, '');
  return `${origen.replace(/\/+$/, '')}${assetUrl(limpia)}`;
}

/** Ruta interna limpia de una reseña. */
export function rutaResena(id: string | number): string {
  return `/resena/${encodeURIComponent(String(id))}`;
}

/** Ruta interna limpia de una lista pública. */
export function rutaLista(nombre: string): string {
  return `/lista/${encodeURIComponent(nombre)}`;
}

/** URL absoluta de una reseña para compartir. */
export function urlResena(id: string | number, origen?: string): string {
  return urlPublicaRuta(`resena/${encodeURIComponent(String(id))}`, origen);
}

/** URL absoluta de una lista pública para compartir. */
export function urlLista(nombre: string, origen?: string): string {
  return urlPublicaRuta(`lista/${encodeURIComponent(nombre)}`, origen);
}
