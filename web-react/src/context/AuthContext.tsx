import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthResponse, Rol, UsuarioPublicoDTO } from '../types/api';
import { apiFetch } from '../services/api';
import { limpiarCacheLista } from '../services/lista';
import {
  clearSession,
  getCurrentUser,
  getToken,
  setSession,
  type StoredUser,
} from '../services/session';

export interface LoginResult {
  token: string;
  user: StoredUser | null;
}

interface AuthContextValue {
  user: StoredUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (nombre: string, contrasenia: string) => Promise<LoginResult | null>;
  logout: () => void;
  clearAuth: () => void;
  refreshProfile: () => Promise<StoredUser | null>;
  updateSession: (perfil: UsuarioPublicoDTO, jwt?: string | null, rol?: Rol) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Proveedor de sesión. La sesión se apoya en sessionStorage (jwt_token y
 * currentUser) y en los endpoints del backend. Nunca se decodifica el JWT en
 * el cliente: el miId y el nombre salen del perfil devuelto por la API.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getToken());
  const [user, setUser] = useState<StoredUser | null>(() => getCurrentUser());

  const login = useCallback(
    async (nombre: string, contrasenia: string): Promise<LoginResult | null> => {
      const response = await apiFetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, contrasenia }),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as AuthResponse;
      const jwt = data.jwt;

      let perfil: StoredUser | null = null;
      try {
        const profileResponse = await apiFetch(
          `/usuarios/nombre/${encodeURIComponent(nombre)}`,
        );
        if (profileResponse.ok) {
          const userProfile = (await profileResponse.json()) as UsuarioPublicoDTO;
          perfil = {
            token: jwt,
            miId: userProfile.miId,
            nombre: userProfile.nombre,
            urlImagen: userProfile.urlImagen ?? null,
            // El backend devuelve el rol del propio usuario en el login; el
            // perfil público no lo expone y el JWT nunca se decodifica aquí.
            ...(data.rol ? { rol: data.rol } : {}),
          };
        }
      } catch (profileError) {
        console.error('Error fetching user profile during login:', profileError);
      }

      limpiarCacheLista();
      setSession(jwt, perfil);
      setToken(jwt || null);
      setUser(perfil);
      return { token: jwt, user: perfil };
    },
    [],
  );

  /**
   * Completa el perfil (miId) desde /usuarios/nombre/{nombre} usando el nombre
   * guardado en la sesión. Sirve de respaldo si el perfil no se pudo cargar en
   * el login; nunca parsea el token.
   */
  const refreshProfile = useCallback(async (): Promise<StoredUser | null> => {
    const currentToken = getToken();
    const currentUser = getCurrentUser();
    const nombre = currentUser?.nombre;
    if (!currentToken || !nombre) return null;

    try {
      const response = await apiFetch(`/usuarios/nombre/${encodeURIComponent(nombre)}`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      if (!response.ok) throw new Error('Failed to fetch user data');
      const perfil = (await response.json()) as UsuarioPublicoDTO;
      const actualizado: StoredUser = {
        ...currentUser,
        token: currentToken,
        miId: perfil.miId,
        nombre: perfil.nombre,
        urlImagen: perfil.urlImagen ?? currentUser.urlImagen ?? null,
      };
      setSession(currentToken, actualizado);
      setToken(currentToken);
      setUser(actualizado);
      return actualizado;
    } catch (error) {
      console.error('Error fetching logged in user:', error);
      return null;
    }
  }, []);

  /**
   * Sustituye los datos de sesión con el perfil recién guardado. Si el backend
   * emite un JWT renovado (al cambiar el nombre) se guarda también para que la
   * siguiente petición siga autenticada con el nombre nuevo.
   */
  const updateSession = useCallback(
    (perfil: UsuarioPublicoDTO, jwt?: string | null, rol?: Rol) => {
      const tokenActual = jwt ?? getToken();
      if (!tokenActual) return;
      const actual = getCurrentUser();
      const actualizado: StoredUser = {
        ...(actual ?? {}),
        token: tokenActual,
        miId: perfil.miId,
        nombre: perfil.nombre,
        urlImagen: perfil.urlImagen ?? null,
        ...(rol ? { rol } : actual?.rol ? { rol: actual.rol } : {}),
      };
      setSession(tokenActual, actualizado);
      setToken(tokenActual);
      setUser(actualizado);
    },
    [],
  );

  const clearAuth = useCallback(() => {
    limpiarCacheLista();
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    clearAuth();
  }, [clearAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: !!token,
      login,
      logout,
      clearAuth,
      refreshProfile,
      updateSession,
    }),
    [user, token, login, logout, clearAuth, refreshProfile, updateSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
