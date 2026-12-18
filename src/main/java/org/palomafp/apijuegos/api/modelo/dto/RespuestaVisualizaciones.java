package org.palomafp.apijuegos.api.modelo.dto;

/**
 * Respuesta de {@code POST /api/videojuegos/{miId}/visualizaciones}.
 *
 * @param visualizaciones Total actualizado tras incrementar la visualización.
 * @author Andrés López
 */
public record RespuestaVisualizaciones(long visualizaciones) {
}
