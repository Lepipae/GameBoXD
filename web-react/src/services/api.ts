/**
 * Cliente HTTP de GameBoXD.
 *
 * - En desarrollo (`npm run dev`) sin VITE_API_URL la base es `/api`, que Vite
 *   reenvía al backend local (proxy de vite.config.ts). Evita CORS y no compite
 *   contra producción.
 * - En producción (y en tests) sin variables usa las mismas bases que
 *   `web/recursos/api.js`: Render como primaria y code.run como alternativa.
 * - URLs configurables con VITE_API_URL (primaria) y VITE_API_URL_ALT
 *   (alternativa).
 * - Las lecturas (GET/HEAD) compiten entre primaria y alternativa con
 *   `Promise.any`: gana la primera respuesta correcta. Las escrituras van solo
 *   a la primaria para no duplicar altas/borrados si las dos responden.
 * - Cabecera Authorization: Bearer <token> cuando se pasa `token`.
 * - Errores legibles desde RespuestaError { error, status, timestamp }.
 */

const DEFAULT_PRIMARY = 'https://gameboxd-2nio.onrender.com/api';
const DEFAULT_ALTERNATE = 'https://p01--gameboxd--g8wgdjwpxknm.code.run/api';
const DEV_PROXY_BASE = '/api';

const normalize = (url: string) => url.replace(/\/+$/, '');

export interface ApiEnv {
  DEV?: boolean;
  MODE?: string;
  VITE_API_URL?: string;
  VITE_API_URL_ALT?: string;
}

export interface ApiBases {
  primary: string;
  alternate: string;
}

/** Resuelve las bases de la API según el entorno de ejecución. */
export function resolveApiBases(env: ApiEnv): ApiBases {
  const useDevProxy = Boolean(env.DEV) && env.MODE !== 'test';
  const primary = normalize(env.VITE_API_URL || (useDevProxy ? DEV_PROXY_BASE : DEFAULT_PRIMARY));
  const alternate = normalize(
    env.VITE_API_URL_ALT || (!env.VITE_API_URL && !useDevProxy ? DEFAULT_ALTERNATE : ''),
  );
  return { primary, alternate };
}

const bases = resolveApiBases(import.meta.env ?? {});

export const API_BASE_URL: string = bases.primary;
export const API_BASE_URL_ALT: string = bases.alternate;

/** Indica si una URL pertenece a alguna de las bases configuradas. */
export function isApiUrl(url: string): boolean {
  return url.startsWith(API_BASE_URL) || (!!API_BASE_URL_ALT && url.startsWith(API_BASE_URL_ALT));
}

export interface ApiRequestOptions extends Omit<RequestInit, 'headers'> {
  token?: string | null;
  headers?: Record<string, string>;
}

/**
 * Ejecuta una petición contra la API.
 * En lecturas con base alternativa configurada corre ambas URLs en paralelo y
 * devuelve la primera respuesta que llegue. En tests (MODE=test) se usa una
 * sola URL para que las aserciones de número de peticiones sean deterministas.
 */
export function apiFetch(path: string, options: ApiRequestOptions = {}): Promise<Response> {
  const { token, headers: extraHeaders, ...init } = options;
  const headers: Record<string, string> = { ...(extraHeaders ?? {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (init.body && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json';
  }
  const fetchInit: RequestInit = { ...init, headers };

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const primaryUrl = `${API_BASE_URL}${normalizedPath}`;
  const method = (fetchInit.method || 'GET').toUpperCase();
  const canRace =
    API_BASE_URL_ALT !== '' &&
    API_BASE_URL_ALT !== API_BASE_URL &&
    (method === 'GET' || method === 'HEAD') &&
    import.meta.env.MODE !== 'test';

  if (!canRace) {
    return fetch(primaryUrl, fetchInit);
  }

  const alternateUrl = `${API_BASE_URL_ALT}${normalizedPath}`;
  if (fetchInit.signal) {
    return Promise.any([fetch(primaryUrl, fetchInit), fetch(alternateUrl, fetchInit)]);
  }
  // Al ganar una base se cancela la petición perdedora para no seguir
  // descargando su cuerpo en segundo plano.
  const primaryController = new AbortController();
  const alternateController = new AbortController();
  let settled = false;
  const primaryPromise = fetch(primaryUrl, { ...fetchInit, signal: primaryController.signal }).then(
    (response) => {
      if (!settled) {
        settled = true;
        alternateController.abort();
      }
      return response;
    },
  );
  const alternatePromise = fetch(alternateUrl, {
    ...fetchInit,
    signal: alternateController.signal,
  }).then((response) => {
    if (!settled) {
      settled = true;
      primaryController.abort();
    }
    return response;
  });
  return Promise.any([primaryPromise, alternatePromise]);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Extrae un mensaje legible de una respuesta de error.
 * Contrato: { "error": "mensaje", "status": n, "timestamp": "..." }.
 */
export async function mensajeError(response: Response, porDefecto: string): Promise<string> {
  try {
    const cuerpo = (await response.json()) as Partial<{ error: string }>;
    if (cuerpo && typeof cuerpo.error === 'string' && cuerpo.error.trim() !== '') {
      return cuerpo.error;
    }
  } catch {
    // La respuesta no traía JSON (o ya se había consumido).
  }
  try {
    const texto = await response.text();
    if (texto && texto.trim() !== '') {
      return texto.trim();
    }
  } catch {
    // Sin cuerpo legible.
  }
  return porDefecto;
}

/** Realiza una petición autenticada opcional y devuelve el JSON tipado. */
export async function apiJson<T>(
  path: string,
  options: ApiRequestOptions = {},
  defaultError = 'Error de conexión con el servidor',
): Promise<T> {
  const response = await apiFetch(path, options);
  if (!response.ok) {
    const mensaje = await mensajeError(response, defaultError);
    throw new ApiError(mensaje, response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const texto = await response.text();
  if (!texto) {
    return undefined as T;
  }
  return JSON.parse(texto) as T;
}
