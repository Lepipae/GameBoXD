package org.palomafp.apijuegos.api.modelo.dto;

/**
 * Resultado de actualizar la cuenta: perfil público y token renovado.
 *
 * <p>El nombre de usuario forma parte del JWT, así que al cambiarlo se emite
 * un token nuevo para que la sesión del cliente siga siendo válida sin volver
 * a pedir la contraseña.</p>
 *
 * @param jwt     Token JWT renovado para la sesión actual.
 * @param rol     Rol del usuario autenticado.
 * @param usuario Datos públicos actualizados.
 * @author Andrés López
 */
public record PerfilActualizadoDTO(String jwt, String rol, UsuarioPublicoDTO usuario) {
}
