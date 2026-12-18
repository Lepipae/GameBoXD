package org.palomafp.apijuegos.api.modelo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Petición para cambiar la contraseña del usuario autenticado.
 *
 * <p>Exige la contraseña actual para que un token robado no baste para
 * bloquear la cuenta del dueño.</p>
 *
 * @param contraseniaActual Contraseña que el usuario usa ahora.
 * @param contraseniaNueva  Contraseña nueva (mínimo 8 caracteres).
 * @author Andrés López
 */
public record CambiarContraseniaRequest(
        @NotBlank @Size(min = 8, max = 100) String contraseniaActual,
        @NotBlank @Size(min = 8, max = 100) String contraseniaNueva
) {
}
