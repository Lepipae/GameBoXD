/**
 * Formatea una fecha ISO AAAA-MM-DD como DD/MM/AAAA sin depender de zonas
 * horarias (evita que un día cambie al convertir a Date en otro huso).
 */
export function formatearFecha(iso?: string | null): string {
  if (!iso) return '';
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!coincidencia) return iso;
  const [, anio, mes, dia] = coincidencia;
  return `${dia}/${mes}/${anio}`;
}
