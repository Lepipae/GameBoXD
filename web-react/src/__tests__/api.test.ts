import { describe, expect, it } from 'vitest';
import { resolveApiBases } from '../services/api';

describe('resolveApiBases — configuración de la API por entorno', () => {
  it('en desarrollo sin variables usa el proxy same-origin /api y desactiva la alternativa', () => {
    expect(resolveApiBases({ DEV: true, MODE: 'development' })).toEqual({
      primary: '/api',
      alternate: '',
    });
  });

  it('en producción sin variables usa Render como primaria y code.run como alternativa', () => {
    expect(resolveApiBases({ DEV: false, MODE: 'production' })).toEqual({
      primary: 'https://gameboxd-2nio.onrender.com/api',
      alternate: 'https://p01--gameboxd--g8wgdjwpxknm.code.run/api',
    });
  });

  it('respeta VITE_API_URL y quita la barra final', () => {
    expect(
      resolveApiBases({
        DEV: true,
        MODE: 'development',
        VITE_API_URL: 'http://localhost:8080/api/',
      }),
    ).toEqual({ primary: 'http://localhost:8080/api', alternate: '' });
  });

  it('respeta VITE_API_URL_ALT explícita', () => {
    expect(
      resolveApiBases({
        DEV: false,
        MODE: 'production',
        VITE_API_URL: 'https://api.example/api',
        VITE_API_URL_ALT: 'https://alt.example/api/',
      }),
    ).toEqual({
      primary: 'https://api.example/api',
      alternate: 'https://alt.example/api',
    });
  });

  it('en tests no usa el proxy de desarrollo', () => {
    expect(resolveApiBases({ DEV: true, MODE: 'test' })).toEqual({
      primary: 'https://gameboxd-2nio.onrender.com/api',
      alternate: 'https://p01--gameboxd--g8wgdjwpxknm.code.run/api',
    });
  });
});
