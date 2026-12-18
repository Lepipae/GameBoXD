import { apiFetch } from './api';
import type { UsuarioPublicoDTO } from '../types/api';

export const USUARIO_ANONIMO = 'Usuario Anónimo';

/**
 * Resuelve varios autores de reseña en UNA sola petición de lote
 * (`GET /api/usuarios/lote?ids=...`) y rellena el caché compartido.
 * Sustituye al patrón N+1 de una petición por usuario.
 */
export async function cargarUsuariosEnLote(
  idsUsuarios: number[],
  cache: Map<number, string>,
  perfiles?: Map<number, UsuarioPublicoDTO>,
): Promise<void> {
  const pendientes = idsUsuarios.filter((id) => !cache.has(id));
  if (pendientes.length === 0) return;

  try {
    const response = await apiFetch(`/usuarios/lote?ids=${pendientes.join(',')}`);
    if (!response.ok) {
      throw new Error(`Error ${response.status} al cargar los autores`);
    }
    const usuarios = (await response.json()) as UsuarioPublicoDTO[];
    const encontrados = new Set<number>();

    for (const usuario of Array.isArray(usuarios) ? usuarios : []) {
      if (!usuario) continue;
      cache.set(usuario.miId, usuario.nombre);
      perfiles?.set(usuario.miId, usuario);
      encontrados.add(usuario.miId);
    }

    for (const id of pendientes) {
      if (!encontrados.has(id)) {
        cache.set(id, USUARIO_ANONIMO);
      }
    }
  } catch (error) {
    console.error('Error cargando autores de reseñas:', error);
    for (const id of pendientes) {
      cache.set(id, USUARIO_ANONIMO);
    }
  }
}
