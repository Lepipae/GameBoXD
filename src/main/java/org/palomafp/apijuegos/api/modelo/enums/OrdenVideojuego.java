package org.palomafp.apijuegos.api.modelo.enums;

import java.util.Locale;

/**
 * Órdenes disponibles para el listado paginado de videojuegos.
 *
 * <p>El valor externo (parámetro {@code orden}) usa minúsculas y guiones para
 * que la URL sea legible y estable.</p>
 *
 * @author Andrés López
 */
public enum OrdenVideojuego {

    /** Relevancia: puntuación del índice de texto si hay búsqueda; si no, popularidad y nota. */
    RELEVANCIA("relevancia"),

    /** Alfabético A-Z por nombre, sin distinguir mayúsculas ni acentos. */
    ALFABETICO("alfabetico"),

    /** Fecha de salida de más reciente a más antigua; los juegos sin fecha van al final. */
    FECHA_SALIDA("fecha-salida");

    private final String valor;

    /**
     * Constructor del enum con su valor externo.
     *
     * @param valor Texto que viaja en la query string.
     */
    OrdenVideojuego(String valor) {
        this.valor = valor;
    }

    /**
     * Devuelve el valor externo del orden.
     *
     * @return Valor listo para la query string.
     */
    public String getValor() {
        return valor;
    }

    /**
     * Interpreta el parámetro {@code orden} de la petición.
     *
     * @param valor Texto recibido; null o vacío usa {@link #RELEVANCIA}.
     * @return Orden reconocido.
     * @throws IllegalArgumentException Si el texto no corresponde a ningún orden.
     */
    public static OrdenVideojuego desde(String valor) {
        if (valor == null || valor.isBlank()) {
            return RELEVANCIA;
        }
        String normalizado = valor.trim().toLowerCase(Locale.ROOT);
        for (OrdenVideojuego orden : values()) {
            if (orden.valor.equals(normalizado)) {
                return orden;
            }
        }
        throw new IllegalArgumentException(
                "Orden no valido. Usa relevancia, alfabetico o fecha-salida");
    }
}
