import { apiFetch } from './api';
import type { ResumenVideojuego } from '../types/api';

/**
 * Caché de la portada (juego con más reseñas y recomendaciones) con un TTL
 * corto. Volver a la portada dentro de ese tiempo no repite las peticiones.
 */
const TTL_MS = 120_000;

interface CachePortada<T> {
  valor: T;
  expira: number;
}

let cacheHero: CachePortada<ResumenVideojuego> | null = null;
let cacheRecomendaciones: CachePortada<ResumenVideojuego[]> | null = null;

export function limpiarCachePortada(): void {
  cacheHero = null;
  cacheRecomendaciones = null;
}

export async function cargarHeroPortada(): Promise<ResumenVideojuego> {
  if (cacheHero && cacheHero.expira > Date.now()) {
    return cacheHero.valor;
  }

  const response = await apiFetch('/videojuegos/mas-resenyas');
  if (!response.ok) {
    throw new Error('Todavia no hay ninguna entrada de lista');
  }
  const juego = (await response.json()) as ResumenVideojuego;
  if (!juego || juego.miId === undefined || juego.miId === null) {
    throw new Error('La API no devolvio ningun juego');
  }

  cacheHero = { valor: juego, expira: Date.now() + TTL_MS };
  return juego;
}

export async function cargarRecomendacionesPortada(): Promise<ResumenVideojuego[]> {
  if (cacheRecomendaciones && cacheRecomendaciones.expira > Date.now()) {
    return cacheRecomendaciones.valor;
  }

  const response = await apiFetch('/videojuegos/recomendaciones?limit=4');
  if (!response.ok) {
    throw new Error('Error de red al intentar obtener las recomendaciones');
  }
  const data = await response.json();
  const valor = Array.isArray(data) ? (data as ResumenVideojuego[]) : [];

  cacheRecomendaciones = { valor, expira: Date.now() + TTL_MS };
  return valor;
}
