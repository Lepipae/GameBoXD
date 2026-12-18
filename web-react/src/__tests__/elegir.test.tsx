import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { MyListPage } from '../pages/MyListPage';
import { API_BASE_URL } from '../services/api';
import { setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';
import type { ListaCompleta } from '../types/api';

const ID_USUARIO = 7;

function iniciarSesion() {
  setSession('jwt-test', { token: 'jwt-test', miId: ID_USUARIO, nombre: 'ana' });
}

const JUEGOS = [
  {
    miId: 10,
    nombre: 'Hollow Knight',
    urlImagen: null,
    notaMedia: 9,
    idDesarrolladora: 100,
    tags: ['metroidvania'],
  },
  {
    miId: 20,
    nombre: 'Celeste',
    urlImagen: null,
    notaMedia: 9,
    idDesarrolladora: 200,
    tags: ['plataformas'],
  },
  {
    miId: 30,
    nombre: 'Spore',
    urlImagen: null,
    notaMedia: 8,
    idDesarrolladora: 100,
    tags: ['simulación'],
  },
];

const DESARROLLADORAS = [
  { miId: 100, nombre: 'Team Cherry' },
  { miId: 200, nombre: 'Maddy Makes Games' },
];

function lista(entradas: ListaCompleta['entradas']): ListaCompleta {
  return {
    entradas,
    juegos: JUEGOS,
    desarrolladoras: DESARROLLADORAS,
  };
}

const ENTRADAS_PENDIENTES: ListaCompleta['entradas'] = [
  {
    miId: 1,
    idVideojuego: 10,
    idUsuario: ID_USUARIO,
    estado: 'noEmpezado',
    nota: 0,
    horasJugadas: 0,
    resenya: null,
  },
  {
    miId: 2,
    idVideojuego: 20,
    idUsuario: ID_USUARIO,
    estado: 'noEmpezado',
    nota: 0,
    horasJugadas: 0,
    resenya: null,
  },
  {
    miId: 3,
    idVideojuego: 30,
    idUsuario: ID_USUARIO,
    estado: 'terminado',
    nota: 8,
    horasJugadas: 12,
    resenya: null,
  },
];

function mockLista(entradas: ListaCompleta['entradas']) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL) => {
      if (String(url) === `${API_BASE_URL}/lista/${ID_USUARIO}/ficha`) {
        return jsonResponse(lista(entradas));
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    }),
  );
}

describe('MiListaPage — «Elige por mí»', () => {
  beforeEach(() => {
    iniciarSesion();
  });

  it('elige un juego aleatorio de No Empezado al abrir el diálogo y muestra ficha y filtros', async () => {
    mockLista(ENTRADAS_PENDIENTES);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(3);
    });

    fireEvent.click(document.getElementById('btn-elegir-por-mi')!);

    expect(document.getElementById('pick-modal')?.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('pick-result-name')?.textContent).toBe('Hollow Knight');
    expect(document.querySelector('#pick-result a')?.getAttribute('href')).toBe('/juego/10');
    expect(document.getElementById('pick-count')?.textContent).toBe('2 juegos disponibles');
    expect(document.getElementById('pick-result')?.textContent).toContain('Team Cherry');
    expect(document.getElementById('pick-result')?.textContent).toContain('metroidvania');

    const tagSelect = document.getElementById('pick-tag-filter') as HTMLSelectElement;
    const devSelect = document.getElementById('pick-dev-filter') as HTMLSelectElement;
    expect([...tagSelect.options].map((o) => o.value)).toEqual([
      '',
      'metroidvania',
      'plataformas',
    ]);
    expect([...devSelect.options].map((o) => o.value)).toEqual([
      '',
      'Maddy Makes Games',
      'Team Cherry',
    ]);
  });

  it('filtra por etiqueta y por desarrolladora y elige otro juego sin repetir si hay más de uno', async () => {
    mockLista(ENTRADAS_PENDIENTES);
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(3);
    });

    fireEvent.click(document.getElementById('btn-elegir-por-mi')!);
    expect(document.getElementById('pick-result-name')?.textContent).toBe('Hollow Knight');

    const tagSelect = document.getElementById('pick-tag-filter') as HTMLSelectElement;
    fireEvent.change(tagSelect, { target: { value: 'plataformas' } });
    expect(document.getElementById('pick-result')).toBeNull();
    expect(document.getElementById('pick-count')?.textContent).toBe('1 juego disponible');

    fireEvent.click(document.getElementById('btn-pick-game')!);
    expect(document.getElementById('pick-result-name')?.textContent).toBe('Celeste');
    expect(document.getElementById('pick-result')?.textContent).toContain('Maddy Makes Games');

    fireEvent.click(document.getElementById('btn-pick-game')!);
    expect(document.getElementById('pick-result-name')?.textContent).toBe('Celeste');

    fireEvent.change(tagSelect, { target: { value: '' } });
    const devSelect = document.getElementById('pick-dev-filter') as HTMLSelectElement;
    fireEvent.change(devSelect, { target: { value: 'Team Cherry' } });
    expect(document.getElementById('pick-count')?.textContent).toBe('1 juego disponible');
    random.mockReturnValue(0.99);
    fireEvent.click(document.getElementById('btn-pick-game')!);
    expect(document.getElementById('pick-result-name')?.textContent).toBe('Hollow Knight');
  });

  it('muestra un mensaje si no hay juegos en No Empezado y cierra con Escape', async () => {
    mockLista([
      {
        miId: 3,
        idVideojuego: 30,
        idUsuario: ID_USUARIO,
        estado: 'terminado',
        nota: 8,
        horasJugadas: 12,
        resenya: null,
      },
    ]);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(1);
    });

    fireEvent.click(document.getElementById('btn-elegir-por-mi')!);
    expect(document.getElementById('pick-empty')?.textContent).toContain(
      'No tienes juegos marcados como No Empezado',
    );
    expect(document.getElementById('btn-pick-game')).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.getElementById('pick-modal')?.classList.contains('hidden')).toBe(true);
  });

  it('muestra el estado vacío cuando los filtros no dejan candidatos', async () => {
    mockLista(ENTRADAS_PENDIENTES);

    renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => {
      expect(document.querySelectorAll('#game-grid .game-list-card')).toHaveLength(3);
    });

    fireEvent.click(document.getElementById('btn-elegir-por-mi')!);
    const tagSelect = document.getElementById('pick-tag-filter') as HTMLSelectElement;
    fireEvent.change(tagSelect, { target: { value: 'metroidvania' } });
    const devSelect = document.getElementById('pick-dev-filter') as HTMLSelectElement;
    fireEvent.change(devSelect, { target: { value: 'Maddy Makes Games' } });

    expect(document.getElementById('pick-count')?.textContent).toBe(
      'No hay juegos pendientes con esos filtros.',
    );
    expect(document.getElementById('btn-pick-game')?.hasAttribute('disabled')).toBe(true);
    expect(document.body.textContent).toContain('No hay juegos pendientes con esos filtros');
  });
});
