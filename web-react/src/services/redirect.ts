/**
 * Gestión de la URL de retorno después del login.
 * Porte de web/recursos/redirect.js adaptado a rutas de la SPA.
 * Solo se aceptan rutas relativas del mismo origen (sin protocolo, sin host,
 * sin traversal) para evitar open redirects.
 */

import { stripBasePath } from '../utils/basePath';

const STORAGE_KEY = 'gameboxd_return_url';
export const DEFAULT_URL = '/';

function quitarBaseDeRuta(valor: string, baseUrl?: string): string {
  const corte = valor.search(/[?#]/);
  if (corte === -1) return stripBasePath(valor, baseUrl);
  return `${stripBasePath(valor.slice(0, corte), baseUrl)}${valor.slice(corte)}`;
}

/** Comprueba si una URL es una ruta relativa segura del mismo origen. */
export function esRutaRelativaSegura(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const valor = url.trim();
  if (valor === '') return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(valor)) return false;
  if (valor.startsWith('//')) return false;
  if (valor.includes('..')) return false;
  return true;
}

function obtenerParametroNext(search: string): string | null {
  try {
    return new URLSearchParams(search).get('next');
  } catch {
    return null;
  }
}

/**
 * Devuelve la ruta a la que redirigir tras un login exitoso.
 * Prioridad: ?next= válido → document.referrer del mismo origen → '/'.
 */
export function getLoginRedirectUrl(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
  referrer: string = typeof document !== 'undefined' ? document.referrer : '',
  baseUrl?: string,
): string {
  const next = obtenerParametroNext(search);
  if (next && esRutaRelativaSegura(next)) {
    const ruta = quitarBaseDeRuta(next, baseUrl);
    if (esRutaRelativaSegura(ruta)) return ruta || DEFAULT_URL;
  }

  if (referrer) {
    try {
      const url = new URL(referrer);
      const currentOrigin =
        typeof window !== 'undefined' ? window.location.origin : url.origin;
      if (url.origin === currentOrigin) {
        const ruta = `${stripBasePath(url.pathname, baseUrl)}${url.search}`;
        if (esRutaRelativaSegura(ruta)) return ruta || DEFAULT_URL;
      }
    } catch {
      // Referrer no parseable: se ignora.
    }
  }

  return DEFAULT_URL;
}

/** Guarda la ruta actual (o una dada) antes de redirigir al login. */
export function saveReturnUrl(url?: string, baseUrl?: string): string | null {
  const ruta =
    url !== undefined
      ? quitarBaseDeRuta(url, baseUrl)
      : typeof window !== 'undefined'
        ? `${stripBasePath(window.location.pathname, baseUrl)}${window.location.search}`
        : '';
  if (esRutaRelativaSegura(ruta)) {
    sessionStorage.setItem(STORAGE_KEY, ruta);
    return ruta;
  }
  return null;
}

export function getReturnUrl(): string | null {
  return sessionStorage.getItem(STORAGE_KEY);
}

export function clearReturnUrl(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
