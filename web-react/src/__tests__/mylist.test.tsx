import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { MyListPage } from '../pages/MyListPage';
import { API_BASE_URL } from '../services/api';
import { eliminarCuenta } from '../services/cuenta';
import {
  normalizarTexto,
  filtrarYOrdenarRegistros,
} from '../utils/collection';
import { getToken, setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';
import type { ListaCompleta } from '../types/api';

const ID_USUARIO = 7;

function iniciarSesion() {
  setSession('jwt-test', { token: 'jwt-test', miId: ID_USUARIO, nombre: 'ana' });
}

const JUEGOS = {
  10: {
    miId: 10,
    nombre: 'Hollow Knight',
    idDesarrolladora: 100,
    urlImagen: 'https://ejemplo.imagen/hollow-knight.jpg',
    notaMedia: 9,
    tags: [],
  },
  20: { miId: 20, nombre: 'Celeste', idDesarrolladora: 0, urlImagen: null, notaMedia: 9, tags: [] },
};

const DESARROLLADORAS = { 100: { miId: 100, nombre: 'Team Cherry' } };

function listaCompleta(entradas: ListaCompleta['entradas']): ListaCompleta {
  const ids = [...new Set(entradas.map((e) => e.idVideojuego))];
  const juegos = ids
    .map((id) => JUEGOS[id as keyof typeof JUEGOS])
    .filter(Boolean) as ListaCompleta['juegos'];
  const desarrolladoras = juegos
    .map((j) => DESARROLLADORAS[j.idDesarrolladora as keyof typeof DESARROLLADORAS])
    .filter(Boolean) as ListaCompleta['desarrolladoras'];
  return { entradas, juegos, desarrolladoras };
}

const ENTRADAS_BASE: ListaCompleta['entradas'] = [
  {
    miId: 1,
    idVideojuego: 10,
    idUsuario: ID_USUARIO,
    estado: 'empezado',
    nota: 8.5,
    horasJugadas: 12,
    resenya: 'Brillante',
  },
  {
    miId: 2,
    idVideojuego: 20,
    idUsuario: ID_USUARIO,
    estado: 'terminado',
    nota: 9.0,
    horasJugadas: 30,
    resenya: null,
  },
];

function idsEnGrid(): string[] {
  return [...document.querySelectorAll('#game-grid .game-list-card')].map((card) => card.id);
}

describe('utilidades de colección (búsqueda y orden)', () => {
  const registros = [
    { miId: 1, nombre: 'Hollow Knight', desarrolladora: 'Team Cherry', horasJugadas: 12 },
    { miId: 2, nombre: 'Celeste', desarrolladora: 'Maddy Makes Games', horasJugadas: 30 },
    { miId: 3, nombre: 'Ánima Gate', desarrolladora: 'Studio X', horasJugadas: 4 },
    { miId: 4, nombre: 'Zelda', desarrolladora: 'Nintendo', horasJugadas: 30 },
  ];

  it('normalizarTexto ignora mayúsculas, acentos y espacios', () => {
    expect(normalizarTexto('  Pokémon Ámbar  ')).toBe('pokemon ambar');
    expect(normalizarTexto(null)).toBe('');
    expect(normalizarTexto(undefined)).toBe('');
  });

  it('filtra por título y desarrolladora sin distinguir mayúsculas ni acentos', () => {
    expect(filtrarYOrdenarRegistros(registros, { texto: 'celeste' }).map((r) => r.miId)).toEqual([
      2,
    ]);
    expect(filtrarYOrdenarRegistros(registros, { texto: 'anima' }).map((r) => r.miId)).toEqual([3]);
    expect(filtrarYOrdenarRegistros(registros, { texto: 'nintendo' }).map((r) => r.miId)).toEqual([
      4,
    ]);
    expect(filtrarYOrdenarRegistros(registros, { texto: 'doom' })).toEqual([]);
  });

  it('ordena A-Z, Z-A, horas descendente y ascendente', () => {
    expect(
      filtrarYOrdenarRegistros(registros, { orden: 'nombre-asc' }).map((r) => r.nombre),
    ).toEqual(['Ánima Gate', 'Celeste', 'Hollow Knight', 'Zelda']);
    expect(
      filtrarYOrdenarRegistros(registros, { orden: 'nombre-desc' }).map((r) => r.nombre),
    ).toEqual(['Zelda', 'Hollow Knight', 'Celeste', 'Ánima Gate']);
    expect(
      filtrarYOrdenarRegistros(registros, { orden: 'horas-desc' }).map((r) => r.miId),
    ).toEqual([2, 4, 1, 3]);
    expect(
      filtrarYOrdenarRegistros(registros, { orden: 'horas-asc' }).map((r) => r.miId),
    ).toEqual([3, 1, 2, 4]);
  });

  it('trata horas ausentes como 0 y no muta el array original', () => {
    const conHuecos = [
      { miId: 1, nombre: 'A', horasJugadas: 5 },
      { miId: 2, nombre: 'B', horasJugadas: undefined },
      { miId: 3, nombre: 'C', horasJugadas: 'muchas' },
    ];
    expect(
      filtrarYOrdenarRegistros(conHuecos, { orden: 'horas-desc' }).map((r) => r.miId),
    ).toEqual([1, 2, 3]);

    const copia = registros.map((r) => r.miId);
    filtrarYOrdenarRegistros(registros, { orden: 'nombre-desc' });
    expect(registros.map((r) => r.miId)).toEqual(copia);
  });
});

describe('MyListPage — fin del N+1', () => {
  beforeEach(() => {
    iniciarSesion();
  });

  it('hace exactamente 1 petición a /lista/{id}/ficha y resuelve juegos y estudios desde ella', async () => {
    const fetchMock = vi.fn(async (url: string | URL, _init?: RequestInit) => {
      if (String(url) === `${API_BASE_URL}/lista/${ID_USUARIO}/ficha`) {
        return jsonResponse({
          entradas: [
            ...ENTRADAS_BASE,
            {
              miId: 3,
              idVideojuego: 10,
              idUsuario: ID_USUARIO,
              estado: 'noEmpezado',
              nota: 6.0,
              horasJugadas: 4,
              resenya: null,
            },
          ],
          juegos: [JUEGOS[10], JUEGOS[20]],
          desarrolladoras: [DESARROLLADORAS[100]],
        });
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);

    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(3);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `${API_BASE_URL}/lista/${ID_USUARIO}/ficha`,
    );
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer jwt-test' }),
    );
    expect(document.getElementById('dev-name-1')?.textContent).toBe('Team Cherry');
    expect(document.getElementById('dev-name-2')?.textContent).toBe('Estudio Desconocido');
    expect(document.getElementById('dev-name-3')?.textContent).toBe('Team Cherry');
  });

  it('renderiza tarjeta de fallback si un juego no existe sin romper la lista', async () => {
    const entradas: ListaCompleta['entradas'] = [
      ...ENTRADAS_BASE,
      {
        miId: 4,
        idVideojuego: 99,
        idUsuario: ID_USUARIO,
        estado: 'noEmpezado',
        nota: 0,
        horasJugadas: 0,
        resenya: null,
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(listaCompleta(entradas))),
    );

    renderRuta('/miLista', <MyListPage />, ['/miLista']);

    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(3);
    });
    const fallback = document.getElementById('card-entry-4');
    expect(fallback?.textContent).toContain('Videojuego No Disponible');
    expect(fetchMockCallsUno()).toBe(1);
  });
});

