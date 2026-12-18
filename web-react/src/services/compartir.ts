import { apiFetch, mensajeError } from './api';
import type { ResenaPublicaDTO } from '../types/api';

/** Error específico cuando la reseña pública no existe (404). */
export class ResenaNoEncontradaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResenaNoEncontradaError';
  }
}

/** Carga una reseña pública por el id de su entrada de lista. */
export async function cargarResenaPublica(id: string | number): Promise<ResenaPublicaDTO> {
  const response = await apiFetch(`/resenas/${encodeURIComponent(String(id))}`);
  if (response.status === 404) {
    const mensaje = await mensajeError(response, 'No existe ninguna reseña con ese enlace');
    throw new ResenaNoEncontradaError(mensaje);
  }
  if (!response.ok) {
    const mensaje = await mensajeError(response, 'No se pudo cargar la reseña');
    throw new Error(mensaje);
  }
  const datos = (await response.json()) as ResenaPublicaDTO;
  if (!datos || !datos.entrada || !datos.juego) {
    throw new Error('La reseña no contiene datos válidos');
  }
  return datos;
}
