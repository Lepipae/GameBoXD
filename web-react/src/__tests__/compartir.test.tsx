import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { ShareButton } from '../components/ShareButton';
import { GameDetailPage } from '../pages/GameDetailPage';
import { ReviewSharePage } from '../pages/ReviewSharePage';
import { UserProfilePage } from '../pages/UserProfilePage';
import { API_BASE_URL } from '../services/api';
import { jsonResponse, renderConProviders, renderRuta } from '../test/utils';
import {
  rutaLista,
  rutaResena,
  urlLista,
  urlPublicaRuta,
  urlResena,
} from '../utils/compartir';
import type { FichaJuego, PerfilPublicoDTO, ResenaPublicaDTO } from '../types/api';

const RESENA: ResenaPublicaDTO = {
  entrada: {
    miId: 5,
    horasJugadas: 12,
    nota: 9.5,
    resenya: 'Brillante y exigente.',
    estado: 'terminado',
    idVideojuego: 10,
    idUsuario: 1,
    creadoEn: '2026-01-02T00:00:00Z',
  },
  juego: {
    miId: 10,
    nombre: 'Hollow Knight',
    urlImagen: 'https://ejemplo.test/hollow.jpg',
    notaMedia: 9,
    idDesarrolladora: 100,
    tags: ['metroidvania'],
  },
  desarrolladora: { miId: 100, nombre: 'Team Cherry' },
  autor: { miId: 1, nombre: 'ana', urlImagen: 'https://ejemplo.test/ana.png' },
};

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
    ],
    desarrolladoras: [{ miId: 100, nombre: 'Team Cherry' }],
  },
};

const FICHA: FichaJuego = {
  juego: {
    miId: 10,
    nombre: 'Hollow Knight',
    descripcion: 'Un metroidvania exigente.',
    urlImagen: 'https://ejemplo.test/hollow.jpg',
    notaMedia: 9,
    idDesarrolladora: 100,
    tags: ['metroidvania'],
    fechaSalida: null,
    visualizaciones: 5,
  },
  desarrolladora: null,
  resenyas: [RESENA.entrada],
  autores: [RESENA.autor],
};

function definirCompartir(valor: unknown) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: valor });
}

function definirPortapapeles(valor: unknown) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: valor });
}

