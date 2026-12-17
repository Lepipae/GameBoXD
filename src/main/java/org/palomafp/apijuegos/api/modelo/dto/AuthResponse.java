package org.palomafp.apijuegos.api.modelo.dto;

/**
 * Data Transfer Object (DTO) para manejar las respuestas de inicio de sesión exitoso.
 * Contiene el token JWT generado para que el cliente lo utilice en futuras peticiones.
 *
 * <p>Como {@code record}, el token se expone con {@code jwt()} y no puede cambiarse
 * después de emitido. También viaja el rol del propio usuario para que el
 * cliente sepa qué vistas mostrar sin decodificar el JWT; la autorización real
 * de cada operación la sigue validando el backend en cada petición.</p>
 *
 * @param jwt Token JWT generado tras una autenticación exitosa.
 * @param rol Rol del usuario autenticado ({@code administrador} o {@code usuarioNormal}).
 * @author Andrés López
 */
public record AuthResponse(String jwt, String rol) {
}
