import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/LoginPage';
import {
  clearReturnUrl,
  getLoginRedirectUrl,
  getReturnUrl,
  saveReturnUrl,
} from '../services/redirect';
import { getToken, getCurrentUser, setSession, clearSession } from '../services/session';
import { API_BASE_URL } from '../services/api';
import { jsonResponse } from '../test/utils';

function AuthProbe() {
  const { login, logout, user, isAuthenticated } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">
        {String(isAuthenticated)}:{user?.nombre ?? ''}
      </span>
      <button type="button" onClick={() => void login('ana', 'password123')}>
        hacer-login
      </button>
      <button type="button" onClick={logout}>
        hacer-logout
      </button>
    </div>
  );
}

describe('AuthContext — login y sesión (sin decodificar JWT)', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('guarda jwt_token y currentUser con el perfil devuelto por /usuarios/nombre', async () => {
    const token = 'jwt-test-token';
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/auth/login`) {
        return jsonResponse({ jwt: token });
      }
      if (u === `${API_BASE_URL}/usuarios/nombre/ana`) {
        return jsonResponse({ miId: 7, nombre: 'ana', urlImagen: 'http://img.png' });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('hacer-login'));

    await waitFor(() => {
      expect(sessionStorage.getItem('jwt_token')).toBe(token);
    });
    expect(sessionStorage.getItem('currentUser')).toBe(
      JSON.stringify({ token, miId: 7, nombre: 'ana', urlImagen: 'http://img.png' }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('auth-state').textContent).toBe('true:ana');
  });

  it('no guarda nada si las credenciales fallan', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('hacer-login'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(sessionStorage.getItem('jwt_token')).toBeNull();
    expect(sessionStorage.getItem('currentUser')).toBeNull();
  });

  it('logout limpia ambas claves de sessionStorage', async () => {
    setSession('tok', { token: 'tok', miId: 1, nombre: 'ana' });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(getToken()).toBe('tok');
    fireEvent.click(screen.getByText('hacer-logout'));

    await waitFor(() => {
      expect(sessionStorage.getItem('jwt_token')).toBeNull();
    });
    expect(sessionStorage.getItem('currentUser')).toBeNull();
    expect(screen.getByTestId('auth-state').textContent).toBe('false:');
  });

  it('setSession / clearSession / getToken / getCurrentUser mantienen el contrato', () => {
    expect(getToken()).toBeNull();
    expect(getCurrentUser()).toBeNull();

    setSession('abc', { miId: 1, nombre: 'ana' });
    expect(getToken()).toBe('abc');
    expect(getCurrentUser()).toEqual({ miId: 1, nombre: 'ana' });

    sessionStorage.setItem('currentUser', 'no-es-json');
    expect(getCurrentUser()).toBeNull();

    clearSession();
    expect(getToken()).toBeNull();
    expect(getCurrentUser()).toBeNull();
  });
});

describe('LoginPage — redirección segura tras login y registro', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('tras iniciar sesión redirige a ?next= validado y guarda la sesión', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/auth/login`) {
        return jsonResponse({ jwt: 'jwt-ui-token' });
      }
      if (u === `${API_BASE_URL}/usuarios/nombre/ana`) {
        return jsonResponse({ miId: 7, nombre: 'ana', urlImagen: null });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/login?next=/miLista']}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/miLista" element={<div>Destino mi lista</div>} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(document.getElementById('login-username')!, { target: { value: 'ana' } });
    fireEvent.change(document.getElementById('login-password')!, {
      target: { value: 'password123' },
    });
    fireEvent.submit(document.getElementById('login-form')!);

    await waitFor(() => {
      expect(screen.getByText('Destino mi lista')).toBeInTheDocument();
    });
    expect(sessionStorage.getItem('jwt_token')).toBe('jwt-ui-token');
  });

  it('ignora un ?next= externo (open redirect) y se queda en la portada', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith('/auth/login')) return jsonResponse({ jwt: 'tok' });
      if (u.includes('/usuarios/nombre/')) {
        return jsonResponse({ miId: 1, nombre: 'ana', urlImagen: null });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/login?next=https://evil.com/']}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<div>Portada segura</div>} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(document.getElementById('login-username')!, { target: { value: 'ana' } });
    fireEvent.change(document.getElementById('login-password')!, {
      target: { value: 'password123' },
    });
    fireEvent.submit(document.getElementById('login-form')!);

    await waitFor(() => {
      expect(screen.getByText('Portada segura')).toBeInTheDocument();
    });
  });

  it('muestra credenciales inválidas si el login devuelve 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(document.getElementById('login-username')!, { target: { value: 'ana' } });
    fireEvent.change(document.getElementById('login-password')!, {
      target: { value: 'password123' },
    });
    fireEvent.submit(document.getElementById('login-form')!);

    await waitFor(() => {
      expect(document.getElementById('login-error')?.textContent).toBe(
        'Credenciales inválidas. Inténtalo de nuevo.',
      );
    });
  });

  it('valida la longitud de la contraseña y envía el registro con el contrato del backend', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ miId: 1, nombre: 'nuevo' }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(document.getElementById('reg-username')!, { target: { value: 'nuevo' } });
    fireEvent.change(document.getElementById('reg-password')!, { target: { value: 'corta' } });
    fireEvent.submit(document.getElementById('register-form')!);

    expect(document.getElementById('register-error')?.textContent).toBe(
      'La contraseña debe tener al menos 8 caracteres.',
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(document.getElementById('reg-password')!, {
      target: { value: 'password123' },
    });
    fireEvent.submit(document.getElementById('register-form')!);

    await waitFor(() => {
      expect(document.getElementById('register-success')?.textContent).toContain(
        'Usuario creado con éxito',
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/usuarios`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      nombre: 'nuevo',
      contrasenia: 'password123',
      rol: 'usuarioNormal',
      miId: 0,
    });
  });
});

describe('redirect — rutas de retorno seguras', () => {
  function setLocation(url: string) {
    const u = new URL(url, window.location.origin);
    window.history.replaceState(null, '', `${u.pathname}${u.search}`);
  }

  function setReferrer(referrer: string) {
    Object.defineProperty(document, 'referrer', {
      writable: true,
      configurable: true,
      value: referrer,
    });
  }

  beforeEach(() => {
    sessionStorage.clear();
    setLocation('http://localhost/login');
    setReferrer('');
  });

  it('devuelve / por defecto si no hay referrer ni ?next=', () => {
    expect(getLoginRedirectUrl()).toBe('/');
  });

  it('acepta ?next= relativo con parámetros', () => {
    expect(getLoginRedirectUrl('?next=/juego/5?id=5')).toBe('/juego/5?id=5');
  });

  it('rechaza open redirects (absoluta, //, javascript:)', () => {
    expect(getLoginRedirectUrl('?next=https://evil.com/')).toBe('/');
    expect(getLoginRedirectUrl('?next=//evil.com/')).toBe('/');
    expect(getLoginRedirectUrl('?next=javascript:alert(1)')).toBe('/');
  });

  it('usa document.referrer solo si es del mismo origen', () => {
    setReferrer(`${window.location.origin}/juego/5?id=5`);
    expect(getLoginRedirectUrl()).toBe('/juego/5?id=5');

    setReferrer('https://evil.com/pagina');
    expect(getLoginRedirectUrl()).toBe('/');
  });

  it('saveReturnUrl / getReturnUrl / clearReturnUrl validan y limpian', () => {
    setLocation('http://localhost/juego/7?id=7');
    expect(saveReturnUrl()).toBe('/juego/7?id=7');
    expect(getReturnUrl()).toBe('/juego/7?id=7');

    clearReturnUrl();
    expect(getReturnUrl()).toBeNull();

    expect(saveReturnUrl('/miLista')).toBe('/miLista');
    expect(getReturnUrl()).toBe('/miLista');

    clearReturnUrl();
    expect(saveReturnUrl('https://evil.com/')).toBeNull();
    expect(getReturnUrl()).toBeNull();
  });
});
