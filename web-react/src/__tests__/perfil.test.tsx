import { describe, it, expect, vi } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { AccountSettingsPage } from '../pages/AccountSettingsPage';
import { UserProfilePage } from '../pages/UserProfilePage';
import { GameDetailPage } from '../pages/GameDetailPage';
import { API_BASE_URL } from '../services/api';
import { setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';
import type { PerfilPublicoDTO } from '../types/api';

const PERFIL: PerfilPublicoDTO = {
  usuario: { miId: 7, nombre: 'ana', urlImagen: 'https://ejemplo.test/ana.png' },
  lista: {
    entradas: [
      {
        miId: 1,
        idVideojuego: 10,
        idUsuario: 7,
        estado: 'terminado',
        nota: 9,
        horasJugadas: 10,
        resenya: 'Brillante',
      },
      {
        miId: 2,
        idVideojuego: 20,
        idUsuario: 7,
        estado: 'empezado',
        nota: 8,
        horasJugadas: 5,
        resenya: null,
      },
    ],
    juegos: [
      {
        miId: 10,
        nombre: 'Hollow Knight',
        urlImagen: 'https://ejemplo.test/hollow.jpg',
        notaMedia: 9,
        idDesarrolladora: 100,
        tags: ['metroidvania'],
      },
      {
        miId: 20,
        nombre: 'Celeste',
        urlImagen: null,
        notaMedia: 9,
        idDesarrolladora: 0,
        tags: [],
      },
    ],
    desarrolladoras: [{ miId: 100, nombre: 'Team Cherry' }],
  },
};

describe('UserProfilePage — perfil público', () => {
  it('carga el perfil por nombre sin sesión, muestra avatar, estadísticas y colección', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url) === `${API_BASE_URL}/usuarios/perfil/ana`) {
        return jsonResponse(PERFIL);
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/usuario/:nombre', <UserProfilePage />, ['/usuario/ana']);

    await waitFor(() => {
      expect(document.getElementById('perfil-nombre')?.textContent).toBe('ana');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${API_BASE_URL}/usuarios/perfil/ana`);

    const avatar = document.querySelector('#perfil-avatar img') as HTMLImageElement | null;
    expect(avatar?.getAttribute('src')).toBe('https://ejemplo.test/ana.png');
    expect(avatar?.getAttribute('alt')).toBe('Avatar de ana');

    const stats = document.querySelector('.perfil-stats')?.textContent ?? '';
    expect(stats).toContain('Juegos2');
    expect(stats).toContain('Horas jugadas15 h');
    expect(stats).toContain('Nota media8.5/10');
    expect(stats).toContain('Terminados1');
    expect(stats).toContain('En progreso1');
    expect(stats).toContain('Reseñas1');

    expect(document.getElementById('perfil-results-info')?.textContent).toBe(
      '2 juegos en la colección',
    );
    expect(document.querySelectorAll('#perfil-game-grid .game-list-card')).toHaveLength(2);
    expect(document.querySelector('#perfil-entry-1 h3 a')?.getAttribute('href')).toBe('/juego/10');
    expect(document.getElementById('perfil-entry-1')?.textContent).toContain('Terminado');
    expect(document.getElementById('perfil-entry-1')?.textContent).toContain('Brillante');
    expect(document.getElementById('perfil-entry-2')?.textContent).toContain('En Progreso');
    expect(document.getElementById('perfil-entry-1')?.textContent).toContain('Team Cherry');

    fireEvent.change(document.getElementById('perfil-search-input')!, {
      target: { value: 'celeste' },
    });
    expect(document.querySelectorAll('#perfil-game-grid .game-list-card')).toHaveLength(1);
    expect(document.getElementById('perfil-entry-2')).not.toBeNull();
  });

  it('muestra un estado claro si el usuario no existe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: 'No existe ningun usuario llamado nadie' }, 404),
      ),
    );

    renderRuta('/usuario/:nombre', <UserProfilePage />, ['/usuario/nadie']);

    await waitFor(() => {
      expect(document.getElementById('perfil-no-encontrado')?.textContent).toContain(
        'Usuario no encontrado',
      );
    });
    expect(document.getElementById('perfil-no-encontrado')?.textContent).toContain('nadie');
  });

  it('enlaza el autor de una reseña con su perfil público y muestra su avatar', async () => {
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/42`) {
        return jsonResponse({
          juego: {
            miId: 42,
            nombre: 'Spore',
            descripcion: 'Simulación',
            urlImagen: null,
            notaMedia: 8,
            tags: [],
            idDesarrolladora: 0,
          },
          desarrolladora: null,
          resenyas: [
            {
              miId: 1,
              idUsuario: 10,
              resenya: 'Un clásico',
              nota: 8,
              horasJugadas: 10,
              estado: 'terminado',
              idVideojuego: 42,
            },
          ],
          autores: [
            { miId: 10, nombre: 'Ana Martínez', urlImagen: 'https://ejemplo.test/ana.png' },
          ],
        });
      }
      if (u === `${API_BASE_URL}/videojuegos/42/visualizaciones` && init?.method === 'POST') {
        return jsonResponse({ visualizaciones: 1 });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/42']);

    await waitFor(() => {
      expect(document.getElementById('review-username-1')?.textContent).toBe('Ana Martínez');
    });
    const enlace = document.querySelector('#review-username-1 a');
    expect(enlace?.getAttribute('href')).toBe('/usuario/Ana%20Mart%C3%ADnez');
    expect(document.querySelector('.review-author img')?.getAttribute('src')).toBe(
      'https://ejemplo.test/ana.png',
    );
  });
});

describe('AccountSettingsPage — ajustes de cuenta', () => {
  function iniciarSesion() {
    setSession('jwt-test', {
      token: 'jwt-test',
      miId: 7,
      nombre: 'ana',
      urlImagen: 'https://ejemplo.test/ana.png',
      rol: 'usuarioNormal',
    });
  }

  it('muestra la vista previa circular del enlace y guarda nombre y avatar actualizando la sesión', async () => {
    iniciarSesion();
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (String(url) === `${API_BASE_URL}/usuarios/me` && init?.method === 'PUT') {
        return jsonResponse({
          jwt: 'jwt-nuevo',
          rol: 'usuarioNormal',
          usuario: {
            miId: 7,
            nombre: 'ana2',
            urlImagen: 'https://ejemplo.test/nueva.png',
          },
        });
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/cuenta', <AccountSettingsPage />, ['/cuenta']);

    const previewInicial = document.querySelector('#perfil-avatar-preview img');
    expect(previewInicial?.getAttribute('src')).toBe('https://ejemplo.test/ana.png');

    fireEvent.change(document.getElementById('perfil-nombre')!, { target: { value: ' ana2 ' } });
    fireEvent.change(document.getElementById('perfil-avatar-url')!, {
      target: { value: 'https://ejemplo.test/nueva.png' },
    });
    await waitFor(() => {
      expect(document.querySelector('#perfil-avatar-preview img')?.getAttribute('src')).toBe(
        'https://ejemplo.test/nueva.png',
      );
    });

    fireEvent.click(document.querySelector('#perfil-form button[type="submit"]')!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API_BASE_URL}/usuarios/me`);
    expect(init?.method).toBe('PUT');
    expect(init?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer jwt-test' }),
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      nombre: 'ana2',
      urlImagen: 'https://ejemplo.test/nueva.png',
    });

    expect(sessionStorage.getItem('jwt_token')).toBe('jwt-nuevo');
    const guardado = JSON.parse(sessionStorage.getItem('currentUser') ?? '{}');
    expect(guardado).toEqual(
      expect.objectContaining({
        token: 'jwt-nuevo',
        miId: 7,
        nombre: 'ana2',
        urlImagen: 'https://ejemplo.test/nueva.png',
        rol: 'usuarioNormal',
      }),
    );
  });

  it('rechaza un enlace de avatar que no sea http(s) sin llamar a la API', async () => {
    iniciarSesion();
    const fetchMock = vi.fn(async () => jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/cuenta', <AccountSettingsPage />, ['/cuenta']);
    fireEvent.change(document.getElementById('perfil-avatar-url')!, {
      target: { value: 'ftp://ejemplo.test/avatar.png' },
    });
    fireEvent.click(document.querySelector('#perfil-form button[type="submit"]')!);

    await waitFor(() => {
      expect(document.getElementById('perfil-error')?.textContent).toBe(
        'El enlace de la imagen debe empezar por http:// o https://.',
      );
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cambia la contraseña con la contraseña actual y limpia los campos', async () => {
    iniciarSesion();
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      if (String(url) === `${API_BASE_URL}/usuarios/me/password` && init?.method === 'PUT') {
        return new Response(null, { status: 204 });
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/cuenta', <AccountSettingsPage />, ['/cuenta']);
    fireEvent.change(document.getElementById('password-actual')!, {
      target: { value: 'actual123' },
    });
    fireEvent.change(document.getElementById('password-nueva')!, {
      target: { value: 'nueva12345' },
    });
    fireEvent.change(document.getElementById('password-repetir')!, {
      target: { value: 'nueva12345' },
    });
    fireEvent.click(document.querySelector('#password-form button[type="submit"]')!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API_BASE_URL}/usuarios/me/password`);
    expect(init?.method).toBe('PUT');
    expect(init?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer jwt-test' }),
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      contraseniaActual: 'actual123',
      contraseniaNueva: 'nueva12345',
    });
    expect((document.getElementById('password-actual') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('password-nueva') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('password-repetir') as HTMLInputElement).value).toBe('');
  });

  it('muestra el error del backend si la contraseña actual no coincide', async () => {
    iniciarSesion();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: 'La contraseña actual no es correcta', status: 400, timestamp: '' }, 400),
      ),
    );

    renderRuta('/cuenta', <AccountSettingsPage />, ['/cuenta']);
    fireEvent.change(document.getElementById('password-actual')!, {
      target: { value: 'incorrecta' },
    });
    fireEvent.change(document.getElementById('password-nueva')!, {
      target: { value: 'nueva12345' },
    });
    fireEvent.change(document.getElementById('password-repetir')!, {
      target: { value: 'nueva12345' },
    });
    fireEvent.click(document.querySelector('#password-form button[type="submit"]')!);

    await waitFor(() => {
      expect(document.getElementById('password-error')?.textContent).toBe(
        'La contraseña actual no es correcta',
      );
    });
  });
});
