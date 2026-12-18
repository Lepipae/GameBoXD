package org.palomafp.apijuegos.api.modelo.dto;

/**
 * Perfil público de un usuario: datos visibles y su colección completa.
 *
 * <p>La colección se compone en el servidor con {@link ListaCompleta} para que
 * un visitante anónimo pueda consultar el perfil con una sola petición sin
 * acceder a los endpoints privados de lista.</p>
 *
 * @param usuario Datos públicos del usuario (id interno, nombre y avatar).
 * @param lista   Entradas, juegos y desarrolladoras de su colección.
 * @author Andrés López
 */
public record PerfilPublicoDTO(UsuarioPublicoDTO usuario, ListaCompleta lista) {
}
