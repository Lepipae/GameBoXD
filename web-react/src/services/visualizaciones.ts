import { apiFetch } from './api';

/** Respuesta de POST /api/videojuegos/{miId}/visualizaciones. */
interface RespuestaVisualizaciones {
  visualizaciones?: number;
}

/**
 * Registra una visualización de la ficha y devuelve el total actualizado.
 * Es best-effort: si falla la red o la API, devuelve null y no rompe la ficha.
 */
export async function registrarVisualizacion(
  idJuego: string | number,
): Promise<number | null> {
  try {
    const response = await apiFetch(
      `/videojuegos/${encodeURIComponent(String(idJuego))}/visualizaciones`,
      { method: 'POST' },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as RespuestaVisualizaciones;
    return typeof data.visualizaciones === 'number' && Number.isFinite(data.visualizaciones)
      ? data.visualizaciones
      : null;
  } catch {
    return null;
  }
}
