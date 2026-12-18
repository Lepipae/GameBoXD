package org.palomafp.apijuegos.api.modelo.dto;

/**
 * Metadatos públicos de una lista de usuario para compartir.
 *
 * <p>Lo consume el prerender de rutas ({@code /lista/:nombre}) para montar la
 * tarjeta Open Graph y también lo puede usar cualquier cliente que necesite
 * un índice de listas públicas.</p>
 *
 * @param usuario      Datos públicos del dueño de la lista.
 * @param totalJuegos  Número de juegos en su lista.
 * @param horasJugadas Horas totales registradas en la lista.
 * @param portada      URL de la primera portada utilizable (o null).
 */
public record ListaCompartibleDTO(
        UsuarioPublicoDTO usuario,
        int totalJuegos,
        int horasJugadas,
        String portada
) {
}
