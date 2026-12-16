import type { Rol } from '../types/api';

export const TOKEN_KEY = 'jwt_token';
export const USER_KEY = 'currentUser';

/**
 * Sesión tal y como se guarda en sessionStorage.
 * Nunca contiene datos derivados de decodificar el JWT: el perfil se obtiene
 * de los endpoints /api/usuarios.
 */
export interface StoredUser {
  token?: string;
  miId?: number;
  nombre?: string;
  urlImagen?: string | null;
  rol?: Rol;
}

export function setSession(token: string | null | undefined, user: StoredUser | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }

  if (user) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    sessionStorage.removeItem(USER_KEY);
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function getToken(): string | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser(): StoredUser | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return !!getToken();
}
