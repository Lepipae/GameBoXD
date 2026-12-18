package org.palomafp.apijuegos.api.modelo.dto;

import org.palomafp.apijuegos.api.modelo.EntradaLista;

/**
 * Reseña pública de un usuario junto con el juego y el autor.
 *
 * <p>La usan la página propia de la reseña ({@code /resena/:id}) y el
 * generador de tarjetas Open Graph. Solo se devuelve para entradas con texto
 * de reseña no vacío y datos públicos de autor, juego y estudio.</p>
 *
 * @param entrada        Entrada de la lista con nota, horas, estado y texto.
 * @param juego          Resumen del videojuego reseñado.
 * @param desarrolladora Estudio del juego (null si no tiene).
 * @param autor          Datos públicos del autor de la reseña.
 */
public record ResenaPublicaDTO(
        EntradaLista entrada,
        ResumenVideojuego juego,
        ResumenDesarrolladora desarrolladora,
        UsuarioPublicoDTO autor
) {
}
