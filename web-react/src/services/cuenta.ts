import { apiFetch, mensajeError } from './api';
import { clearSession, getToken } from './session';

export type ResultadoEliminarCuenta = 'deleted' | 'session-expired' | 'error';

/**
 * Elimina la cuenta del usuario autenticado (DELETE /api/usuarios/me) y limpia
 * la sesión local. No toca el estado de React: el llamador debe refrescarlo.
 */
export async function eliminarCuenta(): Promise<ResultadoEliminarCuenta> {
  const token = getToken();
  if (!token) {
    clearSession();
    return 'session-expired';
  }

  try {
    const response = await apiFetch('/usuarios/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.ok || response.status === 404) {
      clearSession();
      return 'deleted';
    }
    if (response.status === 401) {
      clearSession();
      return 'session-expired';
    }

    const mensaje = await mensajeError(response, 'No se pudo eliminar la cuenta');
    console.error('Error eliminando cuenta:', mensaje);
    return 'error';
  } catch (error) {
    console.error('Error eliminando cuenta:', error);
    return 'error';
  }
}