function fetchMockCallsUno(): number {
  return (globalThis.fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
}

describe('MyListPage — búsqueda local, orden y estados', () => {
  beforeEach(() => {
    iniciarSesion();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        if (String(url).endsWith(`/lista/${ID_USUARIO}/ficha`)) {
          return jsonResponse(listaCompleta(ENTRADAS_BASE));
        }
        throw new Error(`URL no esperada: ${String(url)}`);
      }),
    );
  });

  it('muestra controles, recuento y filtra por título y por estudio', async () => {
    renderRuta('/miLista', <MyListPage />, ['/miLista']);

    await waitFor(() => {
      expect(document.getElementById('collection-results-info')?.textContent).toBe(
        '2 juegos en tu colección',
      );
    });
    expect(document.getElementById('collection-controls')?.classList.contains('hidden')).toBe(
      false,
    );
    expect(idsEnGrid()).toEqual(['card-entry-1', 'card-entry-2']);

    const input = document.getElementById('collection-search-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'celeste' } });
    expect(idsEnGrid()).toEqual(['card-entry-2']);
    expect(document.getElementById('collection-results-info')?.textContent).toBe('1 de 2 juegos');
    expect(
      document.getElementById('btn-clear-collection-search')?.classList.contains('hidden'),
    ).toBe(false);

    fireEvent.change(input, { target: { value: 'team cherry' } });
    expect(idsEnGrid()).toEqual(['card-entry-1']);

    fireEvent.change(input, { target: { value: 'doom' } });
    expect(idsEnGrid()).toEqual([]);
    expect(document.getElementById('no-results-message')?.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('no-results-query')?.textContent).toBe('"doom"');
    expect(document.getElementById('game-grid')?.classList.contains('hidden')).toBe(true);

    fireEvent.click(document.getElementById('btn-clear-filters')!);
    expect(input.value).toBe('');
    expect(idsEnGrid()).toEqual(['card-entry-1', 'card-entry-2']);
    expect(document.getElementById('no-results-message')?.classList.contains('hidden')).toBe(true);
  });

  it('reordena por nombre y por horas sin volver a pedir la API', async () => {
    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(idsEnGrid()).toHaveLength(2);
    });

    const select = document.getElementById('collection-sort-select') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'nombre-asc' } });
    expect(idsEnGrid()).toEqual(['card-entry-2', 'card-entry-1']);

    fireEvent.change(select, { target: { value: 'horas-desc' } });
    expect(idsEnGrid()).toEqual(['card-entry-2', 'card-entry-1']);

    expect(fetchMockCallsUno()).toBe(1);
  });

  it('con la colección vacía oculta los controles y muestra el mensaje de vacío', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ entradas: [], juegos: [], desarrolladoras: [] } satisfies ListaCompleta),
      ),
    );

    renderRuta('/miLista', <MyListPage />, ['/miLista']);

    await waitFor(() => {
      expect(document.getElementById('empty-list-message')?.textContent).toContain(
        'Tu colección está vacía',
      );
    });
    expect(document.getElementById('collection-controls')?.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('collection-results-info')?.textContent).toBe('');
  });

  it('abre el modal de edición con los datos de la entrada y guarda vía POST /lista', async () => {
    const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (init?.method === 'POST' && u === `${API_BASE_URL}/lista`) {
        return jsonResponse({ ...ENTRADAS_BASE[0], estado: 'terminado', nota: 10 });
      }
      if (u === `${API_BASE_URL}/lista/${ID_USUARIO}/ficha`) {
        return jsonResponse(listaCompleta(ENTRADAS_BASE));
      }
      throw new Error(`URL no esperada: ${u}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(2);
    });

    const botonEditar = document.querySelector('#card-entry-1 .edit-entry-button')!;
    fireEvent.click(botonEditar);
    expect(document.getElementById('edit-modal')?.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('modal-game-title')?.textContent).toBe('Editar: Hollow Knight');

    fireEvent.change(document.getElementById('edit-review-input')!, {
      target: { value: 'Reseña editada' },
    });
    fireEvent.click(document.querySelector('#edit-game-form .btn-primary')!);

    await waitFor(() => {
      expect(document.getElementById('edit-modal')?.classList.contains('hidden')).toBe(true);
    });
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post).toBeTruthy();
    const body = JSON.parse(String(post![1]?.body));
    expect(body).toEqual(
      expect.objectContaining({
        miId: 1,
        idVideojuego: 10,
        idUsuario: ID_USUARIO,
        resenya: 'Reseña editada',
        estado: 'empezado',
      }),
    );
  });
});

describe('eliminarCuenta — DELETE /usuarios/me', () => {
  beforeEach(() => {
    iniciarSesion();
  });

  it('envía DELETE con Bearer, limpia la sesión y devuelve deleted', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const resultado = await eliminarCuenta();

    expect(resultado).toBe('deleted');
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/usuarios/me`,
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-test' }),
      }),
    );
    expect(getToken()).toBeNull();
    expect(sessionStorage.getItem('currentUser')).toBeNull();
  });

  it('trata 401 como sesión caducada y limpia la sesión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));

    const resultado = await eliminarCuenta();

    expect(resultado).toBe('session-expired');
    expect(getToken()).toBeNull();
  });

  it('conserva la sesión si el servidor falla', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ error: 'fallo', status: 500, timestamp: '' }, 500)),
    );

    const resultado = await eliminarCuenta();

    expect(resultado).toBe('error');
    expect(getToken()).toBe('jwt-test');
  });

  it('sin token devuelve session-expired sin hacer fetch', async () => {
    sessionStorage.clear();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const resultado = await eliminarCuenta();

    expect(resultado).toBe('session-expired');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
