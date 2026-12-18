import { apiFetch, apiJson, mensajeError } from './api';
import type {
  ActualizarPerfilPayload,
  CambiarContraseniaPayload,
  PerfilActualizadoDTO,
  PerfilPublicoDTO,
} from '../types/api';

/** Error específico cuando el perfil público no existe (404). */
export class PerfilNoEncontradoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PerfilNoEncontradoError';
  }
}

/** Carga el perfil público de un usuario junto con su colección. */
export async function cargarPerfilPublico(nombre: string): Promise<PerfilPublicoDTO> {
  const response = await apiFetch(`/usuarios/perfil/${encodeURIComponent(nombre)}`);
  if (response.status === 404) {
    const mensaje = await mensajeError(response, 'No existe ningun usuario con ese nombre');
    throw new PerfilNoEncontradoError(mensaje);
  }
  if (!response.ok) {
    const mensaje = await mensajeError(response, 'No se pudo cargar el perfil');
    throw new Error(mensaje);
  }
  const datos = (await response.json()) as PerfilPublicoDTO;
  return {
    usuario: datos.usuario,
    lista: {
      entradas: Array.isArray(datos.lista?.entradas) ? datos.lista.entradas : [],
      juegos: Array.isArray(datos.lista?.juegos) ? datos.lista.juegos : [],
      desarrolladoras: Array.isArray(datos.lista?.desarrolladoras)
        ? datos.lista.desarrolladoras
        : [],
    },
  };
}

/** Actualiza nombre y avatar (enlace externo) del usuario autenticado. */
export function actualizarPerfil(
  datos: ActualizarPerfilPayload,
  token: string | null,
): Promise<PerfilActualizadoDTO> {
  return apiJson<PerfilActualizadoDTO>(
    '/usuarios/me',
    {
      method: 'PUT',
      token,
      body: JSON.stringify(datos),
    },
    'No se pudo actualizar el perfil',
  );
}

/** Cambia la contraseña comprobando la contraseña actual en el backend. */
export function cambiarContrasenia(
  datos: CambiarContraseniaPayload,
  token: string | null,
): Promise<void> {
  return apiJson<void>(
    '/usuarios/me/password',
    {
      method: 'PUT',
      token,
      body: JSON.stringify(datos),
    },
    'No se pudo cambiar la contraseña',
  );
}