describe('Compartir — URLs limpias y Open Graph', () => {
  beforeEach(() => {
    definirCompartir(undefined);
    definirPortapapeles(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('construye rutas limpias y URLs absolutas para reseñas y listas', () => {
    expect(rutaResena(5)).toBe('/resena/5');
    expect(rutaLista('Ana Martínez')).toBe('/lista/Ana%20Mart%C3%ADnez');
    expect(urlResena(5, 'https://ejemplo.test')).toBe('https://ejemplo.test/resena/5');
    expect(urlLista('Ana Martínez', 'https://ejemplo.test')).toBe(
      'https://ejemplo.test/lista/Ana%20Mart%C3%ADnez',
    );
    expect(urlPublicaRuta('/resena/5', 'https://ejemplo.test/')).toBe(
      'https://ejemplo.test/resena/5',
    );
  });

  it('ShareButton usa navigator.share cuando está disponible', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    definirCompartir(share);

    const { container } = renderConProviders(
      <ShareButton
        url="https://ejemplo.test/resena/5"
        title="Reseña de Hollow Knight"
        text="Un texto"
        label="Compartir reseña"
      />,
    );

    fireEvent.click(container.querySelector('button')!);

    await waitFor(() => {
      expect(share).toHaveBeenCalledWith({
        title: 'Reseña de Hollow Knight',
        text: 'Un texto',
        url: 'https://ejemplo.test/resena/5',
      });
    });
  });

  it('ShareButton copia la URL al portapapeles si no hay hoja nativa', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    definirPortapapeles({ writeText });

    const { container } = renderConProviders(
      <ShareButton url="https://ejemplo.test/resena/5" title="Reseña" />,
    );

    fireEvent.click(container.querySelector('button')!);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://ejemplo.test/resena/5');
    });
    expect(document.getElementById('toast-container')?.textContent).toContain(
      'Enlace copiado al portapapeles.',
    );
  });

  it('ShareButton avisa con la URL si no hay hoja nativa ni portapapeles', async () => {
    const { container } = renderConProviders(
      <ShareButton url="https://ejemplo.test/lista/ana" title="Lista de ana" />,
    );

    fireEvent.click(container.querySelector('button')!);

    await waitFor(() => {
      const texto = document.getElementById('toast-container')?.textContent ?? '';
      expect(texto).toContain('No se pudo copiar el enlace');
      expect(texto).toContain('https://ejemplo.test/lista/ana');
    });
  });

  it('ReviewSharePage carga /resenas/{id}, muestra la reseña y comparte su URL limpia', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    definirPortapapeles({ writeText });
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url) === `${API_BASE_URL}/resenas/5`) {
        return jsonResponse(RESENA);
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/resena/:id', <ReviewSharePage />, ['/resena/5']);

    await waitFor(() => {
      expect(document.getElementById('resena-titulo')?.textContent).toBe('Hollow Knight');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(document.getElementById('contenido-principal')?.textContent).toContain(
      'Brillante y exigente.',
    );
    expect(document.querySelector('.review-detail-author a')?.getAttribute('href')).toBe(
      '/usuario/ana',
    );
    expect(document.querySelector('.review-detail-game-link')?.getAttribute('href')).toBe(
      '/juego/10',
    );
    expect(document.title).toContain('Hollow Knight');
    expect(document.querySelector('.review-detail-date')?.textContent).toBe(
      'Publicada el 02/01/2026',
    );
    expect(document.querySelector('.review-detail-author img')?.getAttribute('src')).toBe(
      'https://ejemplo.test/ana.png',
    );

    fireEvent.click(document.getElementById('btn-compartir-resena')!);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/resena/5`);
    });
  });

  it('ReviewSharePage muestra un estado de no encontrada si la API responde 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: 'No existe ninguna reseña pública con el id 99' }, 404),
      ),
    );

    renderRuta('/resena/:id', <ReviewSharePage />, ['/resena/99']);

    await waitFor(() => {
      expect(document.getElementById('resena-no-encontrada')?.textContent).toContain(
        'Reseña no encontrada',
      );
    });
  });

  it('la ruta /lista/:nombre muestra la lista pública y comparte /lista/{nombre}', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    definirPortapapeles({ writeText });
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url) === `${API_BASE_URL}/usuarios/perfil/ana`) {
        return jsonResponse(PERFIL);
      }
      throw new Error(`URL no esperada: ${String(url)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderRuta('/lista/:nombre', <UserProfilePage />, ['/lista/ana']);

    await waitFor(() => {
      expect(document.getElementById('perfil-nombre')?.textContent).toBe('ana');
    });
    expect(document.querySelector('.profile-eyebrow')?.textContent).toBe('Lista pública');
    expect(document.querySelector('#perfil-entry-1 a.review-permalink')?.getAttribute('href')).toBe(
      '/resena/1',
    );
    expect(document.title).toBe('Lista de ana | GameBoXD');

    fireEvent.click(document.getElementById('btn-compartir-lista')!);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/lista/ana`);
    });
  });

  it('GameDetailPage enlaza cada reseña a /resena/:id y permite compartirla', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    definirPortapapeles({ writeText });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const u = String(url);
        if (u === `${API_BASE_URL}/ficha/10`) {
          return jsonResponse(FICHA);
        }
        if (u.endsWith('/visualizaciones') && init?.method === 'POST') {
          return jsonResponse({ visualizaciones: 6 });
        }
        throw new Error(`URL no esperada: ${u}`);
      }),
    );

    renderRuta('/juego/:id', <GameDetailPage />, ['/juego/10']);

    await waitFor(() => {
      expect(document.querySelector('.review-permalink')?.getAttribute('href')).toBe('/resena/5');
    });
    expect(document.querySelector('.review-permalink')?.textContent).toBe('Ver reseña');
    const botonCompartir = document.querySelector(
      'button[aria-label="Compartir reseña de ana sobre Hollow Knight"]',
    ) as HTMLButtonElement | null;
    expect(botonCompartir).not.toBeNull();

    fireEvent.click(botonCompartir!);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/resena/5`);
    });
  });
});
