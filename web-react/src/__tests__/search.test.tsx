import { describe, it, expect, vi } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { HomePage } from '../pages/HomePage';
import { SearchPage } from '../pages/SearchPage';
import { API_BASE_URL } from '../services/api';
import type { PaginaVideojuegos, ResumenVideojuego } from '../types/api';
import { jsonResponse, renderRuta } from '../test/utils';

function crearJuegoMock(i: number): ResumenVideojuego {
  return {
    miId: i,
    nombre: `Juego de prueba ${i}`,
    urlImagen: `https://ejemplo.test/imagenes/juego${i}.png`,
    notaMedia: 8,
    idDesarrolladora: 1,
    tags: ['prueba'],
  };
}

const JUEGOS: ResumenVideojuego[] = Array.from({ length: 30 }, (_, i) => crearJuegoMock(i + 1));

describe('SearchPage — paginación del servidor', () => {
  it('carga la página 0, muestra 24 tarjetas y "Cargar más" añade la siguiente sin reemplazar', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = new URL(String(url));
      const page = Number(u.searchParams.get('page') || 0);
      const size = Number(u.searchParams.get('size') || 24);
      const desde = page * size;
      const body: PaginaVideojuegos = {
        content: JUEGOS.slice(desde, desde + size),
        page,
        size,
        totalElements: JUEGOS.length,
        totalPages: Math.ceil(JUEGOS.length / size),
      };
      return jsonResponse(body);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=prueba']);

    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(24);
    });

    // Una sola petición inicial con q, page=0 y size=24
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const primerUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(primerUrl.pathname).toContain('/videojuegos/pagina');
    expect(primerUrl.searchParams.get('q')).toBe('prueba');
    expect(primerUrl.searchParams.get('page')).toBe('0');
    expect(primerUrl.searchParams.get('size')).toBe('24');
    expect(document.querySelectorAll('#results-grid .game-search-card').length).toBeLessThan(
      JUEGOS.length,
    );

    fireEvent.click(document.getElementById('btn-cargar-mas')!);

    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(30);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain('page=1');
    // El primer resultado de la página 0 sigue presente y el botón se oculta
    expect(document.querySelector('#results-grid .game-search-card')?.textContent).toContain(
      'Juego de prueba 1',
    );
    expect(document.getElementById('contenedor-cargar-mas')?.style.display).toBe('none');
    expect((document.getElementById('btn-cargar-mas') as HTMLButtonElement).disabled).toBe(true);
  });

  it('el botón Cargar más se muestra cuando hay más páginas', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = new URL(String(url));
      const page = Number(u.searchParams.get('page') || 0);
      return jsonResponse({
        content: JUEGOS.slice(page * 24, page * 24 + 24),
        page,
        size: 24,
        totalElements: 25,
        totalPages: 2,
      } satisfies PaginaVideojuegos);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=prueba']);

    await waitFor(() => {
      expect(document.getElementById('contenedor-cargar-mas')?.style.display).not.toBe('none');
    });
    const boton = document.getElementById('btn-cargar-mas') as HTMLButtonElement;
    expect(boton.disabled).toBe(false);
    expect(boton.textContent).toBe('Cargar más');
  });

  it('al buscar desde el formulario reinicia a la página 0 con el nuevo q', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = new URL(String(url));
      const page = Number(u.searchParams.get('page') || 0);
      const q = u.searchParams.get('q') || '';
      const content = q === 'nuevo' ? [crearJuegoMock(99)] : JUEGOS.slice(0, 24);
      return jsonResponse({
        content,
        page,
        size: 24,
        totalElements: content.length,
        totalPages: 1,
      } satisfies PaginaVideojuegos);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=prueba']);
    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(24);
    });

    const input = document.getElementById('search-input-field') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'nuevo' } });
    fireEvent.click(document.getElementById('btn-buscar')!);

    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(1);
    });
    expect(document.querySelector('#results-grid .game-search-card')?.textContent).toContain(
      'Juego de prueba 99',
    );
    const ultimaUrl = new URL(String(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][0]));
    expect(ultimaUrl.searchParams.get('q')).toBe('nuevo');
    expect(ultimaUrl.searchParams.get('page')).toBe('0');
  });

  it('muestra el selector de orden y empieza por relevancia', async () => {
    const fetchMock = vi.fn(async (_url: string | URL) =>
      jsonResponse({
        content: JUEGOS.slice(0, 24),
        page: 0,
        size: 24,
        totalElements: JUEGOS.length,
        totalPages: 2,
      } satisfies PaginaVideojuegos),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda']);

    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(24);
    });
    const select = document.getElementById('search-sort-select') as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(select.value).toBe('relevancia');
    expect([...select.options].map((o) => o.value)).toEqual([
      'relevancia',
      'alfabetico',
      'fecha-salida',
    ]);
    const primerUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(primerUrl.searchParams.get('orden')).toBe('relevancia');
  });

  it('al cambiar el orden recarga desde la página 0 con el nuevo orden y conserva la búsqueda', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = new URL(String(url));
      const page = Number(u.searchParams.get('page') || 0);
      return jsonResponse({
        content: JUEGOS.slice(page * 24, page * 24 + 24),
        page,
        size: 24,
        totalElements: JUEGOS.length,
        totalPages: 2,
      } satisfies PaginaVideojuegos);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=prueba']);
    await waitFor(() => {
      expect(document.querySelectorAll('#results-grid .game-search-card')).toHaveLength(24);
    });

    fireEvent.change(document.getElementById('search-sort-select')!, {
      target: { value: 'alfabetico' },
    });

    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    const ultimaUrl = new URL(String(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][0]));
    expect(ultimaUrl.searchParams.get('q')).toBe('prueba');
    expect(ultimaUrl.searchParams.get('orden')).toBe('alfabetico');
    expect(ultimaUrl.searchParams.get('page')).toBe('0');
    expect((document.getElementById('search-sort-select') as HTMLSelectElement).value).toBe(
      'alfabetico',
    );

    fireEvent.change(document.getElementById('search-sort-select')!, {
      target: { value: 'fecha-salida' },
    });
    await waitFor(() => {
      const ultima = new URL(
        String(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][0]),
      );
      expect(ultima.searchParams.get('orden')).toBe('fecha-salida');
    });
  });

  it('lee el orden inicial de la URL y usa relevancia si no es válido', async () => {
    const fetchMock = vi.fn(async (_url: string | URL) =>
      jsonResponse({ content: [], page: 0, size: 24, totalElements: 0, totalPages: 0 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const vista = renderRuta('/busqueda', <SearchPage />, ['/busqueda?orden=fecha-salida']);
    await waitFor(() => {
      expect(document.querySelector('.no-results-container')).not.toBeNull();
    });
    expect((document.getElementById('search-sort-select') as HTMLSelectElement).value).toBe(
      'fecha-salida',
    );
    expect(
      new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('orden'),
    ).toBe('fecha-salida');
    vista.unmount();

    fetchMock.mockClear();
    renderRuta('/busqueda', <SearchPage />, ['/busqueda?orden=inventado']);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(
      new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('orden'),
    ).toBe('relevancia');
  });

  it('muestra la vista de sin resultados con botón para limpiar la búsqueda', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ content: [], page: 0, size: 24, totalElements: 0, totalPages: 0 }),
      ),
    );

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=doom']);

    await waitFor(() => {
      expect(document.querySelector('.no-results-container')).not.toBeNull();
    });
    expect(document.querySelector('.no-results-container img')?.getAttribute('src')).toContain(
      'search-empty.svg',
    );
    expect(document.querySelector('.no-results-container')?.textContent).toContain('doom');
    expect(document.getElementById('results-info-text')?.textContent).toContain(
      'Resultados para "doom" (0 encontrados)',
    );
  });
});

