package org.palomafp.apijuegos.api.modelo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Datos que el usuario autenticado puede cambiar de su cuenta.
 *
 * <p>El avatar es siempre un enlace externo: no se suben archivos al servidor.
 * Un {@code urlImagen} nulo o vacío elimina la imagen actual.</p>
 *
 * @param nombre    Nuevo nombre visible del usuario.
 * @param urlImagen Enlace http(s) de la imagen de perfil, o null para quitarla.
 * @author Andrés López
 */
public record ActualizarPerfilRequest(
        @NotBlank @Size(max = 50) String nombre,
        @Size(max = 500) String urlImagen
) {
}
