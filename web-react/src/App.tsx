import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { getCurrentUser, getToken } from './services/session';
import { HomePage } from './pages/HomePage';
import { routerBasename } from './utils/basePath';

const CRTWarp = lazy(() => import('./components/CRTWarp'));
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })),
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((module) => ({ default: module.SearchPage })),
);
const GameDetailPage = lazy(() =>
  import('./pages/GameDetailPage').then((module) => ({ default: module.GameDetailPage })),
);
const MyListPage = lazy(() =>
  import('./pages/MyListPage').then((module) => ({ default: module.MyListPage })),
);
const InsertGamePage = lazy(() =>
  import('./pages/InsertGamePage').then((module) => ({ default: module.InsertGamePage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const AdminGameEditPage = lazy(() =>
  import('./pages/AdminGameEditPage').then((module) => ({ default: module.AdminGameEditPage })),
);

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

function whenIdle(callback: () => void, timeout: number): () => void {
  const win = window as IdleWindow;
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(callback, { timeout });
    return () => win.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(callback, Math.min(timeout, 250));
  return () => window.clearTimeout(id);
}

export function AppRoutes() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/busqueda" element={<SearchPage />} />
        <Route path="/juego/:id" element={<GameDetailPage />} />
        <Route
          path="/miLista"
          element={
            <ProtectedRoute>
              <MyListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/insertar"
          element={
            <ProtectedRoute requireAdmin>
              <InsertGamePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/juego/:id"
          element={
            <ProtectedRoute requireAdmin>
              <AdminGameEditPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

function AppBackground() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // El canvas WebGL es decorativo y compila shaders: se inicia tras el
    // primer pintado para no bloquear la carga inicial del contenido.
    return whenIdle(() => setReady(true), 600);
  }, []);

  return (
    <div className="app-background" aria-hidden="true">
      {ready && (
        <Suspense fallback={null}>
          <CRTWarp
            color="#C43A00"
            backgroundColor="#07080A"
            mask="aperture"
            speed={0.3}
            waveAmplitude={0.3}
            waveFrequency={2.4}
            levels={3}
            columns={80}
            persistence={0.42}
            curvature={0.25}
            scanlineStrength={0.45}
            scanlineFrequency={200}
            maskStrength={0.18}
            bloom={0.9}
            bloomRadius={0.9}
            rgbShift={0.002}
            noise={0.06}
            flicker={0.08}
            interference={0.12}
            vignette={0.55}
            brightness={0.55}
            mouseReact
            mouseStrength={0.28}
            changeOnClick={false}
            dpr={1.5}
            fps={30}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    // Precarga en segundo plano las rutas secundarias cuando el navegador está
    // libre: la navegación posterior es instantánea sin penalizar la carga inicial.
    return whenIdle(() => {
      void import('./pages/SearchPage');
      void import('./pages/GameDetailPage');
      void import('./pages/LoginPage');
      // Las rutas protegidas no se piden sin sesión: el visitante anónimo no
      // puede abrirlas y ProtectedRoute redirige a /login sin cargarlas.
      if (getToken()) {
        void import('./pages/MyListPage');
        const usuario = getCurrentUser();
        if (usuario?.rol === 'administrador') {
          void import('./pages/InsertGamePage');
          void import('./pages/AdminPage');
          void import('./pages/AdminGameEditPage');
        }
      }
    }, 2500);
  }, []);

  return (
    <>
      <AppBackground />
      <BrowserRouter basename={routerBasename()}>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </>
  );
}
