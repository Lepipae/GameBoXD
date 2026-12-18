import { apiFetch } from './api';
import type { EntradaLista } from '../types/api';

/**
 * Caché en memoria de los ids de videojuegos de la lista de cada usuario.
 * Evita pedir `/lista/{miId}` completo en cada ficha solo para saber si el
 * juego ya está en la lista. Se refresca al cargar la colección y al añadir o
 * eliminar juegos, y se limpia al iniciar o cerrar sesión.
 */
const TTL_MS = 120_000;

interface EntradaCacheLista {
  promesa: Promise<Set<number>>;
  creada: number;
}

const cache = new Map<number, EntradaCacheLista>();

function idsDeEntradas(entradas: EntradaLista[]): Set<number> {
  const ids = new Set<number>();
  for (const entrada of Array.isArray(entradas) ? entradas : []) {
    const id = parseInt(String(entrada.idVideojuego), 10);
    if (Number.isFinite(id)) ids.add(id);
  }
  return ids;
}

export function obtenerIdsLista(
  idUsuario: number,
  token: string | null = null,
): Promise<Set<number>> {
  const ahora = Date.now();
  const existente = cache.get(idUsuario);
  if (existente && ahora - existente.creada < TTL_MS) {
    return existente.promesa;
  }

  const promesa = apiFetch(`/lista/${idUsuario}`, { token })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error('Error al obtener la lista del usuario');
      }
      const lista = (await response.json()) as EntradaLista[];
      return idsDeEntradas(lista);
    })
    .catch((error) => {
      cache.delete(idUsuario);
      throw error;
    });

  cache.set(idUsuario, { promesa, creada: ahora });
  return promesa;
}

/** Sincroniza la caché con las entradas de `/lista/{id}/ficha`. */
export function actualizarIdsListaDesdeEntradas(
  idUsuario: number,
  entradas: EntradaLista[],
): void {
  cache.set(idUsuario, {
    promesa: Promise.resolve(idsDeEntradas(entradas)),
    creada: Date.now(),
  });
}

/** Añade o quita un juego de la caché de la lista del usuario. */
export function marcarIdLista(
  idUsuario: number,
  idVideojuego: number,
  enLista: boolean,
): void {
  const existente = cache.get(idUsuario);
  if (!existente) return;

  const promesa = existente.promesa
    .then((ids) => {
      if (enLista) ids.add(idVideojuego);
      else ids.delete(idVideojuego);
      return ids;
    })
    .catch(() => {
      const ids = new Set<number>();
      if (enLista) ids.add(idVideojuego);
      return ids;
    });

  cache.set(idUsuario, { promesa, creada: existente.creada });
}

export function limpiarCacheLista(): void {
  cache.clear();
}
