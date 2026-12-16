import { afterEach, describe, expect, it } from 'vitest';
import { assetUrl, routerBasename, stripBasePath } from '../utils/basePath';
import { getLoginRedirectUrl, getReturnUrl, saveReturnUrl } from '../services/redirect';

describe('basePath — despliegue en GitHub Pages', () => {
  afterEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('genera URLs de assets bajo /GameBoXD/ y en la raíz', () => {
    expect(assetUrl('/img/search.svg', '/GameBoXD/')).toBe('/GameBoXD/img/search.svg');
    expect(assetUrl('img/search.svg', '/GameBoXD/')).toBe('/GameBoXD/img/search.svg');
    expect(assetUrl('/img/search.svg', '/')).toBe('/img/search.svg');
  });

  it('normaliza el basename del router sin barra final', () => {
    expect(routerBasename('/')).toBe('/');
    expect(routerBasename('/GameBoXD/')).toBe('/GameBoXD');
  });

  it('quita la ruta base de las rutas internas de la SPA', () => {
    expect(stripBasePath('/GameBoXD/juego/2', '/GameBoXD/')).toBe('/juego/2');
    expect(stripBasePath('/GameBoXD/', '/GameBoXD/')).toBe('/');
    expect(stripBasePath('/juego/2', '/GameBoXD/')).toBe('/juego/2');
    expect(stripBasePath('/juego/2', '/')).toBe('/juego/2');
  });

  it('las rutas de retorno no duplican la ruta base de GitHub Pages', () => {
    const origin = window.location.origin;
    expect(
      getLoginRedirectUrl('?next=/GameBoXD/juego/5?id=5', '', '/GameBoXD/'),
    ).toBe('/juego/5?id=5');
    expect(
      getLoginRedirectUrl('', `${origin}/GameBoXD/juego/5?id=5`, '/GameBoXD/'),
    ).toBe('/juego/5?id=5');
    expect(getLoginRedirectUrl('', `${origin}/juego/5`, '/GameBoXD/')).toBe('/juego/5');

    window.history.replaceState(null, '', '/GameBoXD/juego/7?id=7');
    expect(saveReturnUrl(undefined, '/GameBoXD/')).toBe('/juego/7?id=7');
    expect(getReturnUrl()).toBe('/juego/7?id=7');
    expect(saveReturnUrl('/juego/7?id=7', '/GameBoXD/')).toBe('/juego/7?id=7');
  });
});
