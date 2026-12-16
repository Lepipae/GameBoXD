export type OrdenColeccion = 'recientes' | 'nombre-asc' | 'nombre-desc' | 'horas-desc' | 'horas-asc';

export interface RegistroColeccion {
  miId: number;
  nombre: string;
  desarrolladora?: string;
  horasJugadas?: number | string;
}

export const ORDEN_POR_DEFECTO: OrdenColeccion = 'recientes';

/** Normaliza texto: sin acentos, en minúsculas y sin espacios sobrantes. */
export function normalizarTexto(valor: unknown): string {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function compararNombres(a: unknown, b: unknown): number {
  return String(a ?? '').localeCompare(String(b ?? ''), 'es', { sensitivity: 'base' });
}

function horasDe(registro: { horasJugadas?: number | string }): number {
  const horas = Number(registro.horasJugadas);
  return Number.isFinite(horas) ? horas : 0;
}

/**
 * Filtra y ordena una copia de `registros` (función pura).
 * - El filtro busca en el título y en la desarrolladora.
 * - `recientes` conserva el orden original de la API.
 */
export function filtrarYOrdenarRegistros<T extends RegistroColeccion>(
  registros: T[],
  { texto = '', orden = ORDEN_POR_DEFECTO }: { texto?: string; orden?: string } = {},
): T[] {
  const consulta = normalizarTexto(texto);

  const visibles = consulta
    ? registros.filter((registro) =>
        normalizarTexto(`${registro.nombre ?? ''} ${registro.desarrolladora ?? ''}`).includes(consulta),
      )
    : registros;

  const ordenados = [...visibles];

  switch (orden) {
    case 'nombre-asc':
      ordenados.sort((a, b) => compararNombres(a.nombre, b.nombre) || a.miId - b.miId);
      break;
    case 'nombre-desc':
      ordenados.sort((a, b) => compararNombres(b.nombre, a.nombre) || a.miId - b.miId);
      break;
    case 'horas-desc':
      ordenados.sort((a, b) => horasDe(b) - horasDe(a) || compararNombres(a.nombre, b.nombre));
      break;
    case 'horas-asc':
      ordenados.sort((a, b) => horasDe(a) - horasDe(b) || compararNombres(a.nombre, b.nombre));
      break;
    default:
      break;
  }

  return ordenados;
}
