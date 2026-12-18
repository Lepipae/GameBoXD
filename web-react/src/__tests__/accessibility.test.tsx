import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { SearchPage } from '../pages/SearchPage';
import { GameDetailPage } from '../pages/GameDetailPage';
import { MyListPage } from '../pages/MyListPage';
import { InsertGamePage } from '../pages/InsertGamePage';
import { ToastProvider, useToast } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { MemoryRouter } from 'react-router-dom';
import { API_BASE_URL } from '../services/api';
import { setSession } from '../services/session';
import { jsonResponse, renderRuta } from '../test/utils';

const READ_SHARED_CSS = () =>
  fs.readFileSync(path.resolve(process.cwd(), 'src/styles/shared.css'), 'utf8');
const READ_INDEX_CSS = () => fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');

function accessibleName(el: Element): string {
  const label = el.getAttribute('aria-label');
  if (label) return label;
  if (el.getAttribute('aria-labelledby')) return 'labelledby';
  const text = (el.textContent || '').trim();
  if (text && text !== '×') return text;
  return '';
}

function expectA11yBasics(root: Document | Element = document) {
  const buttons = [...root.querySelectorAll('button'), ...root.querySelectorAll('a.icon-button')];
  for (const el of buttons) {
    expect(
      accessibleName(el),
      `Elemento sin nombre accesible: ${el.outerHTML.slice(0, 120)}`,
    ).toBeTruthy();
  }
  for (const img of root.querySelectorAll('img')) {
    expect(img.hasAttribute('alt'), `Imagen sin alt: ${img.outerHTML.slice(0, 120)}`).toBe(true);
  }
}

function mockFetchPermisivo() {
  return vi.fn(async (url: string | URL) => {
    const u = String(url);
    if (u.includes('/ficha/')) {
      return jsonResponse({
        juego: {
          miId: 1,
          nombre: 'Juego de prueba',
          descripcion: 'Descripción',
          urlImagen: null,
          notaMedia: 8,
          tags: ['RPG'],
          idDesarrolladora: 1,
        },
        desarrolladora: { miId: 1, nombre: 'Estudio', pais: 'España', urlImagen: null },
        resenyas: [
          { miId: 1, idUsuario: 2, resenya: 'Muy bueno', nota: 9, horasJugadas: 5, estado: 'terminado', idVideojuego: 1 },
        ],
        autores: [{ miId: 2, nombre: 'Ana', urlImagen: null }],
      });
    }
    if (u.includes('/videojuegos/pagina')) {
      return jsonResponse({ content: [], page: 0, size: 24, totalElements: 0, totalPages: 0 });
    }
    if (u.includes('/visualizaciones')) return jsonResponse({ visualizaciones: 1 });
    if (u.includes('/videojuegos/recomendaciones')) return jsonResponse([]);
    if (u.includes('/videojuegos/mas-resenyas')) {
      return jsonResponse({ error: 'sin datos' }, 404);
    }
    if (u.includes('/lista/') && u.endsWith('/ficha')) {
      return jsonResponse({ entradas: [], juegos: [], desarrolladoras: [] });
    }
    if (u.includes('/desarrolladoras/opciones')) return jsonResponse([]);
    throw new Error(`URL no esperada: ${u}`);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Accesibilidad: botones, enlaces-icono e imágenes', () => {
  it('todas las páginas renderizadas cumplen nombres accesibles y alt en imágenes', async () => {
    vi.stubGlobal('fetch', mockFetchPermisivo());

    const home = renderRuta('/', <HomePage />, ['/']);
    await waitFor(() => expect(document.getElementById('hero-right')).not.toBeNull());
    expectA11yBasics(home.container);
    expect(home.container.querySelector('#link-mi-lista')?.getAttribute('aria-label')).toBe('Mi lista');
    home.unmount();

    const login = render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );
    expectA11yBasics(login.container);
    login.unmount();

    const search = renderRuta('/busqueda', <SearchPage />, ['/busqueda?q=x']);
    await waitFor(() => expect(document.querySelector('.no-results-container')).not.toBeNull());
    expectA11yBasics(search.container);
    expect(document.getElementById('results-info-text')?.getAttribute('aria-live')).toBe('polite');
    search.unmount();

    const detail = renderRuta('/juego/:id', <GameDetailPage />, ['/juego/1']);
    await waitFor(() => expect(document.getElementById('game-desc')).not.toBeNull());
    expectA11yBasics(detail.container);
    detail.unmount();

    sessionStorage.setItem('jwt_token', 'tok');
    sessionStorage.setItem('currentUser', JSON.stringify({ token: 'tok', miId: 7, nombre: 'ana' }));

    const lista = renderRuta('/miLista', <MyListPage />, ['/miLista']);
    await waitFor(() => expect(document.getElementById('empty-list-message')).not.toBeNull());
    expectA11yBasics(lista.container);
    expect(document.getElementById('toast-container')?.getAttribute('aria-live')).toBe('polite');
    expect(document.getElementById('collection-results-info')?.getAttribute('aria-live')).toBe(
      'polite',
    );
    lista.unmount();

    const insertar = renderRuta('/insertar', <InsertGamePage />, ['/insertar']);
    await waitFor(() => expect(document.getElementById('form-videojuego')).not.toBeNull());
    expectA11yBasics(insertar.container);
    insertar.unmount();
  });
});

