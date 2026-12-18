import type { ComponentType } from 'react';

/**
 * Carga diferida de páginas con caché de promesas. Permite precargar una ruta
 * al pasar el puntero o el foco por un enlace sin duplicar peticiones.
 */
export type RutaApp =
  | 'login'
  | 'busqueda'
  | 'detalle'
  | 'miLista'
  | 'insertar'
  | 'admin'
  | 'adminJuego'
  | 'perfil'
  | 'cuenta'
  | 'resena';

type ModuloRuta = { default: ComponentType };

const cargadores: Record<RutaApp, () => Promise<ModuloRuta>> = {
  login: () => import('../pages/LoginPage').then((modulo) => ({ default: modulo.LoginPage })),
  busqueda: () =>
    import('../pages/SearchPage').then((modulo) => ({ default: modulo.SearchPage })),
  detalle: () =>
    import('../pages/GameDetailPage').then((modulo) => ({ default: modulo.GameDetailPage })),
  miLista: () =>
    import('../pages/MyListPage').then((modulo) => ({ default: modulo.MyListPage })),
  insertar: () =>
    import('../pages/InsertGamePage').then((modulo) => ({ default: modulo.InsertGamePage })),
  admin: () => import('../pages/AdminPage').then((modulo) => ({ default: modulo.AdminPage })),
  adminJuego: () =>
    import('../pages/AdminGameEditPage').then((modulo) => ({
      default: modulo.AdminGameEditPage,
    })),
  perfil: () =>
    import('../pages/UserProfilePage').then((modulo) => ({ default: modulo.UserProfilePage })),
  cuenta: () =>
    import('../pages/AccountSettingsPage').then((modulo) => ({
      default: modulo.AccountSettingsPage,
    })),
  resena: () =>
    import('../pages/ReviewSharePage').then((modulo) => ({ default: modulo.ReviewSharePage })),
};

const enCurso = new Map<RutaApp, Promise<ModuloRuta>>();

export function cargarRuta(ruta: RutaApp): Promise<ModuloRuta> {
  const existente = enCurso.get(ruta);
  if (existente) return existente;

  const promesa = cargadores[ruta]().catch((error) => {
    enCurso.delete(ruta);
    throw error;
  });
  enCurso.set(ruta, promesa);
  return promesa;
}

export function precargarRuta(ruta: RutaApp): void {
  void cargarRuta(ruta).catch(() => {
    // Si falla la precarga, el chunk se volverá a pedir al navegar.
  });
}