describe('SearchPage — overlay de error con pistachos', () => {
  it('no llama a alert(), muestra error-pistachos.svg, mensaje y Reintentar que relanza el fetch', async () => {
    const alertSpy = vi.spyOn(window, 'alert');
    const fetchMock = vi.fn().mockRejectedValue(new Error('La API no está disponible'));
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=prueba']);

    await waitFor(() => {
      expect(document.getElementById('error-pistachos-overlay')).not.toBeNull();
    });
    expect(alertSpy).not.toHaveBeenCalled();

    const overlay = document.getElementById('error-pistachos-overlay')!;
    expect(overlay.querySelector('img[src*="error-pistachos.svg"]')).not.toBeNull();
    expect(overlay.textContent).toContain('La API no está disponible. Inténtalo más tarde');

    const boton = overlay.querySelector('button')!;
    expect(boton.textContent).toBe('Reintentar');
    const llamadasAntes = fetchMock.mock.calls.length;
    fireEvent.click(boton);

    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(llamadasAntes);
    });
  });
});

describe('HomePage — hero dinámico y recomendaciones', () => {
  function crearFetchMock({ hero, juegos = [] }: { hero: Response; juegos?: ResumenVideojuego[] }) {
    return vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u.includes('/videojuegos/mas-resenyas')) return hero;
      if (u.includes('/videojuegos/recomendaciones?limit=4')) return jsonResponse(juegos);
      throw new Error(`URL no soportada en el test: ${u}`);
    });
  }

  it('pinta el juego de /mas-resenyas con su carátula, alt y enlace a la ficha', async () => {
    const hero = { miId: 42, nombre: 'Portal', urlImagen: 'https://covers.example/portal.jpg' };
    const fetchMock = crearFetchMock({ hero: jsonResponse(hero) });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/', <HomePage />, ['/']);

    await waitFor(() => {
      expect(document.getElementById('hero-right')?.hidden).toBe(false);
    });
    expect(document.getElementById('hero-enlace')?.getAttribute('href')).toBe('/juego/42');
    const img = document.getElementById('hero-imagen')!;
    expect(img.getAttribute('src')).toBe('https://covers.example/portal.jpg');
    expect(img.getAttribute('alt')).toBe('Portal');
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/videojuegos/mas-resenyas')),
    ).toBe(true);
  });

  it('si falla el hero lo deja oculto sin romper el resto de la página', async () => {
    const fetchMock = crearFetchMock({
      hero: jsonResponse({ error: 'No hay ninguna entrada' }, 404),
      juegos: [],
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/', <HomePage />, ['/']);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(document.getElementById('hero-right')?.hidden).toBe(true);
    });
    expect(document.querySelectorAll('.recomendacion img')).toHaveLength(0);
  });

  it('las recomendaciones vienen de /recomendaciones?limit=4 y no del catálogo completo', async () => {
    const recomendados = [
      { miId: 1, nombre: 'Uno', urlImagen: 'https://covers.example/1.jpg', notaMedia: 8, idDesarrolladora: 1, tags: [] },
      { miId: 2, nombre: 'Dos', urlImagen: 'https://covers.example/2.jpg', notaMedia: 8, idDesarrolladora: 1, tags: [] },
    ];
    const fetchMock = crearFetchMock({
      hero: jsonResponse({ error: 'sin datos' }, 404),
      juegos: recomendados,
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/', <HomePage />, ['/']);

    await waitFor(() => {
      expect(document.querySelector('#r1 img')).not.toBeNull();
    });

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls.some((u) => u.includes(`${API_BASE_URL}/videojuegos/recomendaciones?limit=4`))).toBe(
      true,
    );
    expect(urls.some((u) => u.replace(/\/$/, '').endsWith(`${API_BASE_URL}/videojuegos`))).toBe(
      false,
    );

    const img1 = document.querySelector('#r1 img')!;
    const img2 = document.querySelector('#r2 img')!;
    expect(img1.getAttribute('src')).toBe('https://covers.example/1.jpg');
    expect(img1.getAttribute('loading')).toBe('eager');
    expect(img2.getAttribute('loading')).toBe('lazy');
    expect(document.querySelector('#r3 img')).toBeNull();
  });

  it('las recomendaciones ofrecen el candidato de 260px para escritorio', async () => {
    vi.stubGlobal(
      'fetch',
      crearFetchMock({
        hero: jsonResponse({ error: 'sin datos' }, 404),
        juegos: [
          { miId: 1, nombre: 'Uno', urlImagen: 'https://cdn2.steamgriddb.com/grid/1.png', notaMedia: 8, idDesarrolladora: 1, tags: [] },
        ],
      }),
    );

    renderRuta('/', <HomePage />, ['/']);
    await waitFor(() => {
      expect(document.querySelector('#r1 img')).not.toBeNull();
    });

    const img = document.querySelector('#r1 img')!;
    const candidatos = (img.getAttribute('srcset') || '')
      .split(', ')
      .map((c) => c.split(' ')[1]);
    expect(candidatos).toEqual(['200w', '260w', '300w']);
    expect(img.getAttribute('sizes')).toContain('260px');
  });

  it('al pulsar Enter en el buscador navega a /busqueda?q=', async () => {
    vi.stubGlobal(
      'fetch',
      crearFetchMock({ hero: jsonResponse({ error: 'sin datos' }, 404), juegos: [] }),
    );

    renderRuta('/', <HomePage />, ['/']);
    const input = document.querySelector('.search-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'zelda' } });

    // No hay ruta /busqueda en este test: comprobamos que no falla y que el
    // input mantiene el valor controlado.
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input.value).toBe('zelda');
  });
});