describe('Accesibilidad: foco visible y tokens (CSS)', () => {
  it('shared.css define :focus-visible con outline visible y outline:none solo para ratón', () => {
    const css = READ_SHARED_CSS();
    const focusVisibleBlock = css.match(/:focus-visible[^{]*\{[\s\S]*?\}/);
    expect(focusVisibleBlock).toBeTruthy();
    expect(focusVisibleBlock![0]).toMatch(/outline:\s*(?!none\b)/i);

    const focusBlock = css.match(/button:focus:not\(:focus-visible\)[^{]*\{[\s\S]*?\}/);
    expect(focusBlock).toBeTruthy();
    expect(focusBlock![0]).toMatch(/outline:\s*none\b/i);

    const resetBlock = css.match(/button\s*,\s*input\s*,\s*select\s*,\s*textarea\s*\{[\s\S]*?\}/);
    expect(resetBlock).toBeTruthy();
    expect(resetBlock![0]).not.toMatch(/outline:/i);
  });

  it('index.css registra los tokens reales del proyecto y la fuente Inter local', () => {
    const css = READ_INDEX_CSS();
    expect(css).toContain('@import "tailwindcss"');
    expect(css).toContain('@theme');
    expect(css).toContain('--color-accent: #FF4B00');
    expect(css).toContain('--color-bg: #07080A');
    expect(css).toContain('--color-surface: #0F1012');
    expect(css).toContain('--color-text-dim: #9AA0A6');
    expect(css).toContain('--radius-sm: 2px');
    expect(css).toContain('--radius-lg: 4px');
    expect(css).toContain("url('/fuentes/inter-latin.woff2')");
  });
});

function BotonToast() {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast('Operación completada', 'success')}>
      mostrar-toast
    </button>
  );
}

describe('Toast — aria-live, botón de cierre accesible y auto-cierre', () => {
  it('muestra el toast, tiene botón × con aria-label, cierra al pulsarlo y a los 4.5s', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <BotonToast />
      </ToastProvider>,
    );

    const container = document.getElementById('toast-container')!;
    expect(container.getAttribute('aria-live')).toBe('polite');

    act(() => {
      fireEvent.click(document.getElementById('mostrar-toast') ?? document.querySelector('button')!);
    });

    const toast = container.querySelector('.toast.toast-success');
    expect(toast).not.toBeNull();
    expect(container.querySelector('.toast-content')?.textContent).toBe('Operación completada');

    const closeBtn = container.querySelector('.toast-close') as HTMLButtonElement;
    expect(closeBtn.tagName).toBe('BUTTON');
    expect(closeBtn.getAttribute('aria-label')).toBe('Cerrar notificación');
    expect(closeBtn.textContent).toBe('×');

    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(container.querySelector('.toast')).toBeNull();

    act(() => {
      fireEvent.click(document.querySelector('button[type="button"]')!);
    });
    expect(container.querySelector('.toast')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(container.querySelector('.toast')).toBeNull();
  });
});

// Uso de setSession para dejar explícito el contrato con la API en este archivo.
void API_BASE_URL;
void setSession;
