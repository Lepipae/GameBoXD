import { API_BASE_URL } from './api';
import { assetUrl } from '../utils/basePath';

/** Portada local usada cuando el juego no tiene imagen o esta falla al cargar. */
export const IMAGEN_PLACEHOLDER = assetUrl('/img/placeholder-game.svg');

/** Host del CDN cuyas portadas sirve redimensionadas el backend. */
const HOST_CDN_PORTADAS = 'cdn2.steamgriddb.com';

/** Indica si el registro trae una imagen propia. */
export function tieneUrlImagen(url: unknown): url is string {
  return typeof url === 'string' && url.trim() !== '';
}

/**
 * Construye la URL optimizada de una portada, si procede.
 * Solo reescribe URLs del CDN permitido; el resto se devuelve tal cual.
 */
export function optimizarUrlImagen(
  url: string | null | undefined,
  ancho: number,
  alto?: number | null,
): string {
  const original = String(url ?? '').trim();
  if (original === '') return original;

  let destino: URL;
  try {
    destino = new URL(original);
  } catch {
    return original;
  }

  if (destino.hostname !== HOST_CDN_PORTADAS) {
    return original;
  }

  const recorte = alto && alto > 0 ? `&h=${alto}` : '';
  return `${API_BASE_URL}/imagenes?url=${encodeURIComponent(original)}&w=${ancho}${recorte}`;
}

/** Construye el srcset de anchos candidatos para un mismo original. */
export function construirSrcSet(
  url: string | null | undefined,
  anchos: number[],
): string {
  if (!tieneUrlImagen(url)) return '';
  const original = url.trim();
  const optimizada = optimizarUrlImagen(original, 300);
  if (optimizada === original) return '';
  return anchos
    .filter((ancho) => Number.isFinite(ancho) && ancho > 0)
    .map((ancho) => `${optimizarUrlImagen(original, ancho)} ${ancho}w`)
    .join(', ');
}
