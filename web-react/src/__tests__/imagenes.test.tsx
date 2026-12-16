import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { GameImage } from '../components/GameImage';
import { IMAGEN_PLACEHOLDER, optimizarUrlImagen } from '../services/imagenes';
import { API_BASE_URL } from '../services/api';

const CDN = 'https://cdn2.steamgriddb.com/grid/abc123.png';

describe('optimizarUrlImagen — portadas servidas por el backend', () => {
  it('reescribe una URL de SteamGridDB al endpoint de redimensionado', () => {
    const url = optimizarUrlImagen(CDN, 300);
    expect(url).toContain(`${API_BASE_URL}/imagenes?url=`);
    expect(url).toContain('&w=300');
    expect(url).toContain(encodeURIComponent(CDN));
  });

  it('añade &h= solo cuando se pide recorte', () => {
    expect(optimizarUrlImagen(CDN, 600, 338)).toContain('&h=338');
    expect(optimizarUrlImagen(CDN, 600)).not.toContain('&h=');
    expect(optimizarUrlImagen(CDN, 600, 0)).not.toContain('&h=');
    expect(optimizarUrlImagen(CDN, 600, null)).not.toContain('&h=');
  });

  it('no reescribe hosts ajenos ni URLs vacías o inválidas', () => {
    expect(optimizarUrlImagen('https://ejemplo.com/portada.png', 300)).toBe(
      'https://ejemplo.com/portada.png',
    );
    expect(optimizarUrlImagen('', 300)).toBe('');
    expect(optimizarUrlImagen(null, 300)).toBe('');
    expect(optimizarUrlImagen('no es una url', 300)).toBe('no es una url');
  });
});

describe('GameImage — cadena de respaldo', () => {
  it('empieza pidiendo la versión optimizada y cae al original y luego al placeholder', () => {
    const { container } = render(<GameImage url={CDN} alt="Portada" width={300} />);
    const img = container.querySelector('img')!;

    expect(img.getAttribute('src')).toContain('/imagenes?url=');
    expect(img.getAttribute('src')).toContain('&w=300');

    fireEvent.error(img);
    expect(img.getAttribute('src')).toBe(CDN);

    fireEvent.error(img);
    expect(img.getAttribute('src')).toBe(IMAGEN_PLACEHOLDER);
  });

  it('sin URL usa el placeholder directamente', () => {
    const { container } = render(<GameImage url={null} alt="Portada" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe(IMAGEN_PLACEHOLDER);
  });

  it('con hideOnUnavailable oculta la imagen cuando no hay URL', () => {
    const { container } = render(<GameImage url={null} alt="Logo" hideOnUnavailable />);
    const img = container.querySelector('img')!;
    expect(img.style.display).toBe('none');
  });

  it('responsive: ofrece srcset, deja el mayor en src y al fallar vuelve al original', () => {
    const { container } = render(
      <GameImage url={CDN} alt="Portada" widths={[140, 180, 300]} sizes="180px" />,
    );
    const img = container.querySelector('img')!;
    const candidatos = (img.getAttribute('srcset') || '').split(', ').map((c) => c.split(' ')[1]);

    expect(candidatos).toEqual(['140w', '180w', '300w']);
    expect(img.getAttribute('sizes')).toBe('180px');
    expect(img.getAttribute('src')).toContain('&w=300');

    fireEvent.error(img);
    expect(img.getAttribute('src')).toBe(CDN);
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.hasAttribute('sizes')).toBe(false);
  });

  it('con host ajeno no inventa variantes: usa la URL tal cual', () => {
    const ajena = 'https://ejemplo.com/portada.png';
    const { container } = render(
      <GameImage url={ajena} alt="Portada" widths={[140, 180]} sizes="180px" />,
    );
    const img = container.querySelector('img')!;
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.getAttribute('src')).toBe(ajena);
  });
});

describe('GameImage — props de carga', () => {
  it('pasa loading, decoding, title y alt', () => {
    const onError = vi.fn();
    const { container } = render(
      <GameImage
        url={CDN}
        alt="Juego"
        title="Juego"
        loading="lazy"
        decoding="async"
        fetchPriority="low"
      />,
    );
    const img = container.querySelector('img')!;
    expect(img.getAttribute('alt')).toBe('Juego');
    expect(img.getAttribute('title')).toBe('Juego');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.getAttribute('fetchpriority')).toBe('low');
    expect(onError).not.toHaveBeenCalled();
  });
});
