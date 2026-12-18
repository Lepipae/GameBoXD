import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { GameDetailPage } from '../pages/GameDetailPage';
import { API_BASE_URL } from '../services/api';
import { setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';

const JUEGO = {
  miId: 42,
  nombre: 'Spore',
  descripcion: 'Simulación de evolución',
  urlImagen: null,
  notaMedia: 8.0,
  tags: ['simulación'],
  idDesarrolladora: 25,
  fechaSalida: '2020-03-20',
  visualizaciones: 10,
};

const VISUALIZACIONES_URL = `${API_BASE_URL}/videojuegos/42/visualizaciones`;

const RESENYAS = [
  { miId: 1, idUsuario: 10, resenya: 'Un clásico', nota: 8.0, horasJugadas: 10, estado: 'terminado', idVideojuego: 42 },
  { miId: 2, idUsuario: 20, resenya: 'Horas y horas', nota: 9.0, horasJugadas: 30, estado: 'terminado', idVideojuego: 42 },
];

function base64Url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

const FAKE_TOKEN = `${base64Url({ alg: 'none', typ: 'JWT' })}.${base64Url({ sub: 'otro-usuario' })}.firma-falsa`;

describe('GameDetailPage — ficha única (sin N+1)', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('hace UNA petición a /ficha/{id}, pinta juego, estudio, autores y registra la visualización', async () => {
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/42`) {
        return jsonResponse({
          juego: JUEGO,
          desarrolladora: { miId: 25, nombre: 'Maxis', urlImagen: null, pais: 'EE. UU.' },
          resenyas: RESENYAS,
          autores: [
            { miId: 10, nombre: 'Ana Martínez', urlImagen: null },
            { miId: 20, nombre: 'Luis Ruiz', urlImagen: null },
          ],
        });
      }
      if (u === VISUALIZACIONES_URL && init?.method === 'POST') {
        return jsonResponse({ visualizaciones: 11 });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/42']);

    await waitFor(() => {
      expect(document.getElementById('titulo')?.textContent).toBe('Spore');
    });
    await waitFor(() => {
      expect(document.getElementById('review-username-1')?.textContent).toBe('Ana Martínez');
    });
    expect(document.getElementById('review-username-2')?.textContent).toBe('Luis Ruiz');
    expect(document.getElementById('dev-name')?.textContent).toBe('Maxis');
    expect(document.getElementById('game-desc')?.textContent).toBe('Simulación de evolución');
    expect(document.getElementById('game-tags')?.textContent).toContain('simulación');
    expect(document.getElementById('game-release-date')?.textContent).toContain('20/03/2020');
    await waitFor(() => {
      expect(document.getElementById('game-views-count')?.textContent).toContain('11');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${API_BASE_URL}/ficha/42`);
    const llamadaVisualizacion = fetchMock.mock.calls.find(
      ([url, init]) => String(url) === VISUALIZACIONES_URL && init?.method === 'POST',
    );
    expect(llamadaVisualizacion).toBeTruthy();
  });

  it('si la ficha no trae autores, cae a UNA petición de lote /usuarios/lote', async () => {
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/42`) {
        return jsonResponse({
          juego: JUEGO,
          desarrolladora: null,
          resenyas: RESENYAS,
        });
      }
      if (u.startsWith(`${API_BASE_URL}/usuarios/lote?ids=`)) {
        return jsonResponse([
          { miId: 10, nombre: 'Ana Martínez', urlImagen: null },
          { miId: 20, nombre: 'Luis Ruiz', urlImagen: null },
        ]);
      }
      if (u === VISUALIZACIONES_URL && init?.method === 'POST') {
        return jsonResponse({ visualizaciones: 11 });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/42']);

    await waitFor(() => {
      expect(document.getElementById('review-username-1')?.textContent).toBe('Ana Martínez');
    });
    const llamadaLote = fetchMock.mock.calls.find(([url]) =>
      String(url).startsWith(`${API_BASE_URL}/usuarios/lote?ids=`),
    );
    expect(llamadaLote).toBeTruthy();
    const ids = new URL(String(llamadaLote![0])).searchParams.get('ids')?.split(',').sort();
    expect(ids).toEqual(['10', '20']);
    expect(fetchMock.mock.calls.some(([url]) => /\/usuarios\/\d+$/.test(String(url)))).toBe(false);
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url) === `${API_BASE_URL}/ficha/42`),
    ).toHaveLength(1);
  });

  it('muestra "Aún no hay reseñas" cuando no hay reseñas con texto', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ juego: JUEGO, desarrolladora: null, resenyas: [], autores: [] }),
      ),
    );

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/42']);

    await waitFor(() => {
      expect(document.querySelector('.no-reviews-msg')?.textContent).toBe(
        'Aún no hay reseñas para este juego.',
      );
    });
  });
});

describe('GameDetailPage — sesión sin decodificar el JWT', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let atobSpy: any;

  beforeEach(() => {
    sessionStorage.clear();
    atobSpy = vi.spyOn(window, 'atob');
  });

  function fichaMinima() {
    return { juego: JUEGO, desarrolladora: null, resenyas: [], autores: [] };
  }

  it('usa miId de currentUser para /lista/{miId} y nunca llama a atob ni a /usuarios/nombre', async () => {
    sessionStorage.setItem('jwt_token', FAKE_TOKEN);
    sessionStorage.setItem(
      'currentUser',
      JSON.stringify({ token: FAKE_TOKEN, miId: 42, nombre: 'pepe' }),
    );

    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/juego-1`) return jsonResponse(fichaMinima());
      if (u === `${API_BASE_URL}/lista/42`) return jsonResponse([]);
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/juego-1']);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `${API_BASE_URL}/lista/42`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: `Bearer ${FAKE_TOKEN}` }),
        }),
      );
    });
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/usuarios/nombre/')),
    ).toBe(false);
    expect(atobSpy).not.toHaveBeenCalled();
  });

  it('sin miId en caché consulta /usuarios/nombre/pepe con Bearer (nunca el payload del JWT)', async () => {
    sessionStorage.setItem('jwt_token', FAKE_TOKEN);
    sessionStorage.setItem('currentUser', JSON.stringify({ token: FAKE_TOKEN, nombre: 'pepe' }));

    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/juego-1`) return jsonResponse(fichaMinima());
      if (u === `${API_BASE_URL}/usuarios/nombre/pepe`) {
        return jsonResponse({ miId: 7, nombre: 'pepe', urlImagen: null });
      }
      if (u === `${API_BASE_URL}/lista/7`) return jsonResponse([]);
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/juego-1']);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `${API_BASE_URL}/usuarios/nombre/pepe`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: `Bearer ${FAKE_TOKEN}` }),
        }),
      );
    });
    expect(atobSpy).not.toHaveBeenCalled();
  });

  it('con token pero sin perfil en caché oculta el botón sin consultar la API', async () => {
    sessionStorage.setItem('jwt_token', FAKE_TOKEN);

    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/juego-1`) return jsonResponse(fichaMinima());
      if (u === `${API_BASE_URL}/videojuegos/juego-1/visualizaciones` && init?.method === 'POST') {
        return jsonResponse({ visualizaciones: 1 });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/juego-1']);

    await waitFor(() => {
      expect((document.getElementById('add-to-list-btn') as HTMLButtonElement)?.style.display).toBe(
        'none',
      );
    });
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url) === `${API_BASE_URL}/ficha/juego-1`),
    ).toHaveLength(1);
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/usuarios/nombre/')),
    ).toBe(false);
    expect(atobSpy).not.toHaveBeenCalled();
  });

  it('sin sesión ofrece "Inicia sesión para añadir" y guarda el retorno', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(fichaMinima())),
    );

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/juego-1']);

    await waitFor(() => {
      expect(document.getElementById('add-to-list-btn')?.textContent).toBe(
        'Inicia sesión para añadir',
      );
    });
    fireEvent.click(document.getElementById('add-to-list-btn')!);
    expect(sessionStorage.getItem('gameboxd_return_url')).toBe('/juego/juego-1');
  });

  it('añadir a lista hace POST /lista con Bearer y estado noEmpezado', async () => {
    setSession('jwt-test', { token: 'jwt-test', miId: 42, nombre: 'pepe' });
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u === `${API_BASE_URL}/ficha/42`) return jsonResponse(fichaMinima());
      if (u === `${API_BASE_URL}/lista/42` && init?.method !== 'POST') return jsonResponse([]);
      if (u === `${API_BASE_URL}/lista` && init?.method === 'POST') {
        return jsonResponse({ miId: 1, estado: 'noEmpezado', idVideojuego: 42, idUsuario: 42 });
      }
      if (u === VISUALIZACIONES_URL && init?.method === 'POST') {
        return jsonResponse({ visualizaciones: 11 });
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/42']);

    await waitFor(() => {
      expect((document.getElementById('add-to-list-btn') as HTMLButtonElement).disabled).toBe(false);
      expect(document.getElementById('add-to-list-btn')?.textContent).toBe('Añadir a mi lista');
    });

    fireEvent.click(document.getElementById('add-to-list-btn')!);

    await waitFor(() => {
      expect(document.getElementById('add-to-list-btn')?.textContent).toBe('✓ En tu lista');
    });
    const llamadaPost = fetchMock.mock.calls.find(
      ([url, init]) => String(url) === `${API_BASE_URL}/lista` && init?.method === 'POST',
    );
    expect(llamadaPost).toBeTruthy();
    expect(String(llamadaPost![0])).toBe(`${API_BASE_URL}/lista`);
    const cuerpo = JSON.parse(String(llamadaPost![1]?.body));
    expect(cuerpo).toEqual({
      horasJugadas: 0,
      nota: 0,
      resenya: '',
      estado: 'noEmpezado',
      idVideojuego: 42,
      idUsuario: 42,
      miId: 0,
    });
    expect(llamadaPost![1]?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer jwt-test' }),
    );
  });
});
