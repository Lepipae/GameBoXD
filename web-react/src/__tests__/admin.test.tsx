import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminPage } from '../pages/AdminPage';
import { AdminGameEditPage } from '../pages/AdminGameEditPage';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { Navbar } from '../components/Navbar';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { API_BASE_URL } from '../services/api';
import { setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';

const JUEGO = {
  id: 'mongo-1',
  miId: 42,
  nombre: 'Spore',
  descripcion: 'Simulación de evolución',
  urlImagen: 'https://cdn.example/spore.png',
  notaMedia: 8,
  idDesarrolladora: 25,
  tags: ['simulación', 'estrategia'],
};

const DESARROLLADORAS = [
  { miId: 25, nombre: 'Maxis' },
  { miId: 30, nombre: 'Valve' },
];

function LoginProbe() {
  const { login } = useAuth();
  return (
    <button type="button" onClick={() => void login('ana', 'password123')}>
      hacer-login
    </button>
  );
}

describe('Rol de administrador — visibilidad y acceso', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('el login guarda en la sesión el rol devuelto por el backend', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/auth/login`) {
        return jsonResponse({ jwt: 'tok-admin', rol: 'administrador' });
      }
      if (u === `${API_BASE_URL}/usuarios/nombre/ana`) {
        return jsonResponse({ miId: 1, nombre: 'ana', urlImagen: null });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <LoginProbe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText('hacer-login'));
    await waitFor(() => {
      const guardado = JSON.parse(sessionStorage.getItem('currentUser') || '{}');
      expect(guardado.rol).toBe('administrador');
    });
  });

  it('un usuario normal no ve los enlaces de administración en la cabecera', () => {
    setSession('tok', { token: 'tok', miId: 1, nombre: 'ana', rol: 'usuarioNormal' });

    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <Navbar />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(document.getElementById('link-admin')).toBeNull();
    expect(document.getElementById('link-insertar')).toBeNull();
    expect(document.getElementById('link-mi-lista')).not.toBeNull();
  });

  it('un usuario normal es redirigido si intenta abrir una ruta de administrador', () => {
    setSession('tok', { token: 'tok', miId: 1, nombre: 'ana', rol: 'usuarioNormal' });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Panel secreto</div>
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<div>Portada</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Panel secreto')).toBeNull();
    expect(screen.getByText('Portada')).toBeInTheDocument();
  });

  it('una sesión antigua sin rol tampoco entra en la vista de administrador', () => {
    setSession('tok', { token: 'tok', miId: 1, nombre: 'ana' });

    render(
      <MemoryRouter initialEntries={['/admin/juego/42']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/admin/juego/:id"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Edición secreta</div>
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<div>Portada</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Edición secreta')).toBeNull();
    expect(screen.getByText('Portada')).toBeInTheDocument();
  });

  it('un administrador ve los enlaces y el panel lista y filtra los juegos', async () => {
    setSession('tok-admin', { token: 'tok-admin', miId: 1, nombre: 'admin', rol: 'administrador' });
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url) === `${API_BASE_URL}/videojuegos`) {
        return jsonResponse([JUEGO]);
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/admin', <AdminPage />, ['/admin']);

    await waitFor(() => {
      expect(screen.getByText('Spore')).toBeInTheDocument();
    });
    expect(document.getElementById('link-admin')).not.toBeNull();
    expect(document.getElementById('link-insertar')).not.toBeNull();
    expect(screen.getByText('Editar ficha')).toBeInTheDocument();
    expect(screen.getByText(/ID 42/)).toBeInTheDocument();

    fireEvent.change(document.getElementById('admin-game-search')!, { target: { value: 'zelda' } });
    expect(screen.queryByText('Spore')).toBeNull();
    expect(screen.getByText(/No hay juegos que coincidan/)).toBeInTheDocument();
  });

  it('el administrador edita la ficha y envía PUT con su token', async () => {
    setSession('tok-admin', { token: 'tok-admin', miId: 1, nombre: 'admin', rol: 'administrador' });
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      const method = (init?.method || 'GET').toUpperCase();
      if (u === `${API_BASE_URL}/videojuegos/42` && method === 'GET') {
        return jsonResponse(JUEGO);
      }
      if (u === `${API_BASE_URL}/desarrolladoras/opciones`) {
        return jsonResponse(DESARROLLADORAS);
      }
      if (u === `${API_BASE_URL}/videojuegos/42` && method === 'PUT') {
        const cuerpo = JSON.parse(String(init?.body)) as { nombre: string };
        return jsonResponse({ ...JUEGO, nombre: cuerpo.nombre });
      }
      throw new Error(`URL no esperada: ${u} (${method})`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/admin/juego/:id', <AdminGameEditPage />, ['/admin/juego/42']);

    await waitFor(() => {
      expect((document.getElementById('admin-game-nombre') as HTMLInputElement)?.value).toBe(
        'Spore',
      );
    });
    expect(
      (document.getElementById('admin-game-descripcion') as HTMLTextAreaElement).value,
    ).toBe('Simulación de evolución');
    expect(
      (document.getElementById('admin-game-desarrolladora') as HTMLSelectElement).value,
    ).toBe('25');

    fireEvent.change(document.getElementById('admin-game-nombre')!, {
      target: { value: 'Spore Remastered' },
    });
    fireEvent.change(document.getElementById('admin-game-notaMedia')!, {
      target: { value: '9.2' },
    });
    fireEvent.change(document.getElementById('admin-game-tags')!, {
      target: { value: 'simulación, estrategia, simulación' },
    });
    fireEvent.change(document.getElementById('admin-game-fechaSalida')!, {
      target: { value: '2020-03-20' },
    });
    expect(document.querySelector('.admin-preview-date')?.textContent).toContain('20/03/2020');
    fireEvent.submit(document.getElementById('admin-edit-game-form')!);

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true);
    });
    const llamadaPut = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(String(llamadaPut[0])).toBe(`${API_BASE_URL}/videojuegos/42`);
    expect(llamadaPut[1]?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer tok-admin' }),
    );
    expect(JSON.parse(String(llamadaPut[1]?.body))).toEqual({
      nombre: 'Spore Remastered',
      descripcion: 'Simulación de evolución',
      urlImagen: 'https://cdn.example/spore.png',
      notaMedia: 9.2,
      idDesarrolladora: 25,
      fechaSalida: '2020-03-20',
      tags: ['simulación', 'estrategia'],
    });

    await waitFor(() => {
      expect(document.querySelector('.toast-content')?.textContent).toBe(
        'Ficha del juego actualizada correctamente.',
      );
    });
  });
});
