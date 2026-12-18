/**
 * Contratos de la API de GameBoXD.
 * Mapeados 1:1 desde los records/clases de
 * `org.palomafp.apijuegos.api.modelo.dto`, `modelo.enums` y `modelo`.
 */

export type Estado = 'noEmpezado' | 'empezado' | 'terminado';

export type Rol = 'administrador' | 'usuarioNormal';

/** Órdenes disponibles en GET /api/videojuegos/pagina */
export type OrdenBusqueda = 'relevancia' | 'alfabetico' | 'fecha-salida';

/** POST /api/auth/login */
export interface AuthRequest {
  nombre: string;
  contrasenia: string;
}

/** Respuesta 200 de POST /api/auth/login (AuthResponse.java). `rol` viaja desde el backend para saber qué vistas mostrar. */
export interface AuthResponse {
  jwt: string;
  rol?: Rol;
}

/** Cuerpo común de todos los errores (RespuestaError.java) */
export interface RespuestaError {
  error: string;
  status: number;
  timestamp: string;
}

/** Perfil público (UsuarioPublicoDTO.java) */
export interface UsuarioPublicoDTO {
  miId: number;
  nombre: string;
  urlImagen: string | null;
}

/**
 * Usuario completo tal y como lo serializa el backend (Usuario.java).
 * `contrasenia` es WRITE_ONLY: se envía al registrar, nunca llega en respuestas.
 * `creadoEn` / `actualizadoEn` son READ_ONLY.
 */
export interface Usuario {
  id?: string;
  miId: number;
  nombre: string;
  urlImagen?: string | null;
  contrasenia?: string;
  rol?: Rol;
  creadoEn?: string;
  actualizadoEn?: string;
}

/** Proyección ligera de un juego (ResumenVideojuego.java) */
export interface ResumenVideojuego {
  id?: string;
  miId: number;
  nombre: string;
  urlImagen: string | null;
  notaMedia: number;
  idDesarrolladora: number;
  tags: string[];
}

/** Documento completo de Videojuego.java */
export interface Videojuego {
  id?: string;
  miId: number;
  nombre: string;
  descripcion: string;
  urlImagen: string | null;
  notaMedia: number;
  idDesarrolladora: number;
  tags: string[];
  fechaSalida?: string | null;
  visualizaciones?: number;
  creadoEn?: string;
  actualizadoEn?: string;
}

/** Página de resultados de GET /api/videojuegos/pagina (PaginaVideojuegos.java) */
export interface PaginaVideojuegos {
  content: ResumenVideojuego[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** ConteoJuego.java */
export interface ConteoJuego {
  idVideojuego: number;
  total: number;
}

/** ResumenDesarrolladora.java */
export interface ResumenDesarrolladora {
  miId: number;
  nombre: string;
}

/** Desarrolladora.java */
export interface Desarrolladora {
  id?: string;
  miId: number;
  urlImagen: string | null;
  nombre: string;
  pais: string;
  creadoEn?: string;
  actualizadoEn?: string;
}

/** EntradaLista.java */
export interface EntradaLista {
  id?: string;
  miId: number;
  horasJugadas: number;
  nota: number;
  resenya: string | null;
  estado: Estado;
  idVideojuego: number;
  idUsuario: number;
  creadoEn?: string;
  actualizadoEn?: string;
}

/** FichaJuego.java — GET /api/ficha/{miId} */
export interface FichaJuego {
  juego: Videojuego;
  desarrolladora: Desarrolladora | null;
  resenyas: EntradaLista[];
  autores: UsuarioPublicoDTO[];
}

/** ListaCompleta.java — GET /api/lista/{miId}/ficha */
export interface ListaCompleta {
  entradas: EntradaLista[];
  juegos: ResumenVideojuego[];
  desarrolladoras: ResumenDesarrolladora[];
}

/** Payload de POST /api/lista (alta o edición de una entrada) */
export interface EntradaListaPayload {
  id?: string | null;
  miId: number;
  horasJugadas: number;
  nota: number;
  resenya: string;
  estado: Estado;
  idVideojuego: number;
  idUsuario: number;
}

/** GET /api/usuarios/perfil/{nombre} — perfil público con su colección */
export interface PerfilPublicoDTO {
  usuario: UsuarioPublicoDTO;
  lista: ListaCompleta;
}

/** GET /api/resenas/{miId} — reseña pública con su juego y autor */
export interface ResenaPublicaDTO {
  entrada: EntradaLista;
  juego: ResumenVideojuego;
  desarrolladora: ResumenDesarrolladora | null;
  autor: UsuarioPublicoDTO;
}

/** GET /api/compartir/listas — metadatos de una lista pública para compartir */
export interface ListaCompartibleDTO {
  usuario: UsuarioPublicoDTO;
  totalJuegos: number;
  horasJugadas: number;
  portada: string | null;
}

/** Body de PUT /api/usuarios/me */
export interface ActualizarPerfilPayload {
  nombre: string;
  urlImagen: string | null;
}

/** Respuesta de PUT /api/usuarios/me (incluye JWT renovado) */
export interface PerfilActualizadoDTO {
  jwt: string;
  rol?: Rol;
  usuario: UsuarioPublicoDTO;
}

/** Body de PUT /api/usuarios/me/password */
export interface CambiarContraseniaPayload {
  contraseniaActual: string;
  contraseniaNueva: string;
}

/** Payload de POST /api/usuarios (registro). `rol` es @NotNull en Usuario.java; el backend lo fuerza a usuarioNormal. */
export interface RegistroPayload {
  nombre: string;
  contrasenia: string;
  urlImagen?: string | null;
  rol: Rol;
  miId: number;
}

/** Payload de POST /api/videojuegos */
export interface VideojuegoPayload {
  nombre: string;
  descripcion: string;
  urlImagen: string;
  notaMedia: number;
  idDesarrolladora: number;
  tags: string[];
  fechaSalida?: string | null;
}

/** Payload de PUT /api/videojuegos/{miId} (solo administradores) */
export interface VideojuegoEdicionPayload {
  nombre: string;
  descripcion: string;
  urlImagen: string | null;
  notaMedia: number;
  idDesarrolladora: number;
  tags: string[];
  fechaSalida: string | null;
}

/** Payload de POST /api/desarrolladoras */
export interface DesarrolladoraPayload {
  nombre: string;
  pais: string;
  urlImagen: string | null;
}

/** GET /api/ping */
export interface PingResponse {
  status: string;
  servicio: string;
  hora: string;
}
